#!/usr/bin/env python3
"""Species observed in Bangladesh on iNaturalist, per group (with Bengali names).

Usage: python scripts/biodiversity/fetch_inat.py --group insects
Output: biodiversity-work/out/inat-<group>/species.json

Two passes over `/v1/observations/species_counts` for place 7154 (Bangladesh):
every quality grade, and research grade only, so each species carries both counts.
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, write_json  # noqa: E402

API = "https://api.inaturalist.org/v1"
PLACE = 7154
GROUPS = {
    "insects": (47158, "Insecta"),
    "butterflies": (47224, "Papilionoidea"),
    "plants": (47126, "Plantae"),
    "fish": (47178, "Actinopterygii"),
    "crustaceans": (47187, "Malacostraca"),
    "arachnids": (47119, "Arachnida"),
}
PACE = 1.3


def page_through(taxon_id: int, quality: str | None) -> tuple[int, list[dict]]:
    rows: list[dict] = []
    page = 1
    total = 0
    while True:
        params = {"place_id": PLACE, "taxon_id": taxon_id, "per_page": 500, "page": page, "locale": "bn"}
        if quality:
            params["quality_grade"] = quality
        status, _, data = get_json(f"{API}/observations/species_counts", params, delay=PACE, retries=6)
        if status != 200 or not data:
            raise RuntimeError(f"iNaturalist species_counts failed ({status}) page {page}")
        total = data.get("total_results", total)
        results = data.get("results", [])
        rows.extend(results)
        log("page", page, "rows", len(results), "of", total)
        if len(results) < 500 or page * 500 >= total:
            break
        page += 1
    return total, rows


def slim(result: dict) -> dict:
    t = result.get("taxon", {})
    photo = t.get("default_photo") or {}
    means = t.get("establishment_means") or {}
    return {
        "id": t.get("id"),
        "name": t.get("name"),
        "rank": t.get("rank"),
        "rank_level": t.get("rank_level"),
        "ancestry": t.get("ancestry"),
        "parent_id": t.get("parent_id"),
        "count": result.get("count"),
        "name_bn": t.get("preferred_common_name") or "",
        "name_en": t.get("english_common_name") or "",
        "wikipedia_url": t.get("wikipedia_url") or "",
        "establishment_means": means.get("establishment_means") or "",
        "photo": {
            "id": photo.get("id"),
            "license_code": photo.get("license_code"),
            "attribution": photo.get("attribution"),
            "attribution_name": photo.get("attribution_name"),
            "url": photo.get("url"),
            "medium_url": photo.get("medium_url"),
            "original_dimensions": photo.get("original_dimensions"),
        } if photo else None,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--group", required=True, choices=sorted(GROUPS))
    args = ap.parse_args()
    taxon_id, label = GROUPS[args.group]
    total_all, rows_all = page_through(taxon_id, None)
    total_research, rows_research = page_through(taxon_id, "research")
    research_counts = {r["taxon"]["id"]: r["count"] for r in rows_research}
    species = []
    for r in rows_all:
        rec = slim(r)
        rec["count_research"] = research_counts.get(rec["id"], 0)
        species.append(rec)
    out = out_dir(f"inat-{args.group}")
    write_json(os.path.join(out, "species.json"), {
        "place_id": PLACE, "taxon_id": taxon_id, "taxon": label,
        "total_all": total_all, "total_research": total_research, "species": species,
    })
    with_bn = sum(1 for s in species if s["name_bn"])
    with_photo = sum(1 for s in species if s["photo"])
    log("saved", len(species), "species; research-grade", len(research_counts), "; with Bengali name", with_bn, "; with photo", with_photo)


if __name__ == "__main__":
    main()
