# Storyboard: bunchwatch

Title: BUNCHWATCH
Tagline: Let the full one go.
End: Let the full one go.
Event: devpost

About 90 seconds, 7 shots. The storyboard is the spec: anything that isn't in a shot
doesn't get built. `demo/demo.spec.ts` has one test per shot with the same title.
Voiceover markup: `[emotion]`, `*stress*`, `[pause]`.

The recorded demo plays back a real stretch of LTA's live feed captured during the
field test (labelled "Replay" on screen), so it never depends on live buses. The
Live switch runs the same screen on the live feed.

Shots 5 and 6 come from the field test in `fieldtest/`. Every number in them is
measured; until the runs are checked they stay `TODO`.

## Shot 1: Hook
- Does: opens the landing page
- Shows: the name, the line "Two buses, one stop, forty seconds apart" and a photo-style illustration of two buses nose to tail
- Says: [calm] At a busy stop in Singapore, two of the same bus often turn up together, the first one packed and the one right behind it half empty.

## Shot 2: Stop board
- Does: picks YMCA on Orchard Road from the stop search
- Shows: every service at that stop, each with its next three buses, minutes away and a crowd level (seats, standing, packed) and whether it is a single or double decker, a "Let this one go" line on any card where a later bus has more room, a "Replay" badge with the time it was recorded, and chips for two more recorded moments at other stops
- Says: So I built Bunchwatch. Pick your stop and it shows the next three buses on every service, and how full each one is, from the Land Transport Authority's live arrival feed.

## Shot 3: Bunch warning
- Does: nothing; the board updates as the replay runs
- Shows: one service card turns amber: "Two buses, 40 s apart. Wait for the second: it has seats."
- Says: When two buses on the same service are about to arrive together, it warns you, and tells you whether to squeeze onto the first one or wait a few seconds for the emptier one.

## Shot 4: Two on the map
- Does: taps the amber card
- Shows: a small map with both buses closing on the stop, the gap between them counting down, and a line showing how that gap closed since the first warning
- Says: Tap it and you can watch the pair close in on your stop, so you can see the warning is real.

## Shot 5: First test
- Does: opens the Field test page
- Shows: the first run: stops, hours, warnings flagged, how many really arrived together, the main reason the rest were wrong, a link that replays one wrong warning on the board, and where the buses bunched (by service and by stop)
- Says: TODO: what the first run found, in one or two sentences, with one measured number each.

## Shot 6: What changed
- Does: switches the Field test page to the second run
- Shows: before and after side by side, and the one rule that changed
- Says: TODO: what I changed and what the second run measured.

## Shot 7: Close
- Does: flips the Replay switch to Live and returns to the stop board
- Shows: the live board for YMCA, then the name and the tagline
- Says: [warm] Bunchwatch. Let the full one go.
