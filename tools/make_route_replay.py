"""Turn a recorded route log (tools/record_route.py) into replay files for the radar.

python tools/make_route_replay.py fieldtest/data/routes/sun13.jsonl --id sun13
Writes api/app/data/route-replays/<id>-<svc>-<dir>.json: the route's stops once, then a
snapshot (buses with positions and gaps) per recorded poll.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
from app import route  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "api" / "app" / "data" / "route-replays"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("log")
    ap.add_argument("--id", required=True)
    a = ap.parse_args()
    polls = [json.loads(x) for x in Path(a.log).read_text("utf-8").splitlines() if x.strip()]
    svcs = sorted({s["ServiceNo"] for p in polls for r in p["replies"].values() for s in r["Services"]})
    OUT.mkdir(parents=True, exist_ok=True)
    for svc in svcs:
        for d in route.directions(svc):
            codes = set(route.sample(svc, d))
            frames, stops = [], None
            for p in polls:
                now = datetime.fromisoformat(p["t"])
                snap = route.snapshot(svc, d, {c: r for c, r in p["replies"].items() if c in codes}, now)
                stops = snap["stops"]
                frames.append({"t": p["t"], "buses": snap["buses"], "bunched": snap["bunched"],
                               "median_gap_s": snap["median_gap_s"]})  # fmt: skip
            peak = max(fr["bunched"] for fr in frames)
            # Open on the first moment with the most bunched pairs on the route.
            start = next(i for i, fr in enumerate(frames) if fr["bunched"] == peak)
            out = {"id": f"{a.id}-{svc}-{d}", "svc": svc, "direction": d, "start": start,
                   "stops": stops, "frames": frames}
            f = OUT / f"{out['id']}.json"
            f.write_text(json.dumps(out, separators=(",", ":")), "utf-8")
            print(f.name, len(frames), "frames, max bunched", peak, f"{f.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
