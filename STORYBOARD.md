# Storyboard: bunchwatch

Title: BUNCHWATCH
Tagline: Let the full one go.
End: Let the full one go.
Event: devpost
Voice: orbitguard-warm
Mood: light, warm, urban morning, gentle pulse
Music: media/music.flac

About two and a half minutes, 11 shots. The storyboard is the spec: anything that isn't in a shot
doesn't get built. `demo/demo.spec.ts` has one test per shot with the same title.
Voiceover markup: `[emotion]`, `*stress*`, `[pause]`.

The recorded demo plays back a real stretch of LTA's live feed captured during the
field test (labelled "Replay" on screen), so it never depends on live buses. The
Live switch runs the same screen on the live feed.

Shot 5 comes from the field test in `fieldtest/`. Every number in it is measured; until
the runs are checked it stays `TODO`. The app itself never talks about how it was built
or tested: that story lives in this shot, the README and the write-up.

## Shot 1: Hook
- Does: opens the landing page
- Shows: the name, the line "Two buses, one stop, forty seconds apart", two buses nose to tail, a line on what's bunching in town right now, three pictures of how bunching happens, and the three ways in: your stop, your route, the city
- Says: [calm] You're waiting at a bus stop in Singapore, and your bus is late. Then two of them turn up together. The first one's packed, and the one right behind it is half empty.

## Shot 2: Stop board
- Does: picks YMCA on Orchard Road from the stop search
- Shows: every service at that stop, each with its next three buses, minutes away and a crowd level (seats, standing, packed) and whether it is a single or double decker, a "Let this one go" line on any card where a later bus has more room, a walk-time picker that fades out buses you can't reach, a replay label ("Saturday 7:53 pm at YMCA, Switch to live"), and chips for two more busy moments at other stops
- Says: That's bus bunching, so I built Bunchwatch. Pick your stop, and you'll see the next three buses on every service, and how full each one is, live from the Land Transport Authority.

## Shot 3: Bunch warning
- Does: nothing; the board updates as the replay runs
- Shows: one service card turns amber: "Two buses, 40 s apart. Wait for the second: it has seats."
- Says: When two of the same bus are about to arrive together, you get a warning. So do you squeeze onto the first one? Or wait a few seconds for the emptier one behind it? It tells you which.

## Shot 4: Two on the map
- Does: taps the amber card
- Shows: a small map with both buses closing on the stop, the gap between them counting down, and a line showing how that gap closed since the warning came up
- Says: And if you tap the warning, you can watch the two buses close in on your stop, one right behind the other.

## Shot 5: Get me there
- Does: from the YMCA board, taps "Going somewhere from here?" and picks Orchard Stn
- Shows: "Take the 14 in 3 minutes. It has seats. About 7 minutes on board", every bus that runs there with its crowd level and when it gets you there, and a pair marked "two arriving together"
- Says: Or just tell it where you're going. It checks every bus between the two stops and picks yours, and it won't put you on the packed one when an emptier one is right behind.

## Shot 6: Watch my bus
- Does: closes the map and taps the bell on the 65
- Shows: the card says "Watching", and a toast comes up: "Two 65s, 40 s apart. Wait for the second, it has seats."
- Says: And when you tap the bell, it keeps an eye on that bus for you. It tells you when to leave home, and it lets you know the moment a bunch starts to form.

## Shot 7: Every bus on the route
- Does: opens the route radar on the 190, held on its busiest recorded moment, taps a bunched pair, then lets it play
- Shows: the whole route as a line and on a map of Singapore, every bus as a dot coloured by how full it is, amber stretches where buses run together, the map flying to the pair, and the stats: buses on the road, pairs bunched, the usual gap and the longest gap
- Says: But bunching starts long before your stop, so the radar shows every bus on a whole route. The amber pairs are running together. [pause] And that long gap behind them? That's everyone further down the road, waiting.

## Shot 8: Bunched right now
- Does: opens the city view
- Shows: ten busy stops from Orchard to Bras Basah on a map, the ones with a bunch coming pulsing amber, a timeline of Sunday evening's half hour, and the list of which buses are bunched where
- Says: This is the city centre on a Sunday evening, ten busy stops at once, with every bunch on its way.

## Shot 9: When and where
- Does: opens Patterns
- Shows: a heatmap of bunches an hour at ten stops from 10 am to 11 pm, the worst hour (8 pm) and stop (Somerset), and the services that bunch most, with the 190 far ahead
- Says: Over sixteen hours of the feed, buses bunched almost five hundred times at these ten stops. The worst time is eight in the evening, around Orchard Road, and four out of every ten were the one-ninety.

## Shot 10: What we changed
- Does: cuts to a slide that is only in the video, never in the app (`demo/slides/changed.html`, filled from `fieldtest/results.json`)
- Shows: the first run and the second run side by side: warnings that were right and bunches caught, and the one change between them
- Says: [serious] Here's the catch. [pause] My first rule was wrong too often. Most of the wrong warnings were pairs the feed put just under two minutes apart, but they really came two or three minutes apart. So now it only gives a warning inside ninety seconds. On Sunday's buses, that cut wrong warnings from one hundred forty-one, down to eighty-eight, and it still caught seven bunches in ten.

## Shot 11: Close
- Does: back on the stop board, flips Replay to Live
- Shows: the live board for YMCA, then the name and the tagline
- Says: [warm] Arrival apps tell you when the next bus is coming. Bunchwatch tells you which one to get on.
