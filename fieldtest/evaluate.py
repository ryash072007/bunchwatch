"""Check a run's warnings against what actually arrived.

Ground truth comes from the same raw replies: a bus has arrived when it drops off the
front of the list for its service at that stop. Its arrival time is the midpoint between
the last poll that still listed it and the first poll that didn't (polls are 30 s apart,
so arrival times are good to about 15 s). Two consecutive arrivals of one service within
GAP_S are a real bunch.

A warning episode is a run of flags for one service at one stop about the same lead bus.
It is right if that bus and the one after it really arrived within GAP_S of each other.

Usage: python evaluate.py RUN [--rule v1] [--gap 120] [--json out.json]
  --rule replays another rule over the same raw replies (labelled as a replay, not a live run).
"""

from __future__ import annotations

import argparse
import collections
import json
import math
from datetime import datetime, timedelta
from pathlib import Path

import detect

here = Path(__file__).parent


def ts(s: str) -> datetime:
    return datetime.fromisoformat(s)


def dist_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat = math.radians((a[0] + b[0]) / 2)
    dy = (a[0] - b[0]) * 111_320
    dx = (a[1] - b[1]) * 111_320 * math.cos(lat)
    return math.hypot(dx, dy)


def load_raw(run: str):
    polls = collections.defaultdict(list)  # (stop, svc) -> [(t, [abs eta...], raw service)]
    poll_times = collections.defaultdict(list)  # stop -> [t]
    errors = 0
    with open(here / "data" / run / "raw.jsonl", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            if "error" in r:
                errors += 1
                continue
            t = ts(r["t"])
            poll_times[r["stop"]].append(t)
            seen = set()
            for s in r["services"]:
                seen.add(s["ServiceNo"])
                etas = [ts(s[k]["EstimatedArrival"]) for k in ("NextBus", "NextBus2", "NextBus3")
                        if (s.get(k) or {}).get("EstimatedArrival")]
                polls[(r["stop"], s["ServiceNo"])].append((t, etas, s))
            for key in [k for k in polls if k[0] == r["stop"] and k[1] not in seen]:
                polls[key].append((t, [], None))
    return polls, poll_times, errors


def arrivals(seq):
    """Reconstruct arrival times for one (stop, service) from its polls."""
    out = []  # (arrival time, last eta seen before it went, monitored, kind)
    for (t0, e0, s0), (t1, e1, _s1) in zip(seq, seq[1:], strict=False):
        if not e0:
            continue
        mid = t0 + (t1 - t0) / 2
        # How many of the buses listed at t0 are gone at t1? Match the new head to the old list.
        if not e1:
            gone = len([e for e in e0 if e <= t1 + timedelta(seconds=120)]) or 0
        else:
            head = e1[0]
            # index of the old entry closest to the new head
            j = min(range(len(e0)), key=lambda i: abs((e0[i] - head).total_seconds()))
            gone = j
        for i in range(gone):
            lead = (e0[i] - t0).total_seconds()
            mon = bool(((s0 or {}).get(["NextBus", "NextBus2", "NextBus3"][i]) or {}).get("Monitored"))
            kind = "arrived" if lead <= 180 else "vanished"
            out.append((mid, lead, mon, kind))
    return out


def episodes(flags):
    """Group flags into warning episodes: same stop and service, lead bus due within 3 min."""
    eps = []
    open_ = {}
    for f in flags:
        key = (f["stop"], f["svc"])
        t = ts(f["t"])
        due = t + timedelta(seconds=f["eta1"])
        ep = open_.get(key)
        if ep and abs((due - ep["due"]).total_seconds()) <= 180 and (t - ep["last"]).total_seconds() <= 120:
            ep["last"], ep["due"], ep["n"] = t, due, ep["n"] + 1
            ep["flags"].append(f)
        else:
            ep = {"stop": f["stop"], "svc": f["svc"], "first": t, "last": t, "due": due, "n": 1, "flags": [f]}
            eps.append(ep)
            open_[key] = ep
    return eps


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run")
    ap.add_argument("--rule")
    ap.add_argument("--gap", type=float, default=detect.GAP_S)
    ap.add_argument("--json")
    a = ap.parse_args()
    meta = json.loads((here / "data" / a.run / "meta.json").read_text())
    polls, poll_times, errors = load_raw(a.run)

    if a.rule:  # replay a rule over the recorded replies
        flags = []
        for (stop, svc), seq in polls.items():
            for t, _e, s in seq:
                if s and (f := detect.RULES[a.rule](s, t)):
                    flags.append({"t": t.isoformat(), "stop": stop, "svc": svc, **f})
        flags.sort(key=lambda f: f["t"])
        rule = a.rule
    else:
        flags = [json.loads(x) for x in open(here / "data" / a.run / "flags.jsonl", encoding="utf-8")]
        rule = meta["detector"]

    arr = {k: arrivals(v) for k, v in polls.items()}
    # Real bunches: consecutive real arrivals within gap.
    real = []
    for (stop, svc), xs in arr.items():
        ok = [x for x in xs if x[3] == "arrived"]
        for p, q in zip(ok, ok[1:], strict=False):
            g = (q[0] - p[0]).total_seconds()
            if g <= a.gap:
                real.append({"stop": stop, "svc": svc, "t": p[0], "gap": g})

    eps = episodes(flags)
    results = []
    for ep in eps:
        xs = [x for x in arr.get((ep["stop"], ep["svc"]), []) if x[3] == "arrived"]
        # the arrival closest to the time the lead bus was due (within 6 minutes)
        cand = [(abs((x[0] - ep["due"]).total_seconds()), i) for i, x in enumerate(xs)]
        cand = [c for c in cand if c[0] <= 360]
        f0 = ep["flags"][0]
        if not cand:
            verdict, gap = "unverified", None
        else:
            i = min(cand)[1]
            if i + 1 >= len(xs):
                verdict, gap = "unverified", None
            else:
                gap = (xs[i + 1][0] - xs[i][0]).total_seconds()
                verdict = "real" if gap <= a.gap else "false"
        results.append({"stop": ep["stop"], "svc": ep["svc"], "first": ep["first"].isoformat(),
                        "flags": ep["n"], "pred_gap": f0["gap"], "mon": [f0.get("mon1"), f0.get("mon2")],
                        "verdict": verdict, "actual_gap": gap})
    # Missed: real bunches with no episode flagged at least 60 s before the first bus arrived.
    missed = 0
    for rb in real:
        hit = any(ep["stop"] == rb["stop"] and ep["svc"] == rb["svc"]
                  and abs((ep["due"] - rb["t"]).total_seconds()) <= 360
                  and (rb["t"] - ep["first"]).total_seconds() >= 60 for ep in eps)
        missed += not hit

    times = [t for v in poll_times.values() for t in v]
    hours = (max(times) - min(times)).total_seconds() / 3600 if times else 0
    c = collections.Counter(r["verdict"] for r in results)
    judged = c["real"] + c["false"]
    summary = {"run": a.run, "rule": rule, "replayed": bool(a.rule), "stops": len(poll_times),
               "polls": sum(len(v) for v in poll_times.values()), "errors": errors,
               "start": min(times).isoformat() if times else None,
               "end": max(times).isoformat() if times else None, "hours": round(hours, 2),
               "arrivals": sum(1 for xs in arr.values() for x in xs if x[3] == "arrived"),
               "vanished": sum(1 for xs in arr.values() for x in xs if x[3] == "vanished"),
               "real_bunches": len(real), "warnings": len(results), "verdicts": dict(c),
               "precision": round(c["real"] / judged, 3) if judged else None,
               "caught": len(real) - missed, "missed": missed,
               "recall": round((len(real) - missed) / len(real), 3) if real else None}  # fmt: skip
    print(json.dumps(summary, indent=2))
    if a.json:
        Path(a.json).write_text(json.dumps({"summary": summary, "episodes": results,
                                            "real": [{**r, "t": r["t"].isoformat()} for r in real]},
                                           indent=1), "utf-8")


if __name__ == "__main__":
    main()
