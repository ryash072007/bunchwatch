"""Cut the busiest half hour of a field-test run into the city view's replay.

python tools/make_city_replay.py run2-v2 --minutes 30 [--after 09:00Z]
Writes api/app/data/city-replay.json: for each 30 s round, the bunches the board's rule
flagged at each watched stop.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
from app import bunch  # noqa: E402

OUT = ROOT / "api" / "app" / "data" / "city-replay.json"


def flags(services: list[dict], now: datetime) -> list[dict]:
    out = []
    for s in services:
        f = bunch.detect(s, now)
        if f:
            out.append({"svc": s["ServiceNo"], "gap": f["gap"], "advice": f["advice"], "eta1": f["eta1"],
                        "load1": f["load1"], "load2": f["load2"]})  # fmt: skip
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run")
    ap.add_argument("--minutes", type=float, default=30)
    ap.add_argument("--after", help="only windows starting after this ISO time")
    a = ap.parse_args()
    rounds: dict[str, dict[str, list]] = defaultdict(dict)
    stops: set[str] = set()
    with (ROOT / "fieldtest" / "data" / a.run / "raw.jsonl").open(encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            if "services" not in r:
                continue
            t = datetime.fromisoformat(r["t"])
            key = t.replace(second=(t.second // 30) * 30, microsecond=0).isoformat()
            stops.add(r["stop"])
            rounds[key][r["stop"]] = flags(r["services"], t)
    times = sorted(rounds)
    after = datetime.fromisoformat(a.after) if a.after else None
    n = int(a.minutes * 2)
    best, score = 0, -1
    for i in range(len(times) - n):
        if after and datetime.fromisoformat(times[i]) < after:
            continue
        s = sum(len(v) for t in times[i : i + n] for v in rounds[t].values())
        if s > score:
            best, score = i, s
    window = times[best : best + n]
    frames = [{"t": t, "stops": {c: v for c, v in rounds[t].items() if v}} for t in window]
    OUT.write_text(json.dumps({"run": a.run, "stops": sorted(stops), "frames": frames}, separators=(",", ":")), "utf-8")
    t0 = datetime.fromisoformat(window[0]) + timedelta(hours=8)
    print(f"{t0:%a %H:%M} SGT, {len(frames)} rounds, {score} stop-flags -> {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
