"""Recorded Bus Arrival replies from the field test, played back on a loop for the demo."""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from functools import cache
from pathlib import Path
from typing import Any

DATA = Path(__file__).parent / "data" / "replay.json"


@cache
def load() -> dict[str, Any]:
    if not DATA.exists():
        return {"stop": None, "frames": []}
    return json.loads(DATA.read_text("utf-8"))


def frame(stop: str, at: float) -> tuple[datetime, dict[str, Any]] | None:
    """The recorded reply in force ``at`` seconds into the replay, and the clock time it stands for.

    Playback loops from ``play_from`` (if set) to the last frame; frames before it are
    lead-in, there so the gap history has the minutes before the loop starts.
    """
    rec = load()
    frames = rec["frames"]
    if rec["stop"] != stop or not frames:
        return None
    start = datetime.fromisoformat(rec.get("play_from") or frames[0]["t"])
    span = (datetime.fromisoformat(frames[-1]["t"]) - start).total_seconds() or 1.0
    now = start + timedelta(seconds=at % span)
    current = frames[0]
    for f in frames:
        if datetime.fromisoformat(f["t"]) <= now:
            current = f
        else:
            break
    return now, {"Services": current["services"]}


def history(stop: str, now: datetime, minutes: float = 10) -> list[tuple[datetime, dict[str, Any]]]:
    """The recorded replies for ``stop`` from ``minutes`` before ``now`` up to ``now``."""
    rec = load()
    if rec["stop"] != stop:
        return []
    out = []
    for f in rec["frames"]:
        t = datetime.fromisoformat(f["t"])
        if now - timedelta(minutes=minutes) <= t <= now:
            out.append((t, {"Services": f["services"]}))
    return out
