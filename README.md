<!-- hackpilot:generated; delete this line to keep your edits -->

# Bunchwatch

Bunchwatch warns you when two of the same bus are about to reach your Singapore stop together, and tells you whether to squeeze onto the first one or let the full one go.

Demo video: TODO: video link · Live: [https://hackpilot-bunchwatch.vercel.app](https://hackpilot-bunchwatch.vercel.app?tour=1)

![Bunchwatch on screen](docs/screenshot.png)

## Why

TODO: two or three sentences, first person, one real detail

## What it does

Pick your stop and Bunchwatch shows the next three buses on every service and how full each one is, from the Land Transport Authority's live arrival feed. When two of the same service are due within ninety seconds of each other, it warns you and says whether to squeeze onto the first bus or wait for the emptier one behind it, and you can open a map to watch the pair close in on your stop.

Get me there takes two stops, checks every service that runs between them and picks one, skipping the packed front bus of a bunched pair. Tap the bell on any bus and Watch tells you when to leave and warns you if a bunch forms. The route radar puts every bus on a whole route on one line, with the bunched pairs in amber and the long gap behind them. The city view shows ten busy stops at once, and Patterns shows when and where buses bunched over sixteen hours of the feed: 491 times, worst at 8 pm around Orchard Road, and four in ten of them on the 190.

You can save stops, share a stop or trip as a link, have the best move read aloud, and install it on your phone's home screen.

## How it works

Every screen runs on the Land Transport Authority's DataMall. The stop board asks Bus Arrival for the next three buses on each service, with how full each one is and where it is. A FastAPI back end turns that into cards, and flags a pair of the same service due within ninety seconds of each other as a bunch. The same back end works out which bus to take between two stops: it walks the route lists from BusRoutes (605 services, about 27,000 rows), adds the wait, the ride and a cost for a packed bus, and skips the front bus of a bunched pair when the one behind is emptier.

The route radar asks for arrivals at a stop about every 2.2 km along a route, snaps each bus's position onto the route line, merges sightings within 120 m into one bus, and measures the gap between neighbours. The city view and the Patterns page come from the same arrivals, logged over two days at ten busy stops around Orchard Road, Dhoby Ghaut and Bras Basah. Maps are Leaflet on OneMap's tiles.

So the demo works at any hour in any time zone, each screen can play back a real recorded stretch of the feed, labelled with when it was recorded, and one switch puts it back on the live feed.

## How I tested it

I logged the live feed for almost seven hours on a Saturday evening at ten busy stops around Orchard Road, Dhoby Ghaut and Bras Basah. A bus counted as arrived when it dropped off the front of its service's list, and two arrivals of the same service within two minutes counted as a real bunch. There were 316, and the 190 alone made 153 of them.

My first warning, for any pair due within two minutes, was right 60% of the time and caught 65% of the bunches. Most false alarms were pairs the feed put 95 to 119 seconds apart that actually came two to three minutes apart, and many misses had the first bus still listed just after it was due.

I tried six versions of the warning on that Saturday data and kept the one that fixed both: it warns only when the pair is due within ninety seconds, and keeps warning while the first bus is still at the stop.

Then I ran it live for nine hours on Sunday at the same ten stops. It caught 122 of the 175 bunches (70%). Sunday was harder to call than Saturday, so I scored the two-minute warning on the same Sunday buses too: the ninety-second one cut false alarms from 141 to 88 and caught just as many bunches.

## Run it

```sh
cd api && pip install -r requirements.txt && uvicorn app.main:app --reload
cd web && npm install && npm run dev
cd demo && npm install && npm run install-browser && npm run demo
```

Set `LTA_ACCOUNT_KEY` (a free LTA DataMall key) for the live feed. Without it, every screen plays back a recorded busy stretch.

## What's next

- Try it on weekday rush hours across more stops, and tune the warning per service, since the 190 alone made four in ten of the bunches I logged.
- Let Watch keep running with the app closed, so the leave-now alert arrives as a phone notification.

## Team

- Yash Raj: built all of it, solo

## Credits

- Music generated with MusicGen (Meta).
