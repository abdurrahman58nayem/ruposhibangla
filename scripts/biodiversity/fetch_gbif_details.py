#!/usr/bin/env python3
"""GBIF backbone details and Bangladesh occurrence facets for the checklist species.

Input : biodiversity-work/in/fetch-species.json  ([{key, name, synonyms, group, gbif_key, ...}])
Output: biodiversity-work/out/<job>/details.json ({key: {...}})

Per species:
  * `/species/match`            accepted usage, authorship, class / order / family
  * `/species/<k>/vernacularNames`  Bengali and English common names
  * `/species/<k>/descriptions`     text descriptions (Bengali ones are kept in full)
  * `/species/<k>/synonyms`         synonyms of the accepted usage (insects)
  * `/occurrence/search` facets     month / stateProvince / basisOfRecord / year for Bangladesh
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
PLANT_CLASSES = {"Magnoliopsida", "Liliopsida", "Polypodiopsida", "Lycopodiopsida", "Pinopsida",
                 "Cycadopsida", "Gnetopsida"}
BENGALI = {"ben", "bn", "beng", "ben_beng"}
ENGLISH = {"eng", "en"}
FIELDS = ("month", "stateProvince", "basisOfRecord", "year")


def shard(entries: list[dict], spec: str | None, limit: int | None) -> list[dict]:
    if spec:
        i, n = (int(x) for x in spec.split("/"))
        entries = [e for k, e in enumerate(entries) if k % n == i]
    if limit:
        entries = entries[:limit]
    return entries


def get(url: str, params: dict | None = None, **kw):
    try:
        status, _, data = get_json(url, params, **kw)
    except Exception as exc:  # noqa: BLE001
        log("request failed", url, params, repr(exc))
        return None
    return data if status == 200 else None


def match(entry: dict) -> dict | None:
    params = {"name": entry["name"], "country": "BD"}
    if entry.get("group") == "insects":
        params["class"] = "Insecta"
    else:
        params["kingdom"] = "Plantae"
    data = get(f"{API}/species/match", params, delay=0.1, retries=4)
    if not data or data.get("matchType") not in ("EXACT", "FUZZY") or data.get("rank") != "SPECIES":
        return None
    if data.get("status") not in ("ACCEPTED", "SYNONYM"):
        return None
    if entry.get("group") == "insects" and data.get("class") != "Insecta":
        return None
    if entry.get("group") != "insects" and (data.get("kingdom") != "Plantae" or data.get("class") not in PLANT_CLASSES):
        return None
    key = data.get("acceptedUsageKey") or data.get("usageKey")
    if not key:
        return None
    return {k: data.get(k) for k in ("usageKey", "acceptedUsageKey", "status", "matchType", "canonicalName",
                                     "scientificName", "authorship", "publishedIn", "kingdom", "phylum", "class",
                                     "order", "family", "genus", "species")} | {"taxonKey": key}


def facets(taxon_key: int) -> dict:
    base = {"taxonKey": taxon_key, "country": "BD", "limit": 0, "facetLimit": 100}
    out: dict = {"count": 0}
    data = get(f"{API}/occurrence/search", {**base, "facet": list(FIELDS)}, delay=0.15, retries=3)
    if data:
        out["count"] = data.get("count", 0)
        for f in data.get("facets") or []:
            if f.get("field") in FIELDS:
                out[f["field"]] = {b["name"]: int(b["count"]) for b in f.get("counts") or []}
    if all(f in out for f in FIELDS):
        return out
    for field in FIELDS:
        if field in out:
            continue
        data = get(f"{API}/occurrence/search", {**base, "facet": field}, delay=0.15, retries=3)
        if not data:
            continue
        out["count"] = data.get("count", 0)
        for f in data.get("facets") or []:
            if f.get("field") == field:
                out[field] = {b["name"]: int(b["count"]) for b in f.get("counts") or []}
    return out


def process(entry: dict) -> tuple[str, dict]:
    m = match(entry)
    if not m:
        for syn in entry.get("synonyms") or []:
            m = match({**entry, "name": syn})
            if m:
                m["viaSynonym"] = syn
                break
    row: dict = {"key": entry["key"], "name": entry["name"], "match": m}
    if not m:
        return entry["key"], row
    k = m["taxonKey"]
    vn = get(f"{API}/species/{k}/vernacularNames", {"limit": 200}, delay=0.1, retries=3) or {}
    names = []
    for v in vn.get("results") or []:
        lang = (v.get("language") or "").lower()
        if lang in BENGALI or lang in ENGLISH:
            names.append({"name": v.get("vernacularName") or "", "language": "ben" if lang in BENGALI else "eng",
                          "source": v.get("source") or ""})
    row["vernacular"] = names[:12]
    ds = get(f"{API}/species/{k}/descriptions", {"limit": 100}, delay=0.1, retries=3) or {}
    descs = []
    for d in ds.get("results") or []:
        text = (d.get("description") or "").strip()
        lang = (d.get("language") or "").lower()
        if not text:
            continue
        if lang in BENGALI:
            descs.append({"text": text[:1500], "type": d.get("type") or "", "language": "ben", "source": d.get("source") or ""})
    for d in ds.get("results") or []:
        text = (d.get("description") or "").strip()
        lang = (d.get("language") or "").lower()
        if text and (lang in ENGLISH or not lang) and len(descs) < 4:
            descs.append({"text": text[:1500], "type": d.get("type") or "", "language": "eng", "source": d.get("source") or ""})
    row["descriptions"] = descs
    if entry.get("group") == "insects":
        sy = get(f"{API}/species/{k}/synonyms", {"limit": 100}, delay=0.1, retries=3) or {}
        row["synonyms"] = list(dict.fromkeys(
            s.get("canonicalName") for s in sy.get("results") or []
            if s.get("rank") == "SPECIES" and s.get("canonicalName") and s.get("canonicalName") != m.get("canonicalName")))
    row["occ"] = facets(k)
    return entry["key"], row


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    ap.add_argument("--job", required=True)
    ap.add_argument("--group", choices=("plants", "insects"))
    ap.add_argument("--shard", help="i/n — process every n-th entry starting at i")
    ap.add_argument("--limit", type=int)
    args = ap.parse_args()
    entries = read_json(args.input)
    if args.group:
        entries = [e for e in entries if e.get("group") == args.group]
    entries = shard(entries, args.shard, args.limit)
    log("species:", len(entries))
    out: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for key, row in pool.map(process, entries):
            out[key] = row
    stats = {"species": len(out), "matched": 0, "with_occurrences": 0, "with_bengali_name": 0,
             "with_bengali_description": 0, "with_province": 0, "with_vernacular": 0}
    for row in out.values():
        if row["match"]:
            stats["matched"] += 1
        occ = row.get("occ") or {}
        if occ.get("count"):
            stats["with_occurrences"] += 1
        if occ.get("stateProvince"):
            stats["with_province"] += 1
        if any(v["language"] == "ben" for v in row.get("vernacular") or []):
            stats["with_bengali_name"] += 1
        if any(v["language"] == "ben" for v in row.get("descriptions") or []):
            stats["with_bengali_description"] += 1
        if row.get("vernacular"):
            stats["with_vernacular"] += 1
    write_json(os.path.join(out_dir(args.job), "details.json"), out)
    log("saved", len(out), "records", stats)


if __name__ == "__main__":
    main()
