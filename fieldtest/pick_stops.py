"""Pick busy stops: the ones served by the most bus services (from BusRoutes, fetched once)."""

import collections
import json
from pathlib import Path

from lta import paged

here = Path(__file__).parent / "data"
routes_f, stops_f = here / "bus_routes.json", here / "bus_stops.json"
if not routes_f.exists():
    routes_f.write_text(json.dumps(paged("BusRoutes")))
if not stops_f.exists():
    stops_f.write_text(json.dumps(paged("BusStops")))
routes, stops = json.loads(routes_f.read_text()), json.loads(stops_f.read_text())
names = {s["BusStopCode"]: s["Description"] + ", " + s["RoadName"] for s in stops}
svc = collections.defaultdict(set)
for r in routes:
    svc[r["BusStopCode"]].add(r["ServiceNo"])
print(len(routes), "route rows,", len(stops), "stops")
for code, s in sorted(svc.items(), key=lambda kv: -len(kv[1]))[:25]:
    print(code, len(s), names.get(code, "?"))
