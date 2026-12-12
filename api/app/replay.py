"""Recorded Bus Arrival replies from the field test, played back on a loop.

Each file in data/replays/ is one real moment cut by fieldtest/make_replay.py:
``{id, svc, stop, run, play_from, frames: [{t, services}]}``. Files sort by name, and the
first is the default (the one the judge tour starts on).
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from functools import cache
from pathlib import Path
from typing import Any

DIR = Path(__file__).parent / "data" / "replays"


@cache
def recordings() -> list[dict[str, Any]]:
    return [json.loads(p.read_text("utf-8")) for p in sorted(DIR.glob("*.json"))]


def find(stop: str, rec: str | None = None) -> dict[str, Any] | None:
    """The recording ``rec`` if it is for ``stop``, else the first recording for ``stop``."""
    for r in recordings():
        if r["stop"] == stop and r["frames"] and (rec is None or r["id"] == rec):
            return r
    return find(stop) if rec is not None else None


def default_stop() -> str | None:
    recs = recordings()
    return recs[0]["stop"] if recs else None


def frame(stop: str, at: float, rec: str | None = None) -> tuple[datetime, dict[str, Any], str] | None:
    """The recorded reply in force ``at`` seconds into the replay, the clock time it stands
    for, and the recording's id.

    Playback loops from ``play_from`` (if set) to the last frame; frames before it are
    lead-in, there so the gap history has the minutes before the loop starts.
    """
    r = find(stop, rec)
    if r is None:
        return None
    frames = r["frames"]
    start = datetime.fromisoformat(r.get("play_from") or frames[0]["t"])
    span = (datetime.fromisoformat(frames[-1]["t"]) - start).total_seconds() or 1.0
    now = start + timedelta(seconds=at % span)
    current = frames[0]
    for f in frames:
        if datetime.fromisoformat(f["t"]) <= now:
            current = f
        else:
            break
    return now, {"Services": current["services"]}, r["id"]


def history(
    stop: str, now: datetime, rec: str | None = None, minutes: float = 10
) -> list[tuple[datetime, dict[str, Any]]]:
    """The recorded replies for ``stop`` from ``minutes`` before ``now`` up to ``now``."""
    r = find(stop, rec)
    if r is None:
        return []
    out = []
    for f in r["frames"]:
        t = datetime.fromisoformat(f["t"])
        if now - timedelta(minutes=minutes) <= t <= now:
            out.append((t, {"Services": f["services"]}))
    return out
