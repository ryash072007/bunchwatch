"""When and where buses bunched, from the recorded LTA replies (fieldtest/data/*/eval.json).

python tools/make_patterns.py run1-v1 run2-v2
Writes api/app/data/patterns.json: real bunches (two arrivals of one service at one stop
within 2 minutes) by stop and Singapore hour, per hour of recording, plus the services.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "api" / "app" / "data" / "patterns.json"
SGT = timedelta(hours=8)


def main() -> None:
    names = {s["code"]: s["name"] for s in json.loads((ROOT / "api/app/data/stops.json").read_text("utf-8"))}
    cells: Counter[tuple[str, int]] = Counter()
    svcs: Counter[str] = Counter()
    covered: Counter[int] = Counter()  # minutes recorded in each hour of the day
    total, hours = 0, 0.0
    for run in sys.argv[1:]:
        e = json.loads((ROOT / "fieldtest/data" / run / "eval.json").read_text("utf-8"))
        s = e["summary"]
        start, end = datetime.fromisoformat(s["start"]) + SGT, datetime.fromisoformat(s["end"]) + SGT
        hours += s["hours"]
        t = start
        while t < end:
            covered[t.hour] += 1
            t += timedelta(minutes=1)
        real = [p for p in e["warned_pairs"] if p["gap"] <= 120] + e["missed_pairs"]
        for p in real:
            h = (datetime.fromisoformat(p["lead"]) + SGT).hour
            cells[(p["stop"], h)] += 1
            svcs[p["svc"]] += 1
            total += 1
    hrs = sorted(h for h in covered if covered[h] >= 20)
    stops = sorted({c for c, _ in cells}, key=lambda c: -sum(v for (k, _), v in cells.items() if k == c))
    out = {
        "hours_recorded": round(hours, 1),
        "total": total,
        "hours": hrs,
        "coverage_min": {str(h): covered[h] for h in hrs},
        "stops": [{"code": c, "name": names.get(c, c), "total": sum(cells[(c, h)] for h in hrs),
                   "per_hour": [round(cells[(c, h)] * 60 / covered[h], 2) for h in hrs]} for c in stops],
        "services": [{"svc": k, "count": v} for k, v in svcs.most_common(10)],
    }
    OUT.write_text(json.dumps(out, indent=1), "utf-8")
    print(total, "bunches,", hours, "h,", "hours", hrs, "->", OUT)


if __name__ == "__main__":
    main()
