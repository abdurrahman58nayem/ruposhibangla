#!/usr/bin/env python3
"""GBIF backbone placement and Bangladesh occurrence counts for a short list of species.

Input : biodiversity-work/in/extras-insects.json   ([{"key", "name", "synonyms", "group"}])
Output: biodiversity-work/out/<job>/evidence.json  ({key: {"match": {...}, "sci", "bd": {"count"}, "via"}})

The bulk passes only meet the species that already have Bangladesh records, so a
species the user listed but the passes did not meet is placed here: the name is
matched in the GBIF backbone (species rank, right kingdom / class) and its
Bangladesh occurrence records are counted.
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import STATS, log, out_dir, paced_get, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
COUNTRY = "BD"


def match(name: str, group: str) -> dict | None:
    params = {"name": name}
    if group == "insects":
        params["class"] = "Insecta"
    else:
        params["kingdom"] = "Plantae"
    status, data = paced_get(f"{API}/species/match", params)
    if status != 200 or not data:
        return None
    if data.get("matchType") not in ("EXACT", "FUZZY") or data.get("rank") != "SPECIES":
        return None
    if group == "insects" and data.get("class") != "Insecta":
        return None
    if group != "insects" and data.get("kingdom") != "Plantae":
        return None
    return data


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/extras-insects.json")
    ap.add_argument("--job", required=True)
    args = ap.parse_args()

    entries = read_json(args.input)
    out: dict[str, dict] = {}
    for e in entries:
        group = e.get("group") or "insects"
        m, via = None, e["name"]
        for name in [e["name"]] + list(e.get("synonyms") or []):
            m = match(name, group)
            if m:
                via = name
                break
        if not m:
            log(f"{e['name']}: no species-level match in the GBIF backbone")
            continue
        key = m.get("acceptedUsageKey") or m.get("usageKey")
        status, data = paced_get(f"{API}/occurrence/search", {"country": COUNTRY, "taxonKey": key, "limit": 0})
        count = int((data or {}).get("count", 0)) if status == 200 and data else -1
        sci = (m.get("species") if m.get("status") == "SYNONYM" and m.get("species") else m.get("canonicalName")) or e["name"]
        out[e["key"]] = {"match": m, "sci": sci, "bd": {"count": count}, "via": via}
        log(f"{e['key']}: {sci} ({m.get('status')}) {m.get('order')}/{m.get('family')} — Bangladesh records {count}")
    write_json(os.path.join(out_dir(args.job), "evidence.json"), out)
    log("saved", len(out), "of", len(entries), "; requests", STATS["requests"], "throttled", STATS["throttled"])
    if len(out) < len(entries):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
