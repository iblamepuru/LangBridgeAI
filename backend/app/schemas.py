from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


Language = Literal["en", "ta", "hi"]
Stage = Literal["learn", "concept", "english"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SessionInput(Input):
    request_id: UUID


class Transcript(Input):
    session_id: UUID
    request_id: UUID
    topic_id: str = Field(min_length=1, max_length=40)
    language: Language
    confirmed: Literal[True]
    transcript: str = Field(min_length=1, max_length=1500)


class Reset(Input):
    confirmed: Literal[True]


class Evidence(BaseModel):
    concept: str
    weight: int
    quote: str | None


class ConceptAssessment(BaseModel):
    score: int = Field(ge=0, le=100)
    evidence: list[Evidence]
    understood: list[str]
    missing: list[str]
    misconceptions: list[str]
    revision: str


class EnglishAssessment(BaseModel):
    score: int = Field(ge=0, le=100)
    dimensions: dict[str, bool]
    feedback: str


class Reply(BaseModel):
    kind: Literal["explanation", "question", "assessment", "clarification", "limited", "command"]
    message: str
    language: Language
    topic_id: str
    next_stage: Stage = "learn"
    follow_up: str | None = None
    model: str | None = None
    terms: list[str] = []
    concept: ConceptAssessment | None = None
    english: EnglishAssessment | None = None
    suggestion: str | None = None
    command: Literal["progress", "slow"] | None = None
