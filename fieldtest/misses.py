"""For each real bunch, what did the feed predict in the polls before the lead bus arrived?"""
import json, sys, collections
import evaluate as ev
run, rule = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "v1"
polls, _, _ = ev.load_raw(run)
arr = {k: [x for x in ev.arrivals(v) if x[3] == "arrived"] for k, v in polls.items()}
rows = []
for (stop, svc), xs in arr.items():
    seq = polls[(stop, svc)]
    for p, q in zip(xs, xs[1:]):
        gap = (q[0] - p[0]).total_seconds()
        if gap > 120: continue
        preds = []  # (lead secs before arrival, predicted gap, n listed, mon2)
        for t, e, s in seq:
            if t >= p[0] or not s: continue
            nxt = next((x[0] for x in xs if x[0] > t), None)
            if nxt != p[0]: continue
            lead = (p[0] - t).total_seconds()
            pg = (e[1] - e[0]).total_seconds() if len(e) > 1 else None
            preds.append((round(lead), None if pg is None else round(pg)))
        rows.append((stop, svc, round(gap), preds[-6:]))
warn = {}
for r in rows:
    early = [pg for lead, pg in r[3] if lead >= 30 and pg is not None]
    r_min = min(early) if early else None
    kind = ("no 2nd bus listed" if not early else "flaggable (<=120)" if r_min <= 120 else
            "predicted 121-180" if r_min <= 180 else "predicted >180")
    warn.setdefault(kind, []).append(r)
for k, v in warn.items():
    print(k, len(v))
for r in warn.get("predicted >180", [])[:4] + warn.get("predicted 121-180", [])[:4] + warn.get("no 2nd bus listed", [])[:3]:
    print(r)
