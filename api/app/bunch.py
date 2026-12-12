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


Prev = tuple[dict[str, Any], datetime] | None  # the same service at this stop one poll earlier


def _pair(service: dict[str, Any], now: datetime) -> tuple[float, float] | None:
    ea = eta_s(service.get("NextBus"), now)
    eb = eta_s(service.get("NextBus2"), now)
    if ea is None or eb is None:
        return None
    return ea, eb


def v1(service: dict[str, Any], now: datetime, prev: Prev = None, gap_s: float = GAP_S,
       persist: bool = False, min_lead_s: float = 0) -> dict[str, Any] | None:  # fmt: skip
    """Flag when NextBus and NextBus2 are due within ``gap_s`` of each other.

    With ``persist``, the previous poll must also have shown the same lead bus within GAP_S
    of the one behind it, so a pair that only touches the threshold once is not flagged.
    """
    a, b = service.get("NextBus") or {}, service.get("NextBus2") or {}
    pair = _pair(service, now)
    if pair is None or not (min_lead_s <= pair[0] <= HORIZON_S):
        return None
    ea, eb = pair
    gap = eb - ea
    if gap > gap_s:
        return None
    if persist:
        if prev is None:
            return None
        before = _pair(prev[0], prev[1])
        if before is None:
            return None
        same_lead = abs((prev[1].timestamp() + before[0]) - (now.timestamp() + ea)) <= 60
        if not same_lead or before[1] - before[0] > GAP_S:
            return None
    return {"eta1": round(ea), "eta2": round(eb), "gap": round(gap),
            "load1": a.get("Load"), "load2": b.get("Load"),
            "mon1": a.get("Monitored"), "mon2": b.get("Monitored"),
            "advice": advice(a.get("Load"), b.get("Load"))}  # fmt: skip


def _variant(**kw: Any):  # noqa: ANN202
    def rule(service: dict[str, Any], now: datetime, prev: Prev = None) -> dict[str, Any] | None:
        return v1(service, now, prev, **kw)

    return rule


# Candidates tried against run 1's recordings (see fieldtest/README.md).
RULES = {
    "v1": v1,
    "gap90": _variant(gap_s=90),
    "persist": _variant(persist=True),
    "gap90+persist": _variant(gap_s=90, persist=True),
    "gap90+atstop": _variant(gap_s=90, min_lead_s=-60),
    "gap60": _variant(gap_s=60),
}
# v2: warn only when the feed predicts the pair within 90 s, and keep warning while the
# first bus is at the stop (its ETA down to a minute past due). Over all 6.9 h of Saturday's
# first run, most wrong warnings were pairs predicted 95 to 119 s apart that came more than
# 2 minutes apart, and many missed bunches had a first bus still listed just after its ETA.
RULES["v2"] = RULES["gap90+atstop"]
CURRENT = "v2"


def detect(service: dict[str, Any], now: datetime, prev: Prev = None,
           rule: str = CURRENT) -> dict[str, Any] | None:  # fmt: skip
    return RULES[rule](service, now, prev)
