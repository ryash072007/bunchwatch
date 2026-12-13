"""Route radar: every bus of one service along its route, from a handful of stop replies.

LTA gives no vehicle positions by route, only the next three buses at each stop, each with
its lat/lon. So we ask a stop every SAMPLE_KM or so along the route, gather every bus that
reports a position, merge the ones seen at several stops (same position = same bus), and
place each one on the route line. Consecutive buses closer than BUNCH_S apart, by their
predicted arrival at the same stop, are a bunch.
"""

from __future__ import annotations

import json
import math
from datetime import datetime
from functools import cache
from pathlib import Path
from typing import Any

from . import bunch

DATA = Path(__file__).parent / "data"
SAMPLE_KM = 2.2
BUNCH_S = 90  # the board's v2 gap
MERGE_M = 120  # two sightings closer than this are one bus
KMH = 18  # typical city bus speed, for a gap when two buses share no asked stop


@cache
def routes() -> dict[str, dict[str, list[list[Any]]]]:
    return json.loads((DATA / "routes.json").read_text("utf-8"))


@cache
def _stops() -> dict[str, dict[str, Any]]:
    return {s["code"]: s for s in json.loads((DATA / "stops.json").read_text("utf-8"))}


def directions(svc: str) -> dict[str, list[list[Any]]]:
    return routes().get(svc, {})


def line(svc: str, direction: str) -> list[dict[str, Any]]:
    """The route's stops in order, each with its distance along the route in km."""
    out = []
    for code, km in directions(svc).get(direction, []):
        s = _stops().get(code)
        if s:
            out.append({"code": code, "name": s["name"], "road": s["road"],
                        "lat": s["lat"], "lon": s["lon"], "km": km})  # fmt: skip
    return out


def sample(svc: str, direction: str) -> list[str]:
    """The stops to ask: about one every SAMPLE_KM, always the last one."""
    stops = line(svc, direction)
    picked: list[dict[str, Any]] = []
    for s in stops[1:]:
        if not picked or s["km"] - picked[-1]["km"] >= SAMPLE_KM:
            picked.append(s)
    if stops and (not picked or picked[-1]["code"] != stops[-1]["code"]):
        picked.append(stops[-1])
    return [s["code"] for s in picked]


def _xy(lat: float, lon: float, lat0: float) -> tuple[float, float]:
    return lon * 111_320 * math.cos(math.radians(lat0)), lat * 110_540


def _on_line(stops: list[dict[str, Any]], upto: int, lat: float, lon: float) -> tuple[float, float]:
    """Project a position onto the route before stop index `upto`: (km along, metres off)."""
    lat0 = stops[0]["lat"]
    px, py = _xy(lat, lon, lat0)
    best = (stops[0]["km"], math.inf)
    for i in range(max(upto, 1)):
        a, b = stops[i], stops[i + 1]
        ax, ay = _xy(a["lat"], a["lon"], lat0)
        bx, by = _xy(b["lat"], b["lon"], lat0)
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
        d = math.hypot(px - (ax + t * dx), py - (ay + t * dy))
        if d < best[1]:
            best = (a["km"] + t * (b["km"] - a["km"]), d)
    return best


def snapshot(svc: str, direction: str, replies: dict[str, dict[str, Any]], now: datetime) -> dict[str, Any]:
    """Every bus on the route right now, upstream first, with the gaps between them.

    `replies` maps a sampled stop code to its raw BusArrival reply."""
    stops = line(svc, direction)
    index = {s["code"]: i for i, s in enumerate(stops)}
    sightings: list[dict[str, Any]] = []
    for code, data in replies.items():
        i = index.get(code)
        if i is None:
            continue
        s = next((x for x in data.get("Services", []) if x.get("ServiceNo") == svc), None)
        if not s:
            continue
        for k in ("NextBus", "NextBus2", "NextBus3"):
            b = s.get(k) or {}
            eta = bunch.eta_s(b, now)
            lat, lon = float(b.get("Latitude") or 0), float(b.get("Longitude") or 0)
            if eta is None or not b.get("Monitored") or not lat or not lon:
                continue
            km, off = _on_line(stops, i, lat, lon)
            if off > 400:  # a position that isn't on this route's line: the other direction
                continue
            sightings.append({"stop": code, "i": i, "eta": eta, "lat": lat, "lon": lon, "km": km,
                              "load": b.get("Load") or None, "type": b.get("Type") or None})  # fmt: skip

    # Merge sightings of one bus: same position (within MERGE_M), keep every ETA it has.
    buses: list[dict[str, Any]] = []
    lat0 = stops[0]["lat"] if stops else 1.3
    for s in sorted(sightings, key=lambda s: s["km"]):
        x, y = _xy(s["lat"], s["lon"], lat0)
        hit = next((b for b in buses if math.hypot(b["x"] - x, b["y"] - y) < MERGE_M), None)
        if hit:
            hit["etas"][s["stop"]] = s["eta"]
            continue
        buses.append({"x": x, "y": y, "lat": s["lat"], "lon": s["lon"], "km": round(s["km"], 2),
                      "load": s["load"], "type": s["type"], "etas": {s["stop"]: s["eta"]}})  # fmt: skip

    buses.sort(key=lambda b: b["km"])
    out = []
    for n, b in enumerate(buses):
        ahead = buses[n + 1] if n + 1 < len(buses) else None
        gap_s, est = None, False
        if ahead:
            common = set(b["etas"]) & set(ahead["etas"])
            if common:
                far = max(common, key=lambda c: index[c])  # the furthest stop both are bound for
                gap_s = round(b["etas"][far] - ahead["etas"][far])
            else:
                gap_s, est = round((ahead["km"] - b["km"]) / KMH * 3600), True
        out.append({"km": b["km"], "lat": b["lat"], "lon": b["lon"], "load": b["load"], "type": b["type"],
                    "gap_ahead_s": gap_s, "gap_est": est, "gap_ahead_km": round(ahead["km"] - b["km"], 2) if ahead else None,
                    "bunched": gap_s is not None and gap_s <= BUNCH_S})  # fmt: skip
    gaps = [b["gap_ahead_s"] for b in out if b["gap_ahead_s"] is not None and b["gap_ahead_s"] > 0]
    return {
        "svc": svc,
        "direction": direction,
        "t": now.isoformat(),
        "stops": [{k: s[k] for k in ("code", "name", "lat", "lon", "km")} for s in stops],
        "asked": list(replies),
        "buses": out,
        "bunched": sum(1 for b in out if b["bunched"]),
        "median_gap_s": sorted(gaps)[len(gaps) // 2] if gaps else None,
    }


@cache
def recordings() -> list[dict[str, Any]]:
    """Recorded route frames (data/route-replays/*.json), made by tools/make_route_replay.py."""
    folder = DATA / "route-replays"
    if not folder.exists():
        return []
    return [json.loads(f.read_text("utf-8")) for f in sorted(folder.glob("*.json"))]
