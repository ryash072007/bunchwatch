"""Download LTA's BusRoutes once and save every service's stop order, per direction.

Writes api/app/data/routes.json: {"190": {"1": [["08111", 0.0], ...], "2": [...]}, ...}
with each stop's distance along the route in km. Run it again if LTA changes routes.
"""

from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
from app.lta import BASE, account_key  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "api" / "app" / "data" / "routes.json"


def page(skip: int) -> list[dict]:
    req = urllib.request.Request(f"{BASE}/BusRoutes?$skip={skip}",
                                 headers={"AccountKey": account_key() or "", "accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["value"]


def main() -> None:
    rows: list[dict] = []
    while batch := page(len(rows)):
        rows += batch
        print(len(rows), end="\r")
    routes: dict[str, dict[str, list]] = {}
    for r in sorted(rows, key=lambda r: (r["ServiceNo"], r["Direction"], r["StopSequence"])):
        d = routes.setdefault(r["ServiceNo"], {}).setdefault(str(r["Direction"]), [])
        if d and d[-1][0] == r["BusStopCode"]:
            continue
        d.append([r["BusStopCode"], round(float(r["Distance"] or 0), 2)])
    OUT.write_text(json.dumps(routes, separators=(",", ":")), "utf-8")
    print(f"\n{len(rows)} rows, {len(routes)} services -> {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
