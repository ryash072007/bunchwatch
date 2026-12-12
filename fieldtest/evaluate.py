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
LEAD_S = 30  # a warning only counts if it came at least one poll before the first bus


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
            prev = None
            for t, _e, s in seq:
                if s and (f := detect.RULES[a.rule](s, t, prev)):
                    flags.append({"t": t.isoformat(), "stop": stop, "svc": svc, **f})
                prev = (s, t) if s else None
        flags.sort(key=lambda f: f["t"])
        rule = a.rule
    else:
        flags = [json.loads(x) for x in open(here / "data" / a.run / "flags.jsonl", encoding="utf-8")]
        rule = meta["detector"]

    arr = {k: arrivals(v) for k, v in polls.items()}
    # Score by bus pair. The lead bus of a flag raised at time t is the first bus of that
    # service to arrive after t (the head of the list is always the next bus to come).
    # A pair is warned if any flag named it at least LEAD_S before its first bus arrived.
    # Keyed by the lead's index, not its time: two buses that both pass between the same
    # pair of polls share an arrival time, and they are exactly the tightest bunches.
    pairs = {}  # (stop, svc, index of lead arrival) -> {"t", "gap", "warned"}
    for (stop, svc), xs in arr.items():
        ok = [x for x in xs if x[3] == "arrived"]
        for i, (p, q) in enumerate(zip(ok, ok[1:], strict=False)):
            pairs[(stop, svc, i)] = {"t": p[0], "gap": (q[0] - p[0]).total_seconds(), "warned": False}
    flags_by = collections.defaultdict(list)
    for f in flags:
        flags_by[(f["stop"], f["svc"])].append(ts(f["t"]))
    unverified = 0
    for (stop, svc), times_ in flags_by.items():
        ok = [x[0] for x in arr.get((stop, svc), []) if x[3] == "arrived"]
        named = set()
        for t in times_:
            i = next((k for k, x in enumerate(ok) if x > t), None)
            if i is None or (stop, svc, i) not in pairs:
                unverified += 1
                continue
            if (ok[i] - t).total_seconds() >= LEAD_S:
                named.add(i)
        for lead in named:
            pairs[(stop, svc, lead)]["warned"] = True
    warned = [v for v in pairs.values() if v["warned"]]
    realp = [v for v in pairs.values() if v["gap"] <= a.gap]
    hit = [v for v in warned if v["gap"] <= a.gap]
    near = [v for v in warned if a.gap < v["gap"] <= a.gap + 60]
    missed = len(realp) - len(hit)
    results = [{"stop": k[0], "svc": k[1], "lead": v["t"].isoformat(), "gap": v["gap"]}
               for k, v in pairs.items() if v["warned"]]
    times = [t for v in poll_times.values() for t in v]
    hours = (max(times) - min(times)).total_seconds() / 3600 if times else 0
    summary = {"run": a.run, "rule": rule, "replayed": bool(a.rule), "stops": len(poll_times),
               "polls": sum(len(v) for v in poll_times.values()), "errors": errors,
               "start": min(times).isoformat() if times else None,
               "end": max(times).isoformat() if times else None, "hours": round(hours, 2),
               "arrivals": sum(1 for xs in arr.values() for x in xs if x[3] == "arrived"),
               "vanished": sum(1 for xs in arr.values() for x in xs if x[3] == "vanished"),
               "pairs": len(pairs), "real_bunches": len(realp), "warned_pairs": len(warned),
               "warned_real": len(hit), "warned_false": len(warned) - len(hit),
               "false_within_60s_of_threshold": len(near), "unverified_flags": unverified,
               "precision": round(len(hit) / len(warned), 3) if warned else None,
               "caught": len(hit), "missed": missed,
               "recall": round(len(hit) / len(realp), 3) if realp else None}  # fmt: skip
    print(json.dumps(summary, indent=2))
    if a.json:
        miss = [{"stop": k[0], "svc": k[1], "lead": v["t"].isoformat(), "gap": v["gap"]}
                for k, v in pairs.items() if v["gap"] <= a.gap and not v["warned"]]
        Path(a.json).write_text(json.dumps({"summary": summary, "warned_pairs": results,
                                            "missed_pairs": miss}, indent=1), "utf-8")


if __name__ == "__main__":
    main()
