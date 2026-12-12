"""Answer a question with Claude, through a JSON cache so the demo path never waits.

The cache file ships with the app: run ``python -m app.warm`` before recording to
fill it with the storyboard's questions. A hit returns at once with ``cached=True``.
Without credentials, or when the call fails, the answer comes from ``seed.FALLBACK``.
"""

from __future__ import annotations

import hashlib
import json
import os
import threading
from pathlib import Path
from typing import Any, Protocol

from . import seed

MODEL = os.environ.get("LLM_MODEL", "claude-opus-5-5")
EFFORT = os.environ.get("LLM_EFFORT", "low")  # short chat answers; raise for harder tasks
MAX_TOKENS = 2048
CACHE_PATH = Path(os.environ.get("ANSWER_CACHE", Path(__file__).parent / "answers.json"))

_lock = threading.Lock()


class Client(Protocol):
    """The slice of ``anthropic.Anthropic`` this module uses (tests pass a fake)."""

    @property
    def beta(self) -> Any: ...


def key(question: str) -> str:
    norm = " ".join(question.lower().split()).rstrip("?.! ")
    return hashlib.sha256(norm.encode()).hexdigest()[:16]


def load_cache(path: Path = CACHE_PATH) -> dict[str, dict[str, str]]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def save_cache(cache: dict[str, dict[str, str]], path: Path = CACHE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, indent=2, sort_keys=True, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def has_credentials() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def default_client() -> Client | None:
    if not has_credentials():
        return None
    import anthropic

    return anthropic.Anthropic(timeout=30.0, max_retries=1)


def call_claude(client: Client, question: str) -> str | None:
    """One short answer, or None on refusal or an empty reply."""
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=MAX_TOKENS,
        system=seed.SYSTEM,
        output_config={"effort": EFFORT},
        # On a safety decline the API retries on a suitable model inside the same call.
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        messages=[{"role": "user", "content": question}],
    )
    if response.stop_reason == "refusal":
        return None
    text = "".join(b.text for b in response.content if b.type == "text").strip()
    return text or None


def answer(
    question: str, client: Client | None = None, path: Path = CACHE_PATH
) -> tuple[str, bool]:
    """Return ``(answer, cached)``. Never raises for model or network trouble."""
    k = key(question)
    with _lock:
        hit = load_cache(path).get(k)
    if hit:
        return hit["answer"], True

    client = client if client is not None else default_client()
    if client is None:
        return seed.FALLBACK, False
    try:
        text = call_claude(client, question)
    except Exception:  # noqa: BLE001 - the demo must not break on an API error
        text = None
    if text is None:
        return seed.FALLBACK, False

    with _lock:
        cache = load_cache(path)
        cache[k] = {"question": question, "answer": text}
        save_cache(cache, path)
    return text, False
