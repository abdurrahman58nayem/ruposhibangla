#!/usr/bin/env python3
"""Species recorded from Bangladesh in GBIF occurrence data, per group.

Usage: python scripts/biodiversity/fetch_gbif.py --group insects
Output: biodiversity-work/out/gbif-<group>/species.json

Method: occurrence-search facets on `speciesKey`, restricted to `country=BD`. GBIF caps a
facet page at 1000 values and a facet offset at 10000, so a query with more than 1000
species is split by family (and by genus for very large families) before faceting again.
Each species key is then resolved through `/v1/species/<key>` for name and taxonomy.
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
BACKBONE = "d7dddbf4-2cf0-4f39-9b2a-bb099caae36c"
COUNTRY = "BD"
GROUPS = {
    "insects": {"classKey": 216},
    "crustaceans": {"classKey": 229},
    "arachnids": {"classKey": 217},
    "molluscs": {"classKey": 52},
    "fish": {"classKey": "resolve:Actinopterygii"},
}
WANTED = ("key", "nubKey", "acceptedKey", "accepted", "scientificName", "canonicalName", "rank",
          "taxonomicStatus", "kingdom", "phylum", "class", "order", "family", "genus", "species",
          "speciesKey", "publishedIn")
PAGE = 1000


def resolve_class(name: str) -> int | None:
    status, _, data = get_json(f"{API}/species/search", {"q": name, "rank": "CLASS", "datasetKey": BACKBONE, "limit": 20})
    log("backbone search", name, status, "hits", len((data or {}).get("results", [])))
    for hit in (data or {}).get("results", []):
        if hit.get("canonicalName", "").lower() == name.lower():
            return hit.get("key")
    return None


def facet(query: dict, field: str) -> tuple[int, dict[str, int]]:
    params = {"country": COUNTRY, **query, "facet": field, "facetLimit": PAGE, "limit": 0}
    status, _, data = get_json(f"{API}/occurrence/search", params, delay=0.35, retries=4)
    if status != 200 or not data:
        raise RuntimeError(f"GBIF occurrence search failed ({status}) for {query} facet {field}: {str(data)[:200]}")
    buckets = (data.get("facets") or [{}])[0].get("counts", [])
    return data.get("count", 0), {b["name"]: int(b["count"]) for b in buckets}


def species_counts(query: dict, depth: int = 0) -> dict[str, int]:
    """speciesKey -> occurrence count, splitting the query when a facet page is full."""
    _, counts = facet(query, "speciesKey")
    if len(counts) < PAGE:
        return counts
    if depth == 0:
        _, parts = facet(query, "familyKey")
        field = "familyKey"
    elif depth == 1:
        _, parts = facet(query, "genusKey")
        field = "genusKey"
    else:
        log("WARNING: still more than one page for", query)
        return counts
    log("split", query, "by", field, "parts", len(parts))
    out: dict[str, int] = {}
    for key in parts:
        sub = species_counts({**query, field: int(key)}, depth + 1)
        for k, v in sub.items():
            out[k] = out.get(k, 0) + v
    return out


def fetch_species(key: int) -> dict | None:
    try:
        status, _, data = get_json(f"{API}/species/{key}", delay=0.08, retries=3)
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
    total, _ = facet(query, "speciesKey")
    counts = species_counts(query)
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
    log("saved", len(species), "records; ranks", ranks, "; top", [(s["canonicalName"], s["occurrences"]) for s in species[:5]])


if __name__ == "__main__":
    main()
