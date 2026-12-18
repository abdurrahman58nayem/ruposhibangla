#!/usr/bin/env python3
"""iNaturalist taxonomy for insect names that GBIF cannot place in a family.

Input : biodiversity-work/in/unplaced-insects.json
        ([{"name": "Genus species", "id": 123, "ancestry": "48460/1/.../parent"}])
Output: biodiversity-work/out/<job>/taxa.json
        ({name: {"id", "family", "familyId", "order", "orderId", "genus", "genusId", "source"}})

A few species have research-grade iNaturalist observations from Bangladesh but no
species-level record in the GBIF backbone, and their genus name is a homonym or a
synonym that GBIF resolves outside the insects. The iNaturalist taxon and its
ancestors are read from the public taxa API (`/v1/taxa/{ids}`, up to 30 ids per
request) and the family, order and genus are stored so that the checklist can place
the species. Nothing is guessed: a name is only written when the API returns a
species-rank taxon with exactly that name.
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import STATS, log, out_dir, paced_get, read_json, write_json  # noqa: E402

API = "https://api.inaturalist.org/v1"
BATCH = 30


def taxa(ids: list[int]) -> dict[int, dict]:
    """id -> taxon for every id the API knows (unknown ids are simply missing)."""
    out: dict[int, dict] = {}
    for i in range(0, len(ids), BATCH):
        part = ids[i:i + BATCH]
        status, data = paced_get(f"{API}/taxa/{','.join(str(x) for x in part)}")
        if status != 200 or not data:
            log(f"taxa {part[0]}…: status {status}")
            continue
        rows = data.get("results") if isinstance(data.get("results"), list) else ([data] if data.get("id") else [])
        for row in rows:
            if isinstance(row, dict) and row.get("id"):
                out[int(row["id"])] = row
        log(f"  fetched {len(rows)} of {len(part)} taxa")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/unplaced-insects.json")
    ap.add_argument("--job", required=True)
    args = ap.parse_args()

    entries = read_json(args.input) if os.path.exists(args.input) else []
    ids: list[int] = []
    for e in entries:
        ids.append(int(e["id"]))
        ids += [int(x) for x in str(e.get("ancestry") or "").split("/") if x.strip().isdigit()]
    ids = list(dict.fromkeys(ids))
    log("names", len(entries), "taxon ids", len(ids))
    known = taxa(ids)

    result: dict[str, dict] = {}
    for e in entries:
        name = e["name"]
        sp = known.get(int(e["id"])) or {}
        if (sp.get("name") or "").lower() != name.lower() or sp.get("rank") != "species":
            log(f"  {name}: iNaturalist does not have a species-rank taxon with this name — skipped")
            continue
        lineage = [known[i] for i in [int(x) for x in str(e.get("ancestry") or "").split("/") if x.strip().isdigit()]
                   if i in known] + [sp]
        picked = {r.get("rank"): r for r in lineage if r.get("rank") in ("order", "family", "genus")}
        if "family" not in picked:
            log(f"  {name}: no family among the ancestors — skipped")
            continue
        result[name] = {
            "id": int(e["id"]),
            "family": picked["family"].get("name") or "",
            "familyId": picked["family"].get("id"),
            "order": (picked.get("order") or {}).get("name") or "",
            "orderId": (picked.get("order") or {}).get("id"),
            "genus": (picked.get("genus") or {}).get("name") or "",
            "genusId": (picked.get("genus") or {}).get("id"),
            "source": f"https://www.inaturalist.org/taxa/{int(e['id'])}",
        }
        log(f"  {name}: {result[name]['order']} / {result[name]['family']} / {result[name]['genus']}")

    write_json(os.path.join(out_dir(args.job), "taxa.json"), result)
    log("saved", len(result), "of", len(entries), "names; requests", STATS["requests"], "throttled", STATS["throttled"])
    if len(result) < len(entries):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
