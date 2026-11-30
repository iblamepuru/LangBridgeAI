import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path


SCHEMA = """
CREATE TABLE IF NOT EXISTS learners (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sessions_by_learner ON sessions(learner_id);
CREATE TABLE IF NOT EXISTS responses (
    id INTEGER PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    request_id TEXT NOT NULL,
    request_json TEXT NOT NULL,
    reply_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(session_id, request_id)
);
CREATE TABLE IF NOT EXISTS concept_assessments (
    response_id INTEGER PRIMARY KEY REFERENCES responses(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
    result TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS english_assessments (
    response_id INTEGER PRIMARY KEY REFERENCES responses(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
    result TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS topic_progress (
    learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL,
    latest_concept INTEGER,
    latest_english INTEGER,
    updated_at TEXT NOT NULL,
    PRIMARY KEY(learner_id, topic_id)
);
"""


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


class MissingSession(Exception):
    pass


class DuplicateRequest(Exception):
    pass


class Database:
    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def connection(self, writing=False):
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys=ON")
            if writing:
                db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connection() as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.executescript(SCHEMA)

    def check(self):
        with self.connection() as db:
            db.execute("SELECT id FROM learners LIMIT 1").fetchone()

    def session(self, learner, session_id):
        with self.connection(writing=True) as db:
            stamp = timestamp()
            db.execute("INSERT OR IGNORE INTO learners VALUES (?, ?)", (learner, stamp))
            db.execute("INSERT OR IGNORE INTO sessions (id, learner_id, created_at) VALUES (?, ?, ?)",
                       (session_id, learner, stamp))
            self.require_owner(db, learner, session_id)

    @staticmethod
    def require_owner(db, learner, session_id):
        if db.execute("SELECT 1 FROM sessions WHERE learner_id = ? AND id = ?", (learner, session_id)).fetchone() is None:
            raise MissingSession()

    def restore(self, learner, session_id):
        with self.connection() as db:
            self.require_owner(db, learner, session_id)
            rows = db.execute(
                "SELECT request_id, request_json, reply_json FROM responses WHERE session_id = ? ORDER BY id DESC LIMIT 100",
                (session_id,),
            ).fetchall()
        return [{"id": row["request_id"], "transcript": json.loads(row["request_json"])["transcript"],
                 "reply": json.loads(row["reply_json"])} for row in reversed(rows)]

    def save(self, learner, session_id, request_id, request_data, build_reply):
        with self.connection(writing=True) as db:
            self.require_owner(db, learner, session_id)
            payload = encode(request_data)
            previous = db.execute("SELECT request_json, reply_json FROM responses WHERE session_id = ? AND request_id = ?",
                                  (session_id, request_id)).fetchone()
            if previous:
                if previous["request_json"] != payload:
                    raise DuplicateRequest()
                return json.loads(previous["reply_json"])
            reply = build_reply().model_dump(mode="json")
            stamp = timestamp()
            inserted = db.execute(
                "INSERT INTO responses (session_id, request_id, request_json, reply_json, created_at) VALUES (?, ?, ?, ?, ?)",
                (session_id, request_id, payload, encode(reply), stamp),
            )
            concept, english = reply["concept"], reply["english"]
            if concept:
                db.execute("INSERT INTO concept_assessments VALUES (?, ?, ?)",
                           (inserted.lastrowid, concept["score"], encode(concept)))
            if english:
                db.execute("INSERT INTO english_assessments VALUES (?, ?, ?)",
                           (inserted.lastrowid, english["score"], encode(english)))
                db.execute("UPDATE sessions SET completed = 1 WHERE id = ?", (session_id,))
            if concept or english:
                db.execute(
                    """INSERT INTO topic_progress VALUES (?, ?, ?, ?, ?)
                       ON CONFLICT(learner_id, topic_id) DO UPDATE SET
                       latest_concept = COALESCE(excluded.latest_concept, topic_progress.latest_concept),
                       latest_english = COALESCE(excluded.latest_english, topic_progress.latest_english),
                       updated_at = excluded.updated_at""",
                    (learner, reply["topic_id"], concept["score"] if concept else None, english["score"] if english else None, stamp),
                )
            return reply

    def progress(self, learner):
        with self.connection() as db:
            summary = db.execute(
                "SELECT COUNT(*) AS sessions, COALESCE(SUM(completed), 0) AS completed FROM sessions WHERE learner_id = ?",
                (learner,),
            ).fetchone()
            topics = db.execute("SELECT * FROM topic_progress WHERE learner_id = ? ORDER BY updated_at DESC", (learner,))
            activity = db.execute(
                """SELECT responses.created_at, responses.reply_json, concept_assessments.score AS concept,
                          english_assessments.score AS english, responses.id
                   FROM responses JOIN sessions ON sessions.id = responses.session_id
                   LEFT JOIN concept_assessments ON concept_assessments.response_id = responses.id
                   LEFT JOIN english_assessments ON english_assessments.response_id = responses.id
                   WHERE sessions.learner_id = ? ORDER BY responses.id DESC LIMIT 30""",
                (learner,),
            ).fetchall()
            topic_rows = [{k: row[k] for k in ("topic_id", "latest_concept", "latest_english")} for row in topics]
        recent, mistakes, revision_topics, assessed = [], set(), set(), set()
        for row in activity:
            reply = json.loads(row["reply_json"])
            concept = reply["concept"]
            if concept:
                mistakes.update(concept["misconceptions"])
                topic_id = reply["topic_id"]
                if concept["missing"] and topic_id not in assessed:
                    revision_topics.add(topic_id)
                assessed.add(topic_id)
            recent.append(dict(id=row["id"], at=row["created_at"], topic_id=reply["topic_id"], kind=reply["kind"],
                               concept=row["concept"], english=row["english"]))
        return {**dict(summary), "topics": topic_rows, "recent": recent,
                "misconceptions": sorted(mistakes), "revision_topics": sorted(revision_topics)}

    def reset(self, learner):
        with self.connection(writing=True) as db:
            db.execute("DELETE FROM learners WHERE id = ?", (learner,))
