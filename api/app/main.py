"""Bunchwatch API: stop search, arrivals (live or replay) with the bunch warning, and the field test results."""

from __future__ import annotations

import json
import os
from datetime import UTC, datetime, timedelta
from functools import cache
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import bunch, lta, replay

DATA = Path(__file__).parent / "data"
app = FastAPI(title="bunchwatch")

origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["*"])


@cache
def stops() -> list[dict[str, Any]]:
    return json.loads((DATA / "stops.json").read_text("utf-8"))


@cache
def stops_by_code() -> dict[str, dict[str, Any]]:
    return {s["code"]: s for s in stops()}


@app.get("/api/health")
def health() -> dict[str, object]:
    return {"status": "ok", "live": lta.has_key(), "rule": bunch.CURRENT,
            "replay_stop": replay.default_stop()}  # fmt: skip


@app.get("/api/stops")
def search(q: str = Query("", max_length=60), limit: int = 8) -> list[dict[str, Any]]:
    q = q.strip().lower()
    if not q:
        return []
    exact = [s for s in stops() if s["code"] == q]
    hits = [s for s in stops() if q in s["name"].lower() or q in s["road"].lower()]
    return (exact + hits)[:limit]


def _bus(b: dict[str, Any], now: datetime) -> dict[str, Any] | None:
    e = bunch.eta_s(b, now)
    if e is None:
        return None
    lat, lon = float(b.get("Latitude") or 0), float(b.get("Longitude") or 0)
    return {"eta_s": round(e), "load": b.get("Load") or None, "type": b.get("Type") or None,
            "monitored": bool(b.get("Monitored")), "lat": lat or None, "lon": lon or None}  # fmt: skip


@app.get("/api/replays")
def replays() -> list[dict[str, Any]]:
    """The recorded moments a judge can pick from, default first."""
    by_code = stops_by_code()
    return [{"id": r["id"], "svc": r.get("svc"), "stop": by_code.get(r["stop"]),
             "kind": r.get("kind", "bunch"), "play_from": r.get("play_from") or r["frames"][0]["t"]}
            for r in replay.recordings()]  # fmt: skip


@app.get("/api/arrivals")
def arrivals(
    stop: str, mode: Literal["live", "replay"] = "replay", at: float = 0, rec: str | None = None
) -> dict[str, Any]:
    info = stops_by_code().get(stop)
    if info is None:
        raise HTTPException(404, "unknown stop")
    if mode == "replay":
        got = replay.frame(stop, at, rec)
        if got is None:
            raise HTTPException(404, "no replay for this stop")
        now, data, rec = got
    else:
        if not lta.has_key():
            raise HTTPException(503, "live feed not configured")
        try:
            data = lta.bus_arrival(stop)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(502, f"LTA feed error: {type(e).__name__}") from e
        now = datetime.now(UTC)
    services = []
    for s in data.get("Services", []):
        buses = [x for k in ("NextBus", "NextBus2", "NextBus3") if (x := _bus(s.get(k) or {}, now))]
        services.append({"svc": s["ServiceNo"], "operator": s.get("Operator"), "buses": buses,
                         "bunch": bunch.detect(s, now)})  # fmt: skip
    for svc in services:
        if svc["bunch"]:
            svc["bunch"]["history"] = _history(stop, svc["svc"], mode, now, svc["bunch"]["gap"], rec)
        elif mode == "live":
            _live_history.pop((stop, svc["svc"]), None)  # the run of warnings is broken
    services.sort(key=lambda s: (s["bunch"] is None, _svc_key(s["svc"])))
    recording = _recording(rec, data, now) if mode == "replay" else None
    return {"stop": info, "mode": mode, "t": now.isoformat(), "rule": bunch.CURRENT,
            "rec": rec if mode == "replay" else None, "recording": recording,
            "services": services}  # fmt: skip


def _recording(rec: str | None, data: dict[str, Any], now: datetime) -> dict[str, Any] | None:
    """For a wrong warning from an earlier run: what that run's rule says at this moment."""
    r = next((x for x in replay.recordings() if x["id"] == rec), None)
    if r is None or r.get("kind") != "wrong" or not r.get("then_rule"):
        return None
    s = next((x for x in data.get("Services", []) if x["ServiceNo"] == r["svc"]), None)
    then = bunch.RULES[r["then_rule"]](s, now) if s else None
    return {"kind": "wrong", "svc": r["svc"], "then_rule": r["then_rule"], "run": r.get("run"),
            "real_gap_s": r.get("real_gap_s"), "then_gap": then["gap"] if then else None}  # fmt: skip


HISTORY_MIN = 10
_live_history: dict[tuple[str, str], list[tuple[datetime, int]]] = {}


def _history(
    stop: str, svc: str, mode: str, now: datetime, gap: int, rec: str | None = None
) -> list[dict[str, Any]]:
    """How the predicted gap between this pair changed over the last few minutes, oldest
    first: the unbroken run of polls that flagged this service, ending now."""
    points: list[tuple[datetime, int]] = []
    if mode == "replay":
        for t, data in replay.history(stop, now, rec, HISTORY_MIN):
            s = next((x for x in data["Services"] if x["ServiceNo"] == svc), None)
            flag = bunch.detect(s, t) if s else None
            points = [*points, (t, flag["gap"])] if flag else []
    else:
        old = [p for p in _live_history.get((stop, svc), []) if now - p[0] <= timedelta(minutes=HISTORY_MIN)]
        if not old or (now - old[-1][0]).total_seconds() >= 15:
            old.append((now, gap))
        _live_history[(stop, svc)] = points = old
    return [{"ago_s": round((now - t).total_seconds()), "gap": g} for t, g in points]


def _svc_key(svc: str) -> tuple[int, str]:
    digits = "".join(c for c in svc if c.isdigit())
    return (int(digits) if digits else 9999, svc)


@app.get("/api/fieldtest")
def fieldtest() -> dict[str, Any]:
    f = DATA / "fieldtest.json"
    return json.loads(f.read_text("utf-8")) if f.exists() else {"runs": []}
