"""Sanity checks for evaluate.py's ground truth, and the features of each warning episode."""
import json, sys, statistics, collections
from pathlib import Path
from datetime import datetime
import evaluate as ev

run = sys.argv[1]
stops = {s["code"]: (s["lat"], s["lon"]) for s in json.loads((Path(__file__).parents[1] / "api/app/data/stops.json").read_text())}
polls, _, _ = ev.load_raw(run)
# 1) Where was each bus when it was last listed before we called it arrived?
d_arr, d_van = [], []
for (stop, svc), seq in polls.items():
    for (t0, e0, s0), (t1, e1, s1) in zip(seq, seq[1:]):
        if not e0 or not s0: continue
        head = s0.get("NextBus") or {}
        lat, lon = float(head.get("Latitude") or 0), float(head.get("Longitude") or 0)
        if not lat: continue
        lead = (e0[0] - t0).total_seconds()
        gone = (not e1) or abs((e1[0] - e0[0]).total_seconds()) > 60
        if gone:
            (d_arr if lead <= 180 else d_van).append(ev.dist_m((lat, lon), stops[stop]))
q = lambda xs: [round(statistics.quantiles(xs, n=10)[i]) for i in (0, 4, 8)] if len(xs) > 10 else xs
print("arrived: last-seen distance to stop p10/p50/p90 m:", q(d_arr), "n", len(d_arr), "share<=500m", round(sum(d<=500 for d in d_arr)/len(d_arr),3))
# 2) Episodes
res = json.loads((Path(__file__).parent / "data" / run / sys.argv[2]).read_text())["episodes"]
flags = [json.loads(x) for x in open(Path(__file__).parent / "data" / run / "flags.jsonl")]
byfirst = {}
for f in flags:
    byfirst.setdefault((f["stop"], f["svc"], f["t"][:19]), f)
rows = []
for e in res:
    f = byfirst.get((e["stop"], e["svc"], e["first"][:19]))
    rows.append((e["verdict"], e["pred_gap"], e["mon"], e["flags"], f and f["eta1"], e["actual_gap"]))
for v in ("real", "false"):
    rs = [r for r in rows if r[0] == v]
    print(v, len(rs), "| pred_gap median", statistics.median([r[1] for r in rs]) if rs else None,
          "| any unmonitored", sum(1 for r in rs if 0 in r[2]), "| single-poll", sum(1 for r in rs if r[3] == 1),
          "| eta1 median", statistics.median([r[4] for r in rs if r[4] is not None]) if rs else None)
print("false, sorted by actual gap:", sorted(round(r[5]) for r in rows if r[0]=="false" and r[5] is not None))
print("pred gaps (false):", sorted(r[1] for r in rows if r[0]=="false"))
print("pred gaps (real):", sorted(r[1] for r in rows if r[0]=="real"))
