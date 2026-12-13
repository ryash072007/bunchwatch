# Field test

Bunchwatch's bunch warning is checked against what the buses actually did, using LTA's
live Bus Arrival feed. Nothing here is simulated: every number comes from `data/<run>/raw.jsonl`
(the raw replies, not committed because of size) and `evaluate.py`.

## Method

- `logger.py` polls 10 busy stops on Orchard Rd, Penang Rd, Bras Basah Rd and Stamford Rd
  every 30 s, saves every reply and every warning the rule raises at that moment.
- A bus has **arrived** when it drops off the front of its service's list at that stop.
  Its arrival time is the midpoint between the last poll that listed it and the first that
  didn't, so arrival times are good to about 15 s and gaps come in 30 s steps.
  Check: in run 1's first hour, 96.5% of buses were last seen within 500 m of the stop
  (median 40 m), so the drop-off really is the bus reaching the stop.
- A **real bunch** is two consecutive arrivals of one service at one stop within 120 s.
- A pair is **warned** if the rule named it (the lead bus is the next bus of that service
  to arrive after the warning) at least 30 s before the lead bus arrived.
- Precision: warned pairs that were real bunches. Recall: real bunches that were warned.

## Runs

| Run | When (SGT) | Rule | Notes |
|---|---|---|---|
| run1-v1 | Sat 12 Dec, 16:36 to 23:30 | v1: warn if the next two buses are due within 120 s | live |
| run2-v2 | Sun 13 Dec, 10:00 to 19:00 | v2: warn if they are due within 90 s, and keep warning while the first bus is at the stop (ETA down to -60 s) | live, fresh data |

v2 was chosen by replaying candidate rules over all of run 1's recorded replies
(`evaluate.py run1-v1 --rule NAME`, 6.9 h, 316 real bunches):

| Rule | Warnings | Right | Precision | Recall |
|---|---|---|---|---|
| v1 (live) | 338 | 204 | 0.604 | 0.646 |
| gap90 | 282 | 188 | 0.667 | 0.595 |
| persist | 289 | 184 | 0.637 | 0.582 |
| gap90+persist | 267 | 180 | 0.674 | 0.570 |
| gap90+atstop | 308 | 206 | 0.669 | 0.652 |
| gap60 | 252 | 179 | 0.710 | 0.566 |

After the first hour gap90 looked best (same catches, fewer wrong warnings), but over the
full run it caught 16 fewer bunches. gap90+atstop fixes the two main faults at once: most
wrong warnings were pairs predicted 95 to 119 s apart that came more than 2 minutes apart,
and many missed bunches had a first bus still listed just after its ETA. Run 2 tests it on
data it was not tuned on.

## Run 2 result

Run 2 ran v2 live for 9.0 h on Sunday (10,800 polls, 0 errors, 175 real bunches).

| Rule on Sunday's replies | Warnings | Right | Wrong | Precision | Recall |
|---|---|---|---|---|---|
| v1 (replayed, `--rule v1`) | 264 | 123 | 141 | 0.466 | 0.703 |
| v2 (live) | 210 | 122 | 88 | 0.581 | 0.697 |

Sunday daytime was harder to call than Saturday evening: v1 scored 0.604 live on Saturday but
0.466 on Sunday's replies. On the same Sunday buses v2 cut wrong warnings from 141 to 88 and
kept recall (122 vs 123 caught). Wrong warnings left: 64 came 2 to 3 min apart, 12 came 3 to
5 min, 12 more than 5 min. Data: `data/run2-v2/eval.json`, `eval-v1-replay.json`.
