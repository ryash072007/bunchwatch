"""The template's API: a health check and one question endpoint."""

from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import llm

app = FastAPI(title="hackpilot app")

origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class AskIn(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


class AskOut(BaseModel):
    answer: str
    cached: bool


@app.get("/api/health")
def health() -> dict[str, object]:
    return {"status": "ok", "model": llm.MODEL, "llm": llm.has_credentials()}


@app.post("/api/ask")
def ask(body: AskIn) -> AskOut:
    text, cached = llm.answer(body.question)
    return AskOut(answer=text, cached=cached)
