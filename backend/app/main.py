import hashlib
import os
import secrets
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from starlette.staticfiles import StaticFiles

from app.database import Database, DuplicateRequest, MissingSession
from app.learning_engine import TOPICS, process
from app.schemas import Reply, Reset, SessionInput, Transcript

COOKIE = "langbridge_learner"


def anonymous_token(request):
    token = request.cookies.get(COOKIE, "")
    return token if 40 <= len(token) <= 64 else ""


def learner_id(token):
    return hashlib.sha256(token.encode()).hexdigest() if token else ""


def catalogue_view(topic):
    return {key: topic[key] for key in ("id", "title", "source", "terms", "model", "revision")} | {
        "rubric": [{"concept": item["concept"], "weight": item["weight"]} for item in topic["rubric"]],
    }


def create_app(database_path=None, frontend_path=None):
    database = Database(Path(database_path or os.environ.get("DATABASE_PATH", "data/langbridge.db")))
    frontend = Path(frontend_path or os.environ.get("FRONTEND_PATH", "frontend/dist")).resolve()

    @asynccontextmanager
    async def lifespan(_app):
        database.initialize()
        yield

    app = FastAPI(title="LangBridge AI", version="1.0.0", lifespan=lifespan)

    @app.middleware("http")
    async def protect_learning_data(request: Request, call_next):
        if request.url.path.startswith("/api/"):
            length = request.headers.get("content-length", "0")
            if not length.isdecimal() or int(length) > 16384:
                return JSONResponse({"detail": "This request is too large."}, status_code=413)
        response = await call_next(request)
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(RequestValidationError)
    async def validate_input(_request, error):
        fields = [str(item["loc"][-1]) for item in error.errors()]
        return JSONResponse({"detail": "Check these fields before submitting: " + ", ".join(dict.fromkeys(fields)) + "."},
                            status_code=422)

    @app.exception_handler(sqlite3.Error)
    async def database_error(_request, _exc):
        return JSONResponse({"detail": "Learning storage is temporarily unavailable. Your draft can be retried."},
                            status_code=503)

    @app.exception_handler(MissingSession)
    async def missing_session(_request, _exc):
        return JSONResponse({"detail": "This learning session is unavailable. Start a new session and retry."}, status_code=404)

    @app.exception_handler(DuplicateRequest)
    async def duplicate_request(_request, _exc):
        return JSONResponse({"detail": "This request ID already belongs to a different transcript."}, status_code=409)

    @app.get("/api/health")
    def health():
        database.check()
        return {"status": "ok", "mode": "local"}

    @app.get("/api/topics")
    def topics():
        return [catalogue_view(topic) for topic in TOPICS.values()]

    @app.get("/api/topics/{topic_id}")
    def topic_detail(topic_id: str):
        if topic_id not in TOPICS:
            raise HTTPException(404, "Choose a topic from Laws of Motion.")
        topic = TOPICS[topic_id]
        return catalogue_view(topic) | {"lessons": topic["lessons"]}

    @app.post("/api/session", status_code=201)
    def session(data: SessionInput, request: Request, response: Response):
        token = anonymous_token(request) or secrets.token_urlsafe(32)
        session_id = str(data.request_id)
        database.session(learner_id(token), session_id)
        response.set_cookie(COOKIE, token, httponly=True, samesite="strict", max_age=60 * 60 * 24 * 365,
                            secure=os.environ.get("SECURE_COOKIES", "false").lower() == "true")
        return {"id": session_id}

    @app.get("/api/session/{session_id}")
    def restore(session_id: UUID, request: Request):
        return {"id": str(session_id), "turns": database.restore(learner_id(anonymous_token(request)), str(session_id))}

    def store_reply(data, request, stage):
        if data.topic_id not in TOPICS:
            raise HTTPException(404, "Choose a topic from Laws of Motion.")
        return database.save(
            learner_id(anonymous_token(request)), str(data.session_id), str(data.request_id),
            data.model_dump(mode="json") | {"stage": stage},
            lambda: process(stage, data.topic_id, data.language, data.transcript),
        )

    @app.post("/api/learn", response_model=Reply)
    def learn(data: Transcript, request: Request):
        return store_reply(data, request, "learn")

    @app.post("/api/assess", response_model=Reply)
    def assess(data: Transcript, request: Request):
        return store_reply(data, request, "concept")

    @app.post("/api/english-practice", response_model=Reply)
    def english(data: Transcript, request: Request):
        return store_reply(data, request, "english")

    @app.get("/api/progress")
    def progress(request: Request):
        summary = database.progress(learner_id(anonymous_token(request)))
        return summary | {"revision": [{"topic_id": key, "guidance": TOPICS[key]["revision"]} for key in summary.pop("revision_topics")]}

    @app.delete("/api/progress", status_code=204)
    def reset(data: Reset, request: Request, response: Response):
        database.reset(learner_id(anonymous_token(request)))
        response.delete_cookie(COOKIE)

    assets = frontend / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def client(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "This API route does not exist.")
        if path == "learning.webp":
            image = frontend / path
            if image.is_file():
                return FileResponse(image)
        if (frontend / "index.html").is_file() and not Path(path).suffix:
            return FileResponse(frontend / "index.html")
        raise HTTPException(404, "Page unavailable.")

    return app


app = create_app()
