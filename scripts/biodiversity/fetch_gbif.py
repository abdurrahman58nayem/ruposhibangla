#!/usr/bin/env python3
"""Species recorded from Bangladesh in GBIF occurrence data, per group.

Usage: python scripts/biodiversity/fetch_gbif.py --group insects
Output: biodiversity-work/out/gbif-<group>/species.json

Method: occurrence search facets on `speciesKey` (paged with `facet.offset`),
then one `/v1/species/<key>` lookup per key for the accepted name and taxonomy.
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
GROUPS = {
    "insects": {"classKey": 216},
    "plants": {"kingdomKey": 6},
    "crustaceans": {"classKey": 229},
    "arachnids": {"classKey": 217},
    "molluscs": {"classKey": 52},
    "fish": {"classKey": "resolve:Actinopterygii"},
}
WANTED = ("key", "nubKey", "acceptedKey", "accepted", "scientificName", "canonicalName", "rank",
          "taxonomicStatus", "kingdom", "phylum", "class", "order", "family", "genus", "species",
          "speciesKey", "publishedIn")


def resolve_class(name: str) -> int | None:
    status, _, data = get_json(f"{API}/species/match", {"name": name, "rank": "CLASS"})
    log("match", name, status, (data or {}).get("matchType"), (data or {}).get("usageKey"))
    if status == 200 and data and data.get("matchType") != "NONE":
        return data.get("usageKey")
    status, _, data = get_json(f"{API}/species/search", {"q": name, "rank": "CLASS", "limit": 50})
    log("search", name, status, "hits", len((data or {}).get("results", [])))
    for hit in (data or {}).get("results", []):
        log("   ", hit.get("key"), hit.get("canonicalName"), hit.get("rank"), hit.get("taxonomicStatus"), hit.get("datasetKey"))
        if hit.get("canonicalName", "").lower() == name.lower():
            return hit.get("key")
    return None


def facet_species_keys(query: dict) -> tuple[int, dict[int, int]]:
    """All species keys with occurrence counts, paging the facet 1000 values at a time."""
    counts: dict[int, int] = {}
    total = 0
    offset = 0
    while True:
        params = dict(query, facet="speciesKey", facetLimit=1000, facetOffset=offset, limit=0)
        status, _, data = get_json(f"{API}/occurrence/search", params, delay=0.4)
        if status != 200 or not data:
            raise RuntimeError(f"GBIF occurrence search failed ({status}): {str(data)[:300]}")
        total = data.get("count", total)
        buckets = (data.get("facets") or [{}])[0].get("counts", [])
        if not buckets:
            break
        before = len(counts)
        for b in buckets:
            counts[int(b["name"])] = int(b["count"])
        log("facet offset", offset, "buckets", len(buckets), "new", len(counts) - before)
        if len(buckets) < 1000 or len(counts) == before:
            break
        offset += 1000
    return total, counts


def fetch_species(key: int) -> dict | None:
    try:
        status, _, data = get_json(f"{API}/species/{key}", delay=0.1, retries=3)
    except Exception as exc:  # a single bad response must not sink the whole job
        log("species lookup failed", key, repr(exc))
        return None
    if status != 200 or not data:
        return None
    return {k: data.get(k) for k in WANTED}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--group", required=True, choices=sorted(GROUPS))
    args = ap.parse_args()
    query = dict(GROUPS[args.group])
    for k, v in list(query.items()):
        if isinstance(v, str) and v.startswith("resolve:"):
            key = resolve_class(v.split(":", 1)[1])
            log("resolved", k, v, "->", key)
            if key is None:
                raise SystemExit(f"could not resolve {v}")
            query[k] = key
    total, counts = facet_species_keys(query)
    log(args.group, "occurrences", total, "species keys", len(counts))
    keys = sorted(counts, key=lambda k: -counts[k])
    species = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for key, rec in zip(keys, pool.map(fetch_species, keys)):
            if not rec:
                continue
            rec["occurrences"] = counts[key]
            species.append(rec)
    out = out_dir(f"gbif-{args.group}")
    write_json(os.path.join(out, "species.json"), {"query": query, "occurrences": total, "species": species})
    ranks: dict[str, int] = {}
    for s in species:
        ranks[s.get("rank") or "?"] = ranks.get(s.get("rank") or "?", 0) + 1
    log("saved", len(species), "records; ranks", ranks)


if __name__ == "__main__":
    main()
