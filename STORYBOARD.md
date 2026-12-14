# Storyboard: bunchwatch

Title: BUNCHWATCH
Tagline: Let the full one go.
End: Let the full one go.
Event: devpost
Voice: orbitguard-warm
Mood: light, warm, urban morning, gentle pulse
Music: media/music.flac
Chapters: The problem, Bunchwatch, The whole route, Does it work

12 shots, about 90 seconds. Scenes live in `video/scenes/`; `app` shots come from
`demo/demo.spec.ts`, one `shot(n, "Title", ...)` per app shot with the same title.
Every number is measured: the patterns from `api/app/data/patterns.json`, the warning
from `fieldtest/README.md`.

## Shot 1: Hook
- Kind: scene
- Chapter: The problem
- Moves: a bus stop on Orchard Road at night, a crowd waiting under the shelter; a packed bus pulls in and people squeeze on; a second bus, nearly empty, pulls in right behind it
- Says: [fast] [calm] Ever waited ages for a bus in Singapore, and then two of them show up at once? The first one's packed, and the one right behind it is half empty.

## Shot 2: Why it happens
- Kind: scene
- Moves: the camera pulls back to a route line with five stops; the front bus stops at every crowded stop and slows, the bus behind finds nobody left and catches up; the gap behind them stretches; a definition card: "Bus bunching: two buses on one route arriving together"
- Says: [fast] That's bus bunching. The first bus picks up everyone and slows down, and the one behind catches up. So I built Bunchwatch.

## Shot 3: Stop board
- Kind: app
- Chapter: Bunchwatch
- Does: picks YMCA on Orchard Road from the stop search
- Shows: every service at YMCA with its next three buses, minutes away and a crowd level, and a "Let this one go" line where a later bus has more room
- Moves: the app panel rises out of the bus stop; a label "Saturday, 7:53 pm, Orchard Road"; the panel zooms from the search box to the service cards and their crowd icons
- Says: [brisk] Pick your stop, and you'll see the next three buses on every service, and how full each one is before it gets to you.

## Shot 4: Bunch warning
- Kind: app
- Does: nothing; the board updates
- Shows: one service card turns amber: "Two buses, 40 s apart. Wait for the second: it has seats."
- Moves: the panel zooms in on the card as it turns amber
- Says: [brisk] And if two of the same bus are about to arrive together, the card turns amber and tells you which one has seats.

## Shot 5: Let it go
- Kind: scene
- Moves: the two buses from the card pull into the stop, each with a seat bar (packed, seats); one rider steps back, the packed bus leaves, a "40 s" timer runs, the second bus arrives and the rider sits down
- Says: So you can let the packed one go, wait forty seconds, and get a seat on the one behind it.

## Shot 6: Get me there
- Kind: app
- Does: from the YMCA board, taps "Going somewhere from here?" and picks Orchard Stn
- Shows: "Take the 14 in 3 minutes. It has seats. About 7 minutes on board", and every bus that runs there with its crowd level
- Moves: the panel slides in from the route line and zooms to the "Take the" line, then to the list of buses
- Says: [brisk] Or just tell it where you're going, and it checks every bus between the two stops. It won't put you on the packed one when there's an emptier one right behind it.

## Shot 7: Upstream
- Kind: scene
- Chapter: The whole route
- Moves: the camera pulls back from the stop along a whole route; a dozen buses flow along it; pairs drift together and turn amber; behind each pair a long gap opens and the crowds at those stops grow
- Says: But bunching starts long before your stop. Along a whole route the buses drift into pairs, and behind every pair there's a long gap, full of people still waiting.

## Shot 8: Every bus on the route
- Kind: app
- Does: opens the route radar on the 190 and taps a bunched pair
- Shows: the whole route as a line and on a map, every bus as a dot coloured by how full it is, amber stretches where buses run together, and the map flying to the pair
- Moves: the panel lands on the scene's route line and zooms to an amber stretch
- Says: The radar shows every bus on a route as it runs, and the amber pairs are the ones running together.

## Shot 9: Bunched right now
- Kind: app
- Does: opens the city view
- Shows: ten busy stops from Orchard to Bras Basah on a map, the ones with a bunch coming pulsing amber
- Moves: the panel zooms to the map as the amber stops pulse
- Says: And the city view shows you ten of the busiest stops in town at once, with every bunch on its way.

## Shot 10: When and where
- Kind: scene
- Chapter: Does it work
- Moves: a grid of ten stops by hour fills in cell by cell while a counter climbs to 491; the 8 pm column lights up and a pin drops on Somerset on Orchard Road; a bar for the 190 grows to 40% of every bunch
- Says: Over sixteen hours, buses bunched almost five hundred times at ten stops. The worst was eight in the evening around Orchard Road, and four out of every ten were the one-ninety.

## Shot 11: Fewer false alarms
- Kind: scene
- Moves: a definition card: "False alarm: a warning for two buses that didn't arrive together"; two bars for "warns inside 2 minutes" and "warns inside 90 seconds": false alarms drop from 141 to 88, "over a third fewer"; bunches caught stays at 7 in 10 (123 and 122)
- Says: [slow] [serious] My first warning went off too often, so now it only warns inside ninety seconds. That cut false alarms by over a third, and it still catches seven bunches in ten.

## Shot 12: Close
- Kind: scene
- Moves: back at the opening stop: the packed bus pulls away, the riders are on the second one with seats, the amber card floats beside them; then the name and the tagline
- Says: [slow] [warm] Arrival apps tell you when the next bus is coming. Bunchwatch tells you which one to get on.
