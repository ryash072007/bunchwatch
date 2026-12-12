"""The bunching rule. The field test runs exactly this code, so its numbers are the app's numbers."""

from __future__ import annotations

from datetime import datetime
from typing import Any

GAP_S = 120  # two buses of one service due within 2 minutes of each other
HORIZON_S = 600  # only warn about buses due in the next 10 minutes

# LTA's crowd levels, best first: seats available, standing available, limited standing.
LOAD_RANK = {"SEA": 0, "SDA": 1, "LSD": 2}
LOAD_WORDS = {"SEA": "seats", "SDA": "standing", "LSD": "packed"}


def eta_s(bus: dict[str, Any] | None, now: datetime) -> float | None:
    """Seconds from ``now`` until the bus is due, or None if LTA has no estimate."""
    s = (bus or {}).get("EstimatedArrival")
    if not s:
        return None
    return (datetime.fromisoformat(s) - now).total_seconds()


def advice(load1: str | None, load2: str | None) -> str:
    """'wait' when the second bus has more room, 'first' when the first does, else 'either'."""
    r1, r2 = LOAD_RANK.get(load1 or ""), LOAD_RANK.get(load2 or "")
    if r1 is None or r2 is None or r1 == r2:
        return "either"
    return "wait" if r2 < r1 else "first"


def v1(service: dict[str, Any], now: datetime) -> dict[str, Any] | None:
    """Flag when NextBus and NextBus2 are due within GAP_S of each other."""
    a, b = service.get("NextBus") or {}, service.get("NextBus2") or {}
    ea, eb = eta_s(a, now), eta_s(b, now)
    if ea is None or eb is None or not (0 <= ea <= HORIZON_S):
        return None
    gap = eb - ea
    if gap > GAP_S:
        return None
    return {"eta1": round(ea), "eta2": round(eb), "gap": round(gap),
            "load1": a.get("Load"), "load2": b.get("Load"),
            "mon1": a.get("Monitored"), "mon2": b.get("Monitored"),
            "advice": advice(a.get("Load"), b.get("Load"))}  # fmt: skip


RULES = {"v1": v1}
CURRENT = "v1"


def detect(service: dict[str, Any], now: datetime, rule: str = CURRENT) -> dict[str, Any] | None:
    return RULES[rule](service, now)
