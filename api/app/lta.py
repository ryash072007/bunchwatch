"""LTA DataMall Bus Arrival, with a short cache so the shared API isn't hammered."""

from __future__ import annotations

import json
import os
import time
import urllib.request
from typing import Any

BASE = "https://datamall2.mytransport.sg/ltaodataservice"
CACHE_S = 20.0
_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def account_key() -> str | None:
    key = os.environ.get("LTA_ACCOUNT_KEY")
    if key:
        return key
    try:
        import keyring  # local dev only; the server uses the env var

        return keyring.get_password("hackpilot", "lta")
    except Exception:  # noqa: BLE001
        return None


def has_key() -> bool:
    return bool(account_key())


def bus_arrival(stop: str) -> dict[str, Any]:
    """The raw v3 BusArrival reply for one stop, cached for CACHE_S seconds."""
    hit = _cache.get(stop)
    if hit and time.monotonic() - hit[0] < CACHE_S:
        return hit[1]
    key = account_key()
    if not key:
        raise RuntimeError("no LTA key")
    req = urllib.request.Request(
        f"{BASE}/v3/BusArrival?BusStopCode={stop}",
        headers={"AccountKey": key, "accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=10) as r:
        data = json.load(r)
    _cache[stop] = (time.monotonic(), data)
    return data
