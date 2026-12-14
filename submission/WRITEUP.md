# Bunchwatch

Bunchwatch warns you when two of the same bus are about to reach your Singapore stop together, and tells you whether to squeeze onto the first one or let the full one go.

- Try it out: https://hackpilot-bunchwatch.vercel.app?tour=1
- Video: TODO: upload build/video/video.mp4, paste the link
- Code: https://github.com/ryash072007/bunchwatch

## Inspiration

TODO: the moment that made us build it: a place, a person, a number

## What it does

Bunchwatch warns you when two of the same bus are about to reach your Singapore stop together, and tells you whether to squeeze onto the first one or let the full one go. At a busy stop in Singapore, two of the same bus often turn up together, the first one packed and the one right behind it half empty. So I built Bunchwatch. Pick your stop and it shows the next three buses on every service, and how full each one is, from the Land Transport Authority's live arrival feed. When two buses on the same service are about to arrive together, it warns you, and tells you whether to squeeze onto the first one or wait a few seconds for the emptier one. Tap it and you can watch the pair close in on your stop, so you can see the warning is real. Or just say where you're going. It checks every bus between the two stops and picks yours, and it won't put you on the packed one when an emptier one is right behind. Tap the bell and it watches that bus for you. It tells you when to leave, and warns you as soon as two are about to come together. Bunching starts long before your stop, so the radar shows every bus on a whole route. The amber pairs are buses running together, and the long gap behind them is how long everyone further down the road stands waiting. And this is the city centre on Sunday evening, ten busy stops at once, with every bunch on its way. Over sixteen hours of the live feed, buses bunched four hundred ninety-one times at these ten stops. Eight pm on Orchard Road is the worst, and four in ten of them were the one-ninety. On Saturday I checked every warning against the buses that really came. Most wrong ones were pairs the feed put just under two minutes apart. So now it only warns inside ninety seconds, and keeps warning while the first bus is at the stop. On Sunday's buses, that cut wrong warnings from one hundred forty-one to eighty-eight. It still caught seven bunches in ten. Bunchwatch. Let the full one go.

## How we built it

Every screen runs on the Land Transport Authority's DataMall. The stop board asks Bus Arrival for the next three buses on each service, with how full each one is and where it is. A FastAPI back end turns that into cards, and flags a pair of the same service due within ninety seconds of each other as a bunch. The same back end works out which bus to take between two stops: it walks the route lists from BusRoutes (605 services, about 27,000 rows), adds the wait, the ride and a cost for a packed bus, and skips the front bus of a bunched pair when the one behind is emptier.

The route radar asks for arrivals at a stop about every 2.2 km along a route, snaps each bus's position onto the route line, merges sightings within 120 m into one bus, and measures the gap between neighbours. The city view and the Patterns page come from the same arrivals, logged over two days at ten busy stops around Orchard Road, Dhoby Ghaut and Bras Basah. Maps are Leaflet on OneMap's tiles.

So the demo works at any hour in any time zone, each screen can play back a real recorded stretch of the feed, labelled with when it was recorded, and one switch puts it back on the live feed.

I wrote it in Python and TypeScript. The back end is FastAPI, and the front end is React with Vite, Tailwind and Leaflet. There are 49 commits and 1 test files, including a Playwright script that clicks through every shot of the demo, records the video and runs an axe accessibility check on every page.

It started from my own Vite and FastAPI starter template. Bus data comes from LTA DataMall and the map tiles from OneMap.

I ran the app against the live feed for 6.9 hours on Saturday 12 December, at ten busy stops around Orchard Road, Dhoby Ghaut and Bras Basah, and logged every warning. A bus counted as arrived when it dropped off the front of its service's list, and two arrivals of the same service within 2 minutes counted as a real bunch. There were 316 of those, and service 190 alone made 153 of them.

The first rule warned 338 times and 204 of those were right (60%). It caught 204 of the 316 bunches (65%). Most wrong warnings were pairs the feed put 95 to 119 seconds apart that came 2 to 3 minutes apart, and many missed bunches had the first bus still listed just after its arrival time.

I replayed six rules over the same recording and kept the one that fixed both: warn only when the pair is due within 90 seconds, and keep warning while the first bus is at the stop. On Saturday's recording it was right 67% of the time and caught 65%.

On Sunday 13 December I ran the new rule live for 9 hours at the same ten stops. It warned 210 times and 122 of those were right (58%), and it caught 122 of the 175 bunches (70%). Sunday's buses were harder to call than Saturday's, so I replayed the old rule over the same Sunday recording: it was right only 47% of the time, with 141 wrong warnings against the new rule's 88, and it caught the same 70%.

## Challenges we ran into

The first rule was wrong too often. On Saturday it warned 338 times and only 204 were real. Logging every warning showed why: pairs the feed put 95 to 119 seconds apart usually came 2 to 3 minutes apart. I replayed six rules over the same recording and kept the one that warns only inside ninety seconds.

It also missed bunches where the first bus was already at the stop, because the feed keeps listing a bus for a little while after its arrival time. The new rule keeps warning while that first bus is still listed.

The arrival feed only answers per stop, three buses at a time, so there is no single call for every bus on a route. The radar samples a stop every 2.2 km, projects each bus onto the route line and merges duplicates within 120 m, which gives one clean line of buses that moves between frames.

Singapore's evening is the middle of the night for most judges, when hardly any buses run. I recorded real stretches of the feed (Sunday evening for the city, Monday's morning rush for the radar) and every screen can replay them, clearly labelled, with a switch back to live.

## Accomplishments that we're proud of

Every number in it is measured: two days of logging at ten real stops, scored against the buses that actually came. When Sunday turned out harder to call than Saturday, I replayed the old rule over the same Sunday data, and the new rule still cut wrong warnings from 141 to 88. Every page also passes an axe accessibility scan with no violations, and a stop's best move can be read aloud.

## What we learned

Pairs the feed calls just under two minutes apart often aren't, so a warning has to sit well inside that. I guessed Saturday's 67% would hold on Sunday and it didn't, which taught me to compare two rules only on the same day's buses.

## What's next

Run the field test on weekday rush hours across more stops, and tune the rule per service, since the 190 alone made four in ten of the bunches I logged.

Let Watch keep running with the app closed, so the leave-now alert arrives as a phone notification.

## Built with

- Python
- FastAPI
- TypeScript
- React
- Vite
- Tailwind CSS
- Leaflet
- OneMap
- LTA DataMall
- Playwright
- axe-core
- Vercel
- Render
