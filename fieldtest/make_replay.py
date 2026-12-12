"""Cut a window of recorded Bus Arrival replies for one stop into api/app/data/replay.json.

Usage: python make_replay.py RUN STOP [--start ISO] [--minutes 4]
"""

import argparse
import json
from datetime import datetime, timedelta
from pathlib import Path

here = Path(__file__).parent
ap = argparse.ArgumentParser()
ap.add_argument("run")
ap.add_argument("stop")
ap.add_argument("--start")
ap.add_argument("--minutes", type=float, default=4)
a = ap.parse_args()
frames = []
with open(here / "data" / a.run / "raw.jsonl", encoding="utf-8") as f:
    for line in f:
        r = json.loads(line)
        if r["stop"] == a.stop and "services" in r:
            frames.append({"t": r["t"], "services": r["services"]})
if a.start:
    t0 = datetime.fromisoformat(a.start)
    frames = [x for x in frames if t0 <= datetime.fromisoformat(x["t"]) <= t0 + timedelta(minutes=a.minutes)]
else:
    frames = frames[-int(a.minutes * 2):]
out = here.parent / "api" / "app" / "data" / "replay.json"
out.write_text(json.dumps({"stop": a.stop, "run": a.run, "frames": frames}, separators=(",", ":")), "utf-8")
print(len(frames), "frames", frames[0]["t"] if frames else "", "->", frames[-1]["t"] if frames else "")
