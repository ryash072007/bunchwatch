"""Bunch detectors. v1 is the first naive rule the app shipped with."""

from datetime import datetime

GAP_S = 120  # two buses of one service due within 2 minutes of each other
HORIZON_S = 600  # only warn about buses due in the next 10 minutes


def _eta(bus: dict, now: datetime) -> float | None:
    s = bus.get("EstimatedArrival")
    if not s:
        return None
    return (datetime.fromisoformat(s) - now).total_seconds()


def v1(service: dict, now: datetime) -> dict | None:
    """Flag when NextBus and NextBus2 are due within GAP_S of each other."""
    a, b = service.get("NextBus") or {}, service.get("NextBus2") or {}
    ea, eb = _eta(a, now), _eta(b, now)
    if ea is None or eb is None or not (0 <= ea <= HORIZON_S):
        return None
    gap = eb - ea
    if gap > GAP_S:
        return None
    return {"eta1": round(ea), "eta2": round(eb), "gap": round(gap),
            "load1": a.get("Load"), "load2": b.get("Load"),
            "mon1": a.get("Monitored"), "mon2": b.get("Monitored")}
