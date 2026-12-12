"""Cut a window of recorded Bus Arrival replies for one stop into api/app/data/replay.json.

Usage: python make_replay.py RUN STOP [--start ISO] [--minutes 4] [--lead 0]
  --lead keeps that many minutes before --start as lead-in for the gap history;
  playback still loops from --start.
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
ap.add_argument("--lead", type=float, default=0)
a = ap.parse_args()
frames = []
with open(here / "data" / a.run / "raw.jsonl", encoding="utf-8") as f:
    for line in f:
        r = json.loads(line)
        if r["stop"] == a.stop and "services" in r:
            frames.append({"t": r["t"], "services": r["services"]})
if a.start:
    t0 = datetime.fromisoformat(a.start)
    lo = t0 - timedelta(minutes=a.lead)
    frames = [x for x in frames if lo <= datetime.fromisoformat(x["t"]) <= t0 + timedelta(minutes=a.minutes)]
    play_from = next((x["t"] for x in frames if datetime.fromisoformat(x["t"]) >= t0), None)
else:
    frames = frames[-int(a.minutes * 2):]
    play_from = None
out = here.parent / "api" / "app" / "data" / "replay.json"
out.write_text(json.dumps({"stop": a.stop, "run": a.run, "play_from": play_from, "frames": frames}, separators=(",", ":")), "utf-8")
print(len(frames), "frames", frames[0]["t"] if frames else "", "->", frames[-1]["t"] if frames else "")
