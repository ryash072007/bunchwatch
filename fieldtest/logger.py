"""Field test logger: poll Bus Arrival for busy stops, log every raw reply and every bunch the detector flags.

Usage: python logger.py RUN_NAME --until 2026-12-12T23:00+08:00 [--every 30] [--detector v1] [--stops 08041,...]
"""

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import detect
from lta import get

STOPS = "08041,08031,08057,04121,02049,08069,04179,08111,08121,08138"

ap = argparse.ArgumentParser()
ap.add_argument("run")
ap.add_argument("--until", required=True)
ap.add_argument("--start", help="wait until this time before the first poll")
ap.add_argument("--every", type=float, default=30)
ap.add_argument("--detector", default="v1")
ap.add_argument("--stops", default=STOPS)
a = ap.parse_args()
until = datetime.fromisoformat(a.until)
detector = detect.RULES[a.detector]
prev: dict[tuple[str, str], tuple[dict, datetime]] = {}
if a.start:
    wait = (datetime.fromisoformat(a.start) - datetime.now(timezone.utc)).total_seconds()
    if wait > 0:
        time.sleep(wait)
out = Path(__file__).parent / "data" / a.run
out.mkdir(parents=True, exist_ok=True)
raw, flags = open(out / "raw.jsonl", "a", encoding="utf-8"), open(out / "flags.jsonl", "a", encoding="utf-8")
(out / "meta.json").write_text(json.dumps({"stops": a.stops.split(","), "every": a.every,
                                           "detector": a.detector, "started": datetime.now(timezone.utc).isoformat(),
                                           "until": a.until, "gap_s": detect.GAP_S, "horizon_s": detect.HORIZON_S}))
while datetime.now(timezone.utc) < until:
    t0 = time.monotonic()
    for stop in a.stops.split(","):
        now = datetime.now(timezone.utc)
        try:
            d = get(f"v3/BusArrival?BusStopCode={stop}")
        except Exception as e:  # noqa: BLE001 - log and keep polling
            raw.write(json.dumps({"t": now.isoformat(), "stop": stop, "error": f"{type(e).__name__}: {e}"[:200]}) + "\n")
            continue
        raw.write(json.dumps({"t": now.isoformat(), "stop": stop, "services": d.get("Services", [])}) + "\n")
        for svc in d.get("Services", []):
            key = (stop, svc["ServiceNo"])
            f = detector(svc, now, prev.get(key))
            prev[key] = (svc, now)
            if f:
                flags.write(json.dumps({"t": now.isoformat(), "stop": stop, "svc": svc["ServiceNo"], **f}) + "\n")
    raw.flush(); flags.flush()
    time.sleep(max(0, a.every - (time.monotonic() - t0)))
