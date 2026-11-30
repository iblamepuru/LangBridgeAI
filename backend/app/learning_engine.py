import json
import re
import unicodedata
from pathlib import Path

from app.schemas import ConceptAssessment, EnglishAssessment, Evidence, Reply

TOPICS = {
    item["id"]: item
    for item in json.loads(
        (Path(__file__).parent / "knowledge_base" / "laws_of_motion.json").read_text(encoding="utf-8")
    )
}
TOPIC_ORDER = tuple(TOPICS)
COMMANDS = {
    "again": ("explain again", "repeat explanation", "மறுபடியும் சொல்லுங்க", "மறுபடியும் explain", "फिर से समझाइए", "phir samjhao"),
    "slow": ("speak slowly", "மெதுவாக", "धीरे समझाइए", "dheere samjhao"),
    "example": ("give another example", "another example", "இன்னொரு example", "एक और उदाहरण", "ek aur example"),
    "question": ("ask me a question", "repeat the question", "start assessment", "ஒரு கேள்வி", "सवाल पूछ"),
    "progress": ("show my progress", "எனது முன்னேற்றம்", "मेरी प्रगति"),
    "next": ("next topic", "அடுத்த தலைப்பு", "अगला विषय"),
}
LANGUAGE_COMMANDS = {
    "ta": ("explain in tamil", "tamil mein", "தமிழ்ல", "தமிழில்"),
    "hi": ("explain in hindi", "hindi mein", "हिंदी में", "हिन्दी में"),
    "en": ("explain in english", "english mein", "अंग्रेज़ी में", "ஆங்கிலத்தில்"),
}
COPY = {
    "en": {
        "unclear": "Needs clarification. Try a short, complete sentence or dictate the unclear part again in a quieter place.",
        "limited": "This prototype covers Class 11 Laws of Motion. Name a supported topic such as Newton’s third law, or choose one from the topic list.",
        "force": "Did you mean force? Review the correction before submitting it.",
        "progress": "Opening your saved learning progress.",
        "slow": "Playback speed set to 0.75×. Use Play explanation to listen again.",
        "partial": "Good attempt. Review the missing ideas, then try the question again.",
        "magnitude": "You got the opposite direction. The two forces also have equal magnitude. Try saying both ideas together.",
        "practice": "You covered the central ideas. Read the English model and explain the idea in your own words.",
        "english": "Here is a separate review of your English transcript and the physics it describes.",
        "regional": "English expression not assessed yet. Try an independent answer in English when you are ready.",
    },
    "ta": {
        "unclear": "பதில் தெளிவாக இல்லை. தெளிவில்லாத பகுதியை அமைதியான இடத்தில் சிறிய வாக்கியமாக மீண்டும் சொல்.",
        "limited": "இந்தப் பயிற்சியில் 11ஆம் வகுப்பு இயக்க விதிகள் மட்டுமே உள்ளன. நியூட்டனின் மூன்றாம் விதி போன்ற தலைப்பைத் தேர்ந்தெடு.",
        "force": "“force” என்று சொன்னாயா? திருத்தத்தைச் சரிபார்த்து உறுதிசெய்.",
        "progress": "சேமித்த முன்னேற்றத்தைத் திறக்கிறேன்.",
        "slow": "ஒலி வேகம் 0.75×. விளக்கத்தை மீண்டும் கேட்கலாம்.",
        "partial": "நல்ல முயற்சி. விடுபட்ட கருத்துகளைப் பார்த்து மறுபடியும் முயற்சி செய்.",
        "magnitude": "நீ சொன்னது சரி. ஆனால் இரண்டு forces-ம் equal magnitude கொண்டிருக்கும். இப்போ மறுபடியும் சொல்லிப் பாரு.",
        "practice": "முக்கிய கருத்துகளைச் சொன்னாய். ஆங்கில மாதிரியைப் படித்து உன் சொற்களில் விளக்கு.",
        "english": "உன் ஆங்கில உரைக்கும் அறிவியல் கருத்துக்கும் தனித்தனியான பின்னூட்டம்.",
        "regional": "ஆங்கில வெளிப்பாடு இன்னும் மதிப்பிடப்படவில்லை. தயாரானதும் ஆங்கிலத்தில் முயற்சி செய்.",
    },
    "hi": {
        "unclear": "उत्तर स्पष्ट नहीं है। शांत जगह पर अस्पष्ट हिस्से को छोटे वाक्य में दोबारा कहो।",
        "limited": "इस अभ्यास में कक्षा 11 के गति के नियम हैं। न्यूटन का तीसरा नियम या सूची से कोई विषय चुनो।",
        "force": "क्या तुम्हारा मतलब “force” था? सुधार जाँचकर पुष्टि करो।",
        "progress": "तुम्हारी प्रगति खोल रहे हैं।",
        "slow": "ऑडियो की गति 0.75× है। व्याख्या फिर से चला सकते हो।",
        "partial": "अच्छा प्रयास। छूटे हुए विचार देखकर दोबारा कोशिश करो।",
        "magnitude": "विपरीत दिशा सही है। दोनों बलों का परिमाण भी बराबर है। दोनों विचार एक साथ कहो।",
        "practice": "मुख्य विचार सही हैं। अंग्रेज़ी उदाहरण पढ़ो और अपने शब्दों में समझाओ।",
        "english": "तुम्हारे अंग्रेज़ी पाठ और विज्ञान के विचार की अलग-अलग समीक्षा।",
        "regional": "अंग्रेज़ी अभिव्यक्ति का आकलन अभी नहीं हुआ है। तैयार होने पर अंग्रेज़ी में समझाओ।",
    },
}
ENGLISH_QUESTION = "Explain the concept in your own words in one or two complete English sentences."


def folded(text):
    return unicodedata.normalize("NFC", text).casefold().replace("’", "'")


def includes(text, phrases):
    return any(re.search(r"(?<![a-z0-9])" + re.escape(phrase) + r"(?![a-z0-9])", text) for phrase in phrases)


def identify_topic(text, selected):
    candidates = []
    for topic in TOPICS.values():
        aliases = [alias for alias in topic["aliases"] if includes(text, [alias])]
        if aliases:
            specificity = max(len(alias) + len(alias.split()) * 6 for alias in aliases)
            candidates.append((specificity, topic["id"] == selected, topic["id"]))
    return max(candidates)[2] if candidates else None


def literal_negation(text, start, end):
    before = re.split(r"[,.;!?]|\b(?:but|however|although)\b", text[:start])[-1][-48:]
    after = text[end:end + 26]
    return (
        bool(re.search(r"(?:\b(?:not|never|no|nahi|isn't|aren't|doesn't|don't|cannot)\b"
                       r"|नहीं|இல்லை|அல்ல)(?:\s+(?:an?|the|always|necessarily|in|of|to|exactly|mean|both|have|be|acts?|point|on)){0,5}\s*$",
                       before))
        or bool(re.match(r"[\s-]*(?:नहीं|இல்லை|அல்ல|\bnahi\b)", after))
    )


def find_evidence(pattern, text):
    for match in re.finditer(pattern, text, re.IGNORECASE):
        if not literal_negation(text, match.start(), match.end()):
            return match.group()[:180]
    return None


def assess_concept(text, topic):
    errors = [item for item in topic["misconceptions"] if find_evidence(item["pattern"], text)]
    blocked = {item["conflicts_with"] for item in errors}
    evidence = [
        Evidence(concept=item["concept"], weight=item["weight"],
                 quote=None if index in blocked else find_evidence(item["pattern"], text))
        for index, item in enumerate(topic["rubric"])
    ]
    if not errors and not any(item.quote for item in evidence):
        return None
    return ConceptAssessment(
        score=sum(item.weight for item in evidence if item.quote),
        evidence=evidence,
        understood=[item.concept for item in evidence if item.quote],
        missing=[item.concept for item in evidence if not item.quote],
        misconceptions=[item["label"] for item in errors],
        revision=topic["revision"],
    )


def assess_english(text, topic):
    if re.search(r"[\u0900-\u097f\u0b80-\u0bff]", text):
        return None
    words = re.findall(r"[a-z]+(?:'[a-z]+)?", folded(text))
    if re.search(r"\b(?:hai|hain|hota|kaise|nahi|dono|barabar|pannum|irukkum|nammala|apdi)\b", folded(text)):
        return None
    verb = bool(re.search(r"\b(?:is|are|has|have|acts?|exerts?|appl(?:y|ies)|push(?:es)?|pulls?|changes?|stays?|resists?|equals?|moves?|accelerates?|depends?|maintains?|becomes?|remains?)\b", folded(text)))
    if len(words) < 4 or not verb:
        return None
    vocabulary = any(includes(folded(text), [term, term + "s"]) for term in topic["terms"])
    academic = bool(re.search(r"\b(?:object|objects|force|forces|mass|acceleration|speed|velocity|momentum|reaction|inertia|motion|weight)\b", folded(text)))
    dimensions = {
        "Relevant academic vocabulary": vocabulary,
        "Clear statement in the transcript": len(words) >= 7 and bool(re.search(r"\b(?:the|a|an|when|if|it|they|one|two|both)\b", folded(text))),
        "Basic sentence completeness": len(words) >= 6 and verb,
        "Meaningful academic statement": academic and verb,
    }
    score = sum(dimensions.values()) * 25
    feedback = ("Try giving a second example using the same physics terms." if score >= 75 else
                "Use an academic term from the model answer, then state what happens and to which object.")
    return EnglishAssessment(score=score, dimensions=dimensions, feedback=feedback)


def process(stage, selected, language, raw):
    text = folded(raw)
    topic_id = selected
    language_command = next((code for code, phrases in LANGUAGE_COMMANDS.items() if includes(text, phrases)), None)
    command = next((name for name, phrases in COMMANDS.items() if includes(text, phrases)), None)
    asked_topic = identify_topic(text, selected)
    question_form = bool(re.search(r"\?|\b(?:explain|what is|what are|tell me about|samjha(?:o|iye)?|kya hai|why|how)\b"
                                   r"|புரியல|விளக்கு|समझा|क्या", text))
    if language_command:
        language = language_command
    if asked_topic and (stage == "learn" or question_form or language_command):
        topic_id = asked_topic
    if command == "next":
        index = TOPIC_ORDER.index(topic_id)
        topic_id = TOPIC_ORDER[(index + 1) % len(TOPIC_ORDER)]
    topic = TOPICS[topic_id]
    lesson = topic["lessons"][language]
    copy = COPY[language]

    def reply(kind, message, next_stage=stage, **kwargs):
        return Reply(kind=kind, message=message, topic_id=topic_id, language=language, next_stage=next_stage, **kwargs)

    if not re.search(r"[^\W\d_]", raw, re.UNICODE) or re.fullmatch(r"(?:um+|uh+|hmm+|[.\s?…-]+)", text) or text.endswith(("...", "…", "[inaudible]")):
        return reply("clarification", copy["unclear"])
    if re.search(r"\bfour\b(?!\s+(?:newtons?|n\b|objects|forces|times|kilograms?))", text):
        return reply("clarification", copy["force"], suggestion=re.sub(
            r"\bfour\b(?!\s+(?:newtons?|n\b|objects|forces|times|kilograms?))", "force", raw, flags=re.I))
    if command in {"progress", "slow"}:
        return reply("command", copy[command], command=command)
    if command == "question":
        return reply("question", lesson["follow_up"], "concept")
    if command == "example":
        return reply("explanation", lesson["other_example"], "concept", follow_up=lesson["follow_up"])
    if command in {"again", "next"} or language_command or stage == "learn" or question_form:
        if not (asked_topic or command or language_command or re.fullmatch(r"(?:please )?(?:explain|describe) (?:this|it|the selected topic)[.!?]*", text)):
            return reply("limited", copy["limited"])
        return reply("explanation", lesson["definition"], "concept", follow_up=lesson["follow_up"])

    concept = assess_concept(raw, topic)
    english = assess_english(raw, topic) if stage == "english" else None
    if concept is None and english is None:
        return reply("clarification", copy["unclear"])
    ready = (concept is not None and not concept.misconceptions and concept.score >=
             (50 if topic_id in {"third-law", "action-reaction"} else 65))
    has_direction_only = bool(concept and topic_id in {"third-law", "action-reaction"}
                              and concept.evidence[2].quote and not concept.evidence[1].quote and not concept.misconceptions)
    message = copy["english"] if english else copy["regional"] if stage == "english" else (
        copy["practice"] if ready else copy["magnitude"] if has_direction_only else copy["partial"]
    )
    return reply(
        "assessment", message, "english" if english or ready or stage == "english" else "concept",
        concept=concept, english=english,
        follow_up=ENGLISH_QUESTION if ready and stage != "english" else lesson["follow_up"] if not ready else None,
        model=topic["model"] if ready or stage == "english" else None,
        terms=topic["terms"] if ready or stage == "english" else [],
    )
