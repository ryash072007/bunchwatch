"""Record route radar replies for a few services, for the replay when buses aren't running.

python tools/record_route.py OUT.jsonl --svc 190 65 --minutes 75 --every 30
Each line: {"t": iso, "replies": {stop: {"Services": [only the recorded services]}}}
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
from app import lta, route  # noqa: E402

lta.CACHE_S = 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--svc", nargs="+", required=True)
    ap.add_argument("--minutes", type=float, default=75)
    ap.add_argument("--every", type=float, default=30)
    a = ap.parse_args()
    stops = sorted({c for s in a.svc for d in route.directions(s) for c in route.sample(s, d)})
    print(len(stops), "stops", flush=True)
    end = time.time() + a.minutes * 60
    with open(a.out, "a", encoding="utf-8") as f:
        while time.time() < end:
            t0 = time.time()
            now = datetime.now(UTC).isoformat()
            replies = {}

            def get(c: str) -> tuple[str, dict | None]:
                try:
                    return c, lta.bus_arrival(c)
                except Exception as e:  # noqa: BLE001
                    print("err", c, e, flush=True)
                    return c, None

            with ThreadPoolExecutor(max_workers=6) as pool:
                for c, data in pool.map(get, stops):
                    if data is not None:
                        keep = [s for s in data.get("Services", []) if s["ServiceNo"] in a.svc]
                        replies[c] = {"Services": keep}
            f.write(json.dumps({"t": now, "replies": replies}) + "\n")
            f.flush()
            time.sleep(max(0, a.every - (time.time() - t0)))


if __name__ == "__main__":
    main()
