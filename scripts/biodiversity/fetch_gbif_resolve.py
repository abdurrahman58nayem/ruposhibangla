#!/usr/bin/env python3
"""Resolve names that GBIF's match API could not place at species level.

For every input name the backbone is searched for a usage whose canonical name is
exactly that name. Synonyms are followed to the accepted usage, so the output
gives the accepted scientific name plus its class / order / family.

Input : JSON list of scientific names
Output: biodiversity-work/out/<job>/matches.json  ({name: {found, status, accepted: {...}}})
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
BACKBONE = "d7dddbf4-2cf0-4f39-9b2a-bb099caae36c"
USAGE_FIELDS = ("key", "usageKey", "canonicalName", "scientificName", "rank", "status", "kingdom", "phylum",
                "class", "order", "family", "genus", "species")


def usage(key: int) -> dict | None:
    status, _, data = get_json(f"{API}/species/{key}", None, delay=0.2, retries=3)
    if status != 200 or not data:
        return None
    return {k: data.get(k) for k in USAGE_FIELDS}


def resolve(name: str) -> tuple[str, dict]:
    entry: dict = {"name": name, "found": False}
    try:
        status, _, data = get_json(f"{API}/species/search",
                                   {"q": name, "datasetKey": BACKBONE, "limit": 60}, delay=0.2, retries=3)
    except Exception as exc:  # noqa: BLE001
        log("search failed", name, repr(exc))
        return name, entry
    if status != 200 or not data:
        return name, entry
    wanted = name.lower()
    hit = next((r for r in data.get("results", []) if (r.get("canonicalName") or "").lower() == wanted), None)
    if not hit:
        return name, entry
    entry.update(found=True, status=hit.get("status"), rank=hit.get("rank"), family=hit.get("family"),
                 order=hit.get("order"), class_=hit.get("class"), acceptedKey=hit.get("acceptedKey"),
                 canonicalName=hit.get("canonicalName"))
    key = hit.get("acceptedKey") or (hit.get("key") if hit.get("status") == "ACCEPTED" else None)
    if key:
        acc = usage(key)
        if acc:
            entry["accepted"] = acc
    return name, entry


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--job", required=True)
    args = ap.parse_args()
    names = read_json(args.input)
    log("names", len(names))
    out: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for name, rec in pool.map(resolve, names):
            out[name] = rec
    write_json(os.path.join(out_dir(args.job), "matches.json"), out)
    log("found", sum(1 for v in out.values() if v.get("found")), "of", len(out),
        "; with accepted usage", sum(1 for v in out.values() if v.get("accepted")))


if __name__ == "__main__":
    main()
