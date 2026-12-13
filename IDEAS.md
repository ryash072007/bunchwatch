# Ideas

The idea loop (playbook/HACKATHON.md): one idea at a time, on its own branch, about
2 hours each, merged only with the demo spec and the judge tour green. Runs until
feature freeze, Mon 14 Dec night (SGT).

Scores are 1 to 5. Impact: against the judging criteria (execution, originality, value
to users, demo and iteration). Effort: 5 = smallest. Risk: 5 = safest for the demo.
Only judge-visible ideas get built: in the tour, the video or the write-up.

The app only talks to its user (WRITING.md rule 8): no idea may put build or test talk on
a screen. `python -m hackpilot ui-copy` is part of the gate.

Hands off: `fieldtest/` logging, `api/app/bunch.py` (the rule run 2 uses) and every
measured number.

Status: `todo`, `building`, `landed`, `dropped` (with why), `not judge-visible`.

| # | Idea | From | Impact | Effort | Risk | Total | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Gap history on the pair map: how the gap between the two buses shrank over the last few minutes | Opus | 4 | 4 | 4 | 12 | landed (preview fe43oo8b8, demo 10/10) |
| 2 | Where buses bunch: services and stops that bunched most in run 1, from the recorded arrivals | Opus | 4 | 3 | 4 | 11 | removed from the app (rule 8); the 190 fact moves to the write-up |
| 3 | Open a field-test warning on the board: a wrong or missed warning replays on the stop board | Opus | 5 | 2 | 3 | 10 | removed from the app (rule 8) |
| 4 | Let this one go: a line on a card when a later bus on that service has more room ("Best bet" / "Boarding verdict") | Subq Savant (free), DeepSeek | 4 | 5 | 4 | 13 | landed (preview 2vabrtcxr, demo 10/10) |
| 5 | Replay chips: two or three labelled real recordings (rush hour, evening) to pick from | Subq Savant (free) | 4 | 3 | 4 | 11 | landed (preview 1bd29pkfx, demo 10/10): YMCA 65, SMU 16, Bencoolen 502 |
| 6 | Gap strip: a now-to-10-minutes axis on the amber card with both buses and the gap shaded | Subq Savant (free) | 2 | 4 | 4 | 10 | todo (gap history covers most of it) |
| 7 | When this stop bunches: warnings by hour for the chosen stop, from run 1 | Subq Savant (free) | 3 | 3 | 4 | 10 | merged into 2 |
| 8 | One plain accuracy line in the About sheet ("about two in three warnings were right..."), from run 2 | Subq Savant (free), DeepSeek | 3 | 5 | 5 | 13 | landed 13 Dec: "6 in 10 warnings were right and 7 in 10 bunches got a warning in time" (run 2) |
| 9 | Near me: nearby stops by location | Subq Savant (free) | 1 | 3 | 3 | 7 | not judge-visible (judges are not in Singapore) |
| 10 | Freshness pill: "Live, updated 12 s ago" and a tracked or estimated legend | Subq Savant (free) | 2 | 4 | 5 | 11 | todo (the replay badge already shows the recorded time) |
| 11 | Replay scrubber with bunch marks: drag through a longer recording, ticks where warnings fired | DeepSeek | 3 | 2 | 3 | 8 | todo |
| 12 | Bunch leaderboard per stop: services that bunched most in run 1 | DeepSeek | 3 | 3 | 4 | 10 | merged into 2 |
| 13 | Crowd bars behind each ETA | DeepSeek | 1 | 5 | 4 | 10 | not worth it (crowd chips already there) |
| 14 | Nearby stop escape: "All full? A stop 350 m away has seats" | DeepSeek | 2 | 2 | 3 | 7 | todo |
| 15 | Pinned proof moments: links that open a stop at a set replay time | DeepSeek | 3 | 3 | 4 | 10 | merged into 3 and 5 |
| 16 | Named replay moments picker | Big Pickle | - | - | - | - | landed as 5 |
| 17 | Why-wait comparison inside the amber card: both buses side by side | Big Pickle | 2 | 4 | 4 | 10 | todo (the pair map shows it) |
| 18 | "Board this" tag on the recommended bus | Big Pickle | - | - | - | - | landed as 4 |
| 19 | Quick picks for the ten field-test stops | Big Pickle | 2 | 5 | 4 | 11 | todo |
| 20 | "12 services, 1 bunching now" line above the board | Big Pickle | 2 | 5 | 5 | 12 | todo (small; a judge sees it but it adds little) |
| 21 | Freshness indicator: "updated 12 s ago" | Big Pickle | 2 | 4 | 5 | 11 | merged into 10 |
| 22 | Bunches spotted this session counter | Big Pickle | 1 | 4 | 3 | 8 | not worth it |
| 23 | Bus type next to the crowd level: single deck, double deck or bendy | Raj (instead of seat counts, which LTA does not publish) | 3 | 5 | 5 | 13 | landed (preview pu9upmtev, suite 11/11) |
| 24 | Walk time: "I'm 5 min away" dims buses you can't catch and moves the advice to the ones you can | Gemini | 4 | 4 | 4 | 12 | landed (tour step 4, suite 10/10) |
| 25 | Corridor: pick every service you can take and compare them as one list | Gemini | 4 | 2 | 3 | 9 | todo |
| 26 | Ghost bus guard: no "let this one go" when the later bus isn't tracked live | Gemini | 3 | 5 | 4 | 12 | landed (suite 10/10) |
| 27 | Bay pile-up strip: every bus due in 4 min on one animated track | Gemini | 3 | 3 | 3 | 9 | todo |
| 28 | Watch this plan: a pinned bar that flips the advice if the second bus fills up | Gemini | 3 | 3 | 2 | 8 | todo |

## Scope widened (Raj, 13 Dec night): landed 14 Dec 00:30 SGT, in production

| # | Idea | Where | Status |
|---|---|---|---|
| 29 | Loading state: skeleton cards, a moving bar and a line that says what's happening; the landing wakes the API; a keep-warm ping every 14 min | board, radar, city | landed |
| 30 | Route radar: every bus on a service's whole route, as a line and on a OneMap map, gaps between buses, bunched pairs in amber, usual and longest gap | /radar | landed (replay: Sun 13 Dec 23:21; swap for Mon 14 Dec morning peak) |
| 31 | City view: bunched right now at ten busy stops, with a timeline of Sunday 6:11 to 6:41 pm from run 2's recorded replies | /city | landed |
| 32 | Watch my bus: bell on a service card, toast plus system notification for "leave now" and "two coming together" | board | landed |
| 33 | Stops near me, with busy stops to try outside Singapore | board | landed |

