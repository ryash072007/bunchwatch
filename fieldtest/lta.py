"""Tiny LTA DataMall client. The AccountKey comes from keyring (hackpilot/lta) or LTA_ACCOUNT_KEY."""

import json
import os
import urllib.request

BASE = "https://datamall2.mytransport.sg/ltaodataservice"


def key() -> str:
    k = os.environ.get("LTA_ACCOUNT_KEY")
    if k:
        return k
    import keyring

    k = keyring.get_password("hackpilot", "lta")
    if not k:
        raise SystemExit("no LTA key: set LTA_ACCOUNT_KEY or keyring hackpilot/lta")
    return k


def get(path: str, timeout: float = 20) -> dict:
    req = urllib.request.Request(f"{BASE}/{path}", headers={"AccountKey": key(), "accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def paged(path: str) -> list[dict]:
    out: list[dict] = []
    skip = 0
    while True:
        sep = "&" if "?" in path else "?"
        rows = get(f"{path}{sep}$skip={skip}")["value"]
        out += rows
        if len(rows) < 500:
            return out
        skip += 500
