#!/usr/bin/env python3
"""Measure what request rate GBIF's occurrence search currently allows from this runner.

Output: biodiversity-work/out/<job>/log.txt (written by the workflow)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from common import http_get, header, log  # noqa: E402

API = "https://api.gbif.org/v1"


def one(label: str, params: dict) -> None:
    t = time.monotonic()
    try:
        status, headers, body = http_get(f"{API}/occurrence/search", params, retries=1, retry_429=False, timeout=120)
    except Exception as exc:  # noqa: BLE001
        log(label, "error", repr(exc)[:120], f"{time.monotonic() - t:.1f}s")
        return
    info = ""
    if status == 200:
        try:
            data = json.loads(body.decode("utf-8", "replace"))
            info = f"count={data.get('count')}"
        except ValueError:
            info = f"non-JSON {body[:60]!r}"
    else:
        info = f"retry-after={header(headers, 'Retry-After')!r} body={body[:160]!r}"
    log(label, status, info, f"{time.monotonic() - t:.1f}s")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--job", required=True)
    args = ap.parse_args()
    base = {"country": "BD", "kingdomKey": 6, "basisOfRecord": "HUMAN_OBSERVATION"}
    # the year range syntax the bulk pass relies on
    one("year-range", {**base, "year": "2024,2024", "limit": 0})
    # how many quick requests get through?
    for i in range(8):
        one(f"burst {i + 1}", {**base, "limit": 0})
    for i in range(4):
        time.sleep(10)
        one(f"10s gap {i + 1}", {**base, "limit": 0})
    for i in range(3):
        time.sleep(30)
        one(f"30s gap {i + 1}", {**base, "limit": 0})
    for i in range(3):
        time.sleep(65)
        one(f"65s gap {i + 1}", {**base, "limit": 0})
    one("one page", {**base, "year": "2024,2024", "limit": 300, "offset": 0})


if __name__ == "__main__":
    main()
