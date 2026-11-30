from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.learning_engine import TOPICS, process
from app.main import create_app

TAMIL_QUESTION = "Newton’s third law எனக்கு புரியல, தமிழ்ல explain பண்ணுங்க."
PARTIAL = "Wall நம்மள opposite directionல push பண்ணும்."
IMPROVED = "Wall நம்மள equal force-ல opposite directionல push பண்ணும்."
ENGLISH = ("When I push on a wall, the wall pushes back with an equal force in the opposite direction. "
           "The forces act on different objects.")


def send(client, path, session, text, **options):
    return client.post("/api/" + path, json={
        "session_id": session, "request_id": str(uuid4()), "topic_id": "third-law",
        "language": "ta", "transcript": text, "confirmed": True, **options,
    })


def session(client):
    response = client.post("/api/session", json={"request_id": str(uuid4())})
    assert response.status_code == 201, response.text
    return response.json()["id"]


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("APP_MODE", raising=False)
    page = tmp_path / "frontend"
    page.mkdir()
    (page / "index.html").write_text("<h1>LangBridge AI</h1>", encoding="utf-8")
    (page / "assets").mkdir()
    (page / "assets" / "entry.js").write_text("console.log('LangBridge')", encoding="utf-8")
    return create_app(tmp_path / "test.db", page)


def test_key_free_startup_and_frontend_routes(web):
    with TestClient(web) as client:
        assert client.get("/api/health").json() == {"status": "ok", "mode": "local"}
        assert "LangBridge AI" in client.get("/").text
        assert "LangBridge AI" in client.get("/learn").text
        assert client.get("/assets/entry.js").status_code == 200
        assert client.get("/api/unavailable").status_code == 404
        assert client.get("/api/topics/unknown").status_code == 404
        assert len(client.get("/api/topics").json()) == 9
        assert sum(item["weight"] for item in client.get("/api/topics/third-law").json()["rubric"]) == 100


@pytest.mark.parametrize("language, text, phrase", [
    ("ta", TAMIL_QUESTION, "இருக்கும்"),
    ("hi", "न्यूटन का तीसरा नियम समझाइए।", "विपरीत"),
    ("hi", "Newton ka teesra niyam samjhao.", "बराबर"),
    ("en", "Explain Newton’s third law.", "opposite direction"),
])
def test_curriculum_explanations(language, text, phrase):
    result = process("learn", "first-law", language, text)
    assert result.kind == "explanation"
    assert result.topic_id == "third-law"
    assert result.language == language
    assert phrase in result.message
    assert result.follow_up and result.next_stage == "concept"


def test_actual_tamil_to_english_demo(web):
    with TestClient(web) as client:
        identifier = session(client)
        question = send(client, "learn", identifier, TAMIL_QUESTION).json()
        assert question["follow_up"] == "நீ ஒரு wall-ஐ push பண்ணும்போது என்ன நடக்கும்?"
        partial = send(client, "assess", identifier, PARTIAL).json()
        assert partial["concept"]["score"] == 25
        assert partial["concept"]["understood"] == ["Recognises opposite directions"]
        assert "equal magnitude" in partial["message"]
        assert partial["english"] is None
        improved = send(client, "assess", identifier, IMPROVED).json()
        assert improved["concept"]["score"] == 50
        assert improved["next_stage"] == "english"
        assert improved["model"].startswith("When one object")
        english = send(client, "english-practice", identifier, ENGLISH).json()
        assert english["concept"]["score"] == english["english"]["score"] == 100
        progress = client.get("/api/progress").json()
        assert progress["sessions"] == progress["completed"] == 1
        assert [activity["concept"] for activity in progress["recent"]] == [100, 50, 25, None]
        assert [activity["english"] for activity in progress["recent"]] == [100, None, None, None]


@pytest.mark.parametrize("answer,score", [
    ("The forces are equal in magnitude, but one is stronger than the other. Both point in the same direction.", 0),
    ("They are not equal and they point in the same direction.", 0),
    ("The forces are not equal, but they point in opposite directions.", 25),
    ("The forces are equal and opposite and act on the same object.", 50),
    ("दोनों बल बराबर नहीं हैं। वे एक ही दिशा में हैं।", 0),
    ("Dono forces barabar hain aur opposite direction mein hain.", 50),
])
def test_weighted_evidence_and_contradictions(answer, score):
    result = process("concept", "third-law", "en", answer)
    assert result.concept is not None
    assert result.concept.score == score
    assert sum(item.weight for item in result.concept.evidence if item.quote) == score


def test_other_newton_laws_have_different_rubrics():
    assert process("concept", "first-law", "en", "An object at rest stays at rest. It keeps a constant velocity when the net force is zero.").concept.score == 100
    assert process("concept", "second-law", "en", "F = ma. Acceleration follows the direction of net force. Greater mass means less acceleration.").concept.score == 100
    assert len(TOPICS) == 9
    assert all(sum(item["weight"] for item in topic["rubric"]) == 100 for topic in TOPICS.values())


def test_english_is_independent():
    wrong_but_clear = "Both forces act on the same object and they point in the same direction."
    result = process("english", "third-law", "en", wrong_but_clear)
    assert result.concept.score == 0
    assert result.english.score >= 75
    regional = process("english", "third-law", "ta", IMPROVED)
    assert regional.concept.score == 50
    assert regional.english is None
    assert process("concept", "third-law", "en", ENGLISH).english is None


def test_ambiguity_misheard_word_and_unsupported_topic(web):
    with TestClient(web) as client:
        sid = session(client)
        for text in ("", "   "):
            assert send(client, "assess", sid, text).status_code == 422
        for text in ("um...", "[inaudible]", "Walls are houses."):
            assert send(client, "assess", sid, text).json()["kind"] == "clarification"
        misheard = send(client, "assess", sid, "The wall applies a four in the opposite direction.").json()
        assert misheard["kind"] == "clarification" and misheard["concept"] is None
        assert "applies a force" in misheard["suggestion"]
        assert send(client, "assess", sid, misheard["suggestion"], confirmed=False).status_code == 422
        assert send(client, "assess", sid, misheard["suggestion"]).json()["concept"]["score"] == 25
        assert send(client, "learn", sid, "Explain photosynthesis").json()["kind"] == "limited"


@pytest.mark.parametrize("text,expected", [
    ("Explain again","explanation"),("Speak slowly","command"),("Give another example","explanation"),
    ("Ask me a question","question"),("Explain in Hindi","explanation"),("Show my progress","command"),
    ("Next topic","explanation"),("மறுபடியும் சொல்லுங்க.","explanation"),("एक और उदाहरण दीजिए।","explanation"),
])
def test_transcript_commands(text, expected):
    reply = process("concept", "third-law", "en", text)
    assert reply.kind == expected
    if text == "Next topic":
        assert reply.topic_id == "action-reaction"
    if text == "Explain in Hindi":
        assert reply.language == "hi"


def test_profile_isolation_retry_and_delete(web):
    with TestClient(web) as owner, TestClient(web) as visitor:
        sid = session(owner)
        request = str(uuid4())
        first = send(owner, "assess", sid, PARTIAL, request_id=request)
        repeat = send(owner, "assess", sid, PARTIAL, request_id=request)
        assert repeat.json() == first.json()
        assert send(owner, "assess", sid, IMPROVED, request_id=request).status_code == 409
        assert len(owner.get("/api/progress").json()["recent"]) == 1
        assert send(visitor, "assess", sid, IMPROVED).status_code == 404
        assert visitor.get("/api/session/" + sid).status_code == 404
        assert visitor.get("/api/progress").json()["recent"] == []
        assert owner.request("DELETE", "/api/progress", json={"confirmed":False}).status_code == 422
        assert owner.request("DELETE", "/api/progress", json={"confirmed":True}).status_code == 204
        assert owner.get("/api/progress").json()["sessions"] == 0


def test_database_reopened_and_errors_are_structured(tmp_path):
    db = tmp_path / "persistent.db"
    first = create_app(db)
    with TestClient(first) as original:
        sid = session(original)
        send(original, "assess", sid, PARTIAL)
        cookie = original.cookies.get("langbridge_learner")
    with TestClient(create_app(db)) as rebooted:
        rebooted.cookies.set("langbridge_learner", cookie)
        assert rebooted.get("/api/progress").json()["topics"][0]["latest_concept"] == 25
        db.rename(tmp_path / "moved.db")
        failure = rebooted.get("/api/health")
        assert failure.status_code == 503
        assert "storage" in failure.json()["detail"]
