"""Bunchwatch API: stop search, and arrivals (live or replay) with the bunch warning."""

from __future__ import annotations

import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from functools import cache
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import bunch, lta, replay, route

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


@app.get("/api/stops/near")
def near(lat: float, lon: float, limit: int = 6) -> list[dict[str, Any]]:
    """The closest stops to a point, each with its distance in metres."""
    import math

    k = math.cos(math.radians(lat))
    def dist(s: dict[str, Any]) -> float:
        return math.hypot((s["lat"] - lat) * 110_540, (s["lon"] - lon) * 111_320 * k)
    best = sorted(stops(), key=dist)[:limit]
    return [{**s, "m": round(dist(s))} for s in best]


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
             "play_from": r.get("play_from") or r["frames"][0]["t"]}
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
    return {"stop": info, "mode": mode, "t": now.isoformat(), "rule": bunch.CURRENT,
            "rec": rec if mode == "replay" else None, "services": services}  # fmt: skip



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


# --- Route radar ---------------------------------------------------------------------

_pool = ThreadPoolExecutor(max_workers=8)


def _ends(svc: str) -> list[dict[str, Any]]:
    out = []
    for d, stops in route.directions(svc).items():
        first, last = stops_by_code().get(stops[0][0]), stops_by_code().get(stops[-1][0])
        out.append({"direction": d, "from": first and first["name"], "to": last and last["name"],
                    "km": stops[-1][1], "stops": len(stops)})  # fmt: skip
    return out


@app.get("/api/services")
def services(q: str = Query("", max_length=10), limit: int = 8) -> list[dict[str, Any]]:
    """Bus services whose number starts with q, each with its directions."""
    q = q.strip().upper()
    names = sorted(route.routes(), key=_svc_key)
    hits = [n for n in names if n == q] + [n for n in names if q and n.startswith(q) and n != q]
    return [{"svc": n, "directions": _ends(n)} for n in hits[:limit]]


@app.get("/api/route")
def route_live(svc: str, direction: str = "1") -> dict[str, Any]:
    """Every bus of one service on its route right now."""
    if direction not in route.directions(svc):
        raise HTTPException(404, "unknown service or direction")
    if not lta.has_key():
        raise HTTPException(503, "live feed not configured")
    codes = route.sample(svc, direction)
    try:
        replies = dict(zip(codes, _pool.map(lta.bus_arrival, codes), strict=True))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"LTA feed error: {type(e).__name__}") from e
    snap = route.snapshot(svc, direction, replies, datetime.now(UTC))
    return {**snap, "mode": "live", "ends": _ends(svc)}


@app.get("/api/route/replays")
def route_replays() -> list[dict[str, Any]]:
    return [{"id": r["id"], "svc": r["svc"], "direction": r["direction"], "start": r["frames"][0]["t"],
             "end": r["frames"][-1]["t"]} for r in route.recordings()]  # fmt: skip


@app.get("/api/route/replay")
def route_replay(svc: str, direction: str = "1") -> dict[str, Any]:
    """A recorded evening of one route: every frame, for the radar to play back."""
    rec = next((r for r in route.recordings() if r["svc"] == svc and r["direction"] == direction), None)
    if rec is None:
        raise HTTPException(404, "no recording for this route")
    return {**rec, "mode": "replay", "ends": _ends(svc)}


# --- The city: bunched right now at the busy stops -----------------------------------


@cache
def _city_replay() -> dict[str, Any]:
    return json.loads((DATA / "city-replay.json").read_text("utf-8"))


def _city_stops() -> list[dict[str, Any]]:
    return [stops_by_code()[c] for c in _city_replay()["stops"] if c in stops_by_code()]


def _flags(services: list[dict[str, Any]], now: datetime) -> list[dict[str, Any]]:
    out = []
    for s in services:
        f = bunch.detect(s, now)
        if f:
            out.append({"svc": s["ServiceNo"], "gap": f["gap"], "advice": f["advice"], "eta1": f["eta1"],
                        "load1": f["load1"], "load2": f["load2"]})  # fmt: skip
    return out


@app.get("/api/city")
def city_live() -> dict[str, Any]:
    """Every bunch at the busy stops right now."""
    if not lta.has_key():
        raise HTTPException(503, "live feed not configured")
    stops_ = _city_stops()
    try:
        replies = list(_pool.map(lta.bus_arrival, [s["code"] for s in stops_]))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"LTA feed error: {type(e).__name__}") from e
    now = datetime.now(UTC)
    flags = {s["code"]: _flags(r.get("Services", []), now) for s, r in zip(stops_, replies, strict=True)}
    return {"mode": "live", "t": now.isoformat(), "stops": stops_, "flags": {k: v for k, v in flags.items() if v}}


@app.get("/api/city/replay")
def city_replay() -> dict[str, Any]:
    """A recorded half hour at the busy stops, for when buses aren't running."""
    r = _city_replay()
    return {"mode": "replay", "stops": _city_stops(),
            "frames": [{"t": f["t"], "flags": f["stops"]} for f in r["frames"]]}  # fmt: skip


@app.get("/api/patterns")
def patterns() -> dict[str, Any]:
    """When and where buses bunched at the busy stops, from recorded LTA replies."""
    return json.loads((DATA / "patterns.json").read_text("utf-8"))
