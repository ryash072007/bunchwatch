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
| run2-v2 | Sun 13 Dec, 10:00 to 19:00 | v2: warn if they are due within 90 s | live, fresh data |

v2 was chosen from run 1's first hour by replaying candidate rules over the recorded
replies (`evaluate.py run1-v1 --rule NAME`): most wrong warnings were pairs predicted 95 to
119 s apart that arrived more than 2 minutes apart. Run 2 tests v2 on data it was not
tuned on.
