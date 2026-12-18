#!/usr/bin/env python3
"""Resolve order / family / genus for names that are not in the GBIF occurrence list.

Input : JSON list of scientific names
Output: biodiversity-work/out/<job>/matches.json  ({name: {rank, status, kingdom, phylum, class, order, family, genus, ...}})
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
FIELDS = ("usageKey", "acceptedUsageKey", "scientificName", "canonicalName", "rank", "status", "confidence",
          "kingdom", "phylum", "class", "order", "family", "genus", "species")


def match(name: str) -> tuple[str, dict | None]:
    try:
        status, _, data = get_json(f"{API}/species/match", {"name": name, "kingdom": "Animalia", "strict": "false"},
                                   delay=0.2, retries=3)
    except Exception as exc:
        log("match failed", name, repr(exc))
        return name, None
    if status != 200 or not data or data.get("matchType") == "NONE":
        return name, None
    return name, {k: data.get(k) for k in FIELDS}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--job", required=True)
    args = ap.parse_args()
    names = read_json(args.input)
    log("names", len(names))
    out: dict[str, dict | None] = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for name, rec in pool.map(match, names):
            out[name] = rec
    write_json(os.path.join(out_dir(args.job), "matches.json"), out)
    log("matched", sum(1 for v in out.values() if v), "of", len(out))


if __name__ == "__main__":
    main()
