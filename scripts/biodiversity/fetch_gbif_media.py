#!/usr/bin/env python3
"""Freely licensed occurrence images for species that have no usable Commons photo.

Input : biodiversity-work/in/fetch-species.json  ([{key, name, synonyms, group, image, ...}])
        biodiversity-work/out/gbif-bulk-*/bulk.json   (Bangladesh records, when already fetched)
Output: biodiversity-work/out/<job>/media.json   ({key: {"match": {...}, "candidates": [...]}})

For every species without an image the script
  1. resolves the name in the GBIF backbone (`/species/match`, kingdom/class constrained),
  2. takes photographs of the species from Bangladesh that the bulk pass already collected,
  3. when Bangladesh has none, searches GBIF occurrence records with a still image from
     anywhere in the world — iNaturalist research-grade records first,
  4. keeps only media under CC0 / CC BY 4.0 / CC BY-SA 4.0 (never NC or ND),
  5. probes the image URL (HTTP status + content type) so that dead links are not imported.

Specimen photographs are kept but ranked below photographs of living organisms, and
every candidate records its basis of record, licence, creator and source occurrence.

A host that answers 403 to every request variant (checked 2026-12-17: images.data.kew.org
and caos.boldsystems.org behind a Cloudflare bot check, some medialib.naturalis.nl files)
cannot be verified from the runner and is left out.
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

sys.path.insert(0, os.path.dirname(__file__))
from common import STATS, UA, bulk_paths, license_code, license_info, log, out_dir, pacer, paced_get, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
INAT_DATASET = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"
RASTER_EXT = (".jpg", ".jpeg", ".png", ".webp")
RASTER_FMT = ("image/jpeg", "image/png", "image/webp")
PLANT_CLASSES = {"Magnoliopsida", "Liliopsida", "Polypodiopsida", "Lycopodiopsida", "Pinopsida",
                 "Cycadopsida", "Gnetopsida"}
BASIS_RANK = {"HUMAN_OBSERVATION": 0, "LIVING_SPECIMEN": 1, "OCCURRENCE": 2, "OBSERVATION": 2,
              "MACHINE_OBSERVATION": 2, "MATERIAL_SAMPLE": 3, "PRESERVED_SPECIMEN": 4}
GOOD_HOSTS = ("inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org", "api.gbif.org")
INAT_ORIGINAL = re.compile(r"^(https://inaturalist-open-data\.s3\.amazonaws\.com/photos/\d+/)original\.(jpe?g|png)$", re.I)

get = paced_get


def shard(entries: list[dict], spec: str | None, limit: int | None) -> list[dict]:
    if spec:
        i, n = (int(x) for x in spec.split("/"))
        entries = [e for k, e in enumerate(entries) if k % n == i]
    if limit:
        entries = entries[:limit]
    return entries


def match(entry: dict) -> dict | None:
    # no country filter: the taxon is a global concept and the occurrence search below is global
    params = {"name": entry["name"]}
    if entry.get("group") == "insects":
        params["class"] = "Insecta"
    else:
        params["kingdom"] = "Plantae"
    status, data = get(f"{API}/species/match", params)
    if status != 200 or not data:
        return None
    return data


def usable_match(data: dict | None, group: str) -> dict | None:
    if not data or data.get("matchType") not in ("EXACT", "FUZZY"):
        return None
    if data.get("rank") != "SPECIES":
        return None
    if group == "insects" and data.get("class") != "Insecta":
        return None
    if group != "insects" and (data.get("kingdom") != "Plantae" or data.get("class") not in PLANT_CLASSES):
        return None
    key = data.get("acceptedUsageKey") or data.get("usageKey")
    if not key:
        return None
    if group == "insects" and data.get("class") != "Insecta":
        return None
    if group != "insects" and (data.get("kingdom") != "Plantae" or data.get("class") not in PLANT_CLASSES):
        return None
    return {"taxonKey": key, "usageKey": data.get("usageKey"), "status": data.get("status"),
            "matchType": data.get("matchType"), "canonicalName": data.get("canonicalName") or data.get("species") or "",
            "class": data.get("class") or "", "family": data.get("family") or ""}


def image_host(url: str) -> str:
    """Host that serves the image. api.gbif.org links redirect to the actual image host."""
    m = re.match(r"https://api\.gbif\.org/v1/image/cache/occurrence/(\d+)/media/([0-9a-f-]+)", url, re.I)
    if m:
        return f"https://api.gbif.org/v1/image/cache/occurrence/{m.group(1)}/media/{m.group(2)}"
    return url


def preferred_url(url: str) -> tuple[str, str]:
    """iNaturalist originals can be many megabytes; the 1024 px rendition is the sensible default."""
    url = image_host(url)
    m = INAT_ORIGINAL.match(url)
    if m:
        return m.group(1) + "large." + m.group(2), url
    return url, url


def candidates(taxon_key: int, dataset: str | None = None) -> list[dict]:
    """Still images attached to occurrence records of the species, anywhere in the world."""
    params = {"taxonKey": taxon_key, "mediaType": "StillImage", "limit": 40}
    if dataset:
        params["datasetKey"] = dataset
    status, data = get(f"{API}/occurrence/search", params)
    if status != 200 or not data:
        log(f"occurrence search {taxon_key} {dataset or 'any'}: status {status}")
        return [], {"status": status, "records": 0, "images": 0, "free": 0}
    out: list[dict] = []
    seen: set[str] = set()
    raw = {"records": len(data.get("results") or []), "images": 0, "free": 0}
    for occ in data.get("results") or []:
        if "TAXON_MATCH_HIGHERRANK" in (occ.get("issues") or []):
            continue
        if occ.get("occurrenceStatus") not in (None, "PRESENT", "DETECTED"):
            continue
        rec_license = license_code(occ.get("license") or "")
        for m in occ.get("media") or []:
            if (m.get("type") or "").lower() != "stillimage":
                continue
            raw["images"] += 1
            url = (m.get("identifier") or "").strip()
            lic = license_code(m.get("license") or "") or rec_license
            info = license_info(lic)
            if not url.startswith("https://") or not info or url in seen:
                if not info:
                    rejected = raw.setdefault("rejected", {})
                    rejected[lic or "(none)"] = rejected.get(lic or "(none)", 0) + 1
                continue
            fmt = (m.get("format") or "").lower()
            path = urlsplit(url).path.lower()
            if fmt not in RASTER_FMT and not path.endswith(RASTER_EXT):
                continue
            use, orig = preferred_url(url)
            seen.add(url)
            raw["free"] += 1
            out.append({
                "url": use, "orig": orig, "host": urlsplit(use).hostname or "",
                "license": info[0], "licenseUrl": info[1], "licenseCode": lic,
                "creator": (m.get("creator") or "").strip(), "rightsHolder": (m.get("rightsHolder") or "").strip(),
                "publisher": (m.get("publisher") or "").strip(), "mediaSource": (m.get("source") or "").strip(),
                "title": (m.get("title") or "").strip(),
                "occurrenceKey": occ.get("key"), "basisOfRecord": occ.get("basisOfRecord") or "",
                "eventDate": occ.get("eventDate") or "", "year": occ.get("year"),
                "country": occ.get("country") or "", "stateProvince": occ.get("stateProvince") or "",
                "locality": occ.get("locality") or "", "datasetKey": occ.get("datasetKey") or "",
                "institutionCode": occ.get("institutionCode") or "", "collectionCode": occ.get("collectionCode") or "",
                "recordedBy": occ.get("recordedBy") or "", "identifiedBy": occ.get("identifiedBy") or "",
                "references": occ.get("references") or f"https://www.gbif.org/occurrence/{occ.get('key')}",
                "scientificName": occ.get("scientificName") or "", "species": occ.get("species") or "",
                "scope": "global",
            })
    return out, raw


def rank(c: dict) -> tuple:
    host = 0 if c["host"] == GOOD_HOSTS[0] else 1 if c["host"] in GOOD_HOSTS[1:] else 2
    basis = BASIS_RANK.get(c["basisOfRecord"], 5)
    inat = 0 if c["datasetKey"] == INAT_DATASET else 1
    dated = 0 if c["eventDate"] else 1
    return (host, basis, inat, dated, -(c["year"] or 0), c["url"])


PROBE_TIMEOUT = 45.0


def probe(url: str) -> dict:
    for use_range in (True, False):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*"})
        if use_range:
            req.add_header("Range", "bytes=0-2047")
        try:
            with urllib.request.urlopen(req, timeout=PROBE_TIMEOUT) as resp:
                ctype = resp.headers.get("Content-Type", "")
                body = resp.read(2048)
                ok = resp.status in (200, 206) and ctype.lower().startswith("image/") and bool(body)
                return {"ok": ok, "status": resp.status, "contentType": ctype,
                        "contentLength": resp.headers.get("Content-Length", "")}
        except urllib.error.HTTPError as exc:
            if exc.code == 416 and use_range:
                continue
            return {"ok": False, "status": exc.code, "contentType": "", "contentLength": ""}
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "status": 0, "contentType": "", "contentLength": "", "error": repr(exc)[:120]}
    return {"ok": False, "status": 0, "contentType": "", "contentLength": "", "error": "range"}


def load_bulk() -> tuple[dict, dict]:
    """species key -> Bangladesh record summary, and name -> key, from the bulk passes."""
    by_key: dict[str, dict] = {}
    for path in bulk_paths():
        data = read_json(path)
        if data.get("version") != 2:        # written before media licences were read correctly
            continue
        for key, a in (data.get("species") or {}).items():
            row = by_key.setdefault(key, {"name": a.get("name") or "", "media": []})
            row["media"] += a.get("media") or []
    by_name = {a["name"]: k for k, a in by_key.items() if a.get("name")}
    return by_key, by_name


def process(entry: dict, bulk: dict, by_name: dict) -> tuple[str, dict]:
    m = usable_match(match(entry), entry.get("group", ""))
    if not m:
        for syn in entry.get("synonyms") or []:
            m = usable_match(match({**entry, "name": syn}), entry.get("group", ""))
            if m:
                m["viaSynonym"] = syn
                break
    row: dict = {"key": entry["key"], "name": entry["name"], "match": m, "candidates": []}
    if not m:
        return entry["key"], row
    bd: list[dict] = []
    summary = bulk.get(str(m["taxonKey"])) or bulk.get(by_name.get(m.get("canonicalName") or "", ""))
    if summary:
        bd = sorted(summary.get("media") or [], key=rank)
    glob: list[dict] = []
    raw = {}
    if not bd:
        glob, raw["inat"] = candidates(m["taxonKey"], INAT_DATASET)
        if not glob:
            glob, raw["any"] = candidates(m["taxonKey"])
        glob = sorted(glob, key=rank)
    row["candidates"] = bd[:3] + glob[:3]
    if raw:
        row["search"] = raw
    return entry["key"], row


def free_licence(c: dict) -> bool:
    """CC0 or CC BY (any version) — the licences the project decided to use."""
    lic = (c.get("license") or "").upper()
    return lic == "CC0" or (lic.startswith("CC BY") and not any(x in lic for x in ("SA", "NC", "ND")))


def probed(row: dict | None) -> bool:
    cands = (row or {}).get("candidates") or []
    return bool(cands) and all("ok" in c for c in cands)


def process_bulk(entry: dict, bulk: dict, by_name: dict, old: dict | None) -> tuple[str, dict]:
    """No GBIF request: only the Bangladesh images the bulk passes already collected."""
    row = dict(old) if old else {"key": entry["key"], "name": entry["name"], "match": None, "candidates": []}
    bd: list[dict] = []
    seen: set[str] = set()
    for nm in [entry["name"]] + list(entry.get("synonyms") or []):
        key = by_name.get(nm)
        for c in sorted((bulk.get(key) or {}).get("media") or [], key=rank):
            if free_licence(c) and c["orig"] not in seen:
                seen.add(c["orig"])
                bd.append(c)
        if bd:
            if not row.get("match"):
                row["match"] = {"taxonKey": int(key) if str(key).isdigit() else key, "canonicalName": nm,
                                "matchType": "BULK", "viaSynonym": nm if nm != entry["name"] else None}
            break
    row["candidates"] = (bd[:2] + [c for c in (row.get("candidates") or []) if c.get("orig") not in seen])[:4]
    return entry["key"], row


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    ap.add_argument("--job", required=True)
    ap.add_argument("--shard", help="i/n — process every n-th entry starting at i")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--sample", type=int, help="evenly spaced sample of this size (trial runs)")
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--group", choices=["plants", "insects"], help="only this group (default: both)")
    ap.add_argument("--gap", type=float, default=1.0,
                    help="seconds between requests; a 429 still makes the script back off further")
    ap.add_argument("--bulk-only", action="store_true",
                    help="no GBIF requests: only the Bangladesh images already in the bulk passes")
    ap.add_argument("--seed-from", help="job whose media.json is merged into this one (same sharding)")
    ap.add_argument("--probe-workers", type=int, default=10)
    ap.add_argument("--retry-failed", action="store_true",
                    help="probe again the candidates that failed before (a new request variant, say)")
    ap.add_argument("--probe-timeout", type=float, default=45)
    args = ap.parse_args()
    global PROBE_TIMEOUT
    PROBE_TIMEOUT = args.probe_timeout
    pacer.base = pacer.gap = max(0.1, args.gap)
    entries = [e for e in read_json(args.input) if not e.get("image")]
    if args.group:
        entries = [e for e in entries if (e.get("group") == "insects") == (args.group == "insects")]
    if args.sample:
        step = max(1, len(entries) // args.sample)
        entries = entries[::step][:args.sample]
    entries = shard(entries, args.shard, args.limit)
    bulk, by_name = load_bulk()
    out_path = os.path.join(out_dir(args.job), "media.json")
    out: dict[str, dict] = read_json(out_path) if os.path.exists(out_path) else {}
    if args.seed_from and not out:
        seed_path = os.path.join(out_dir(args.seed_from), "media.json")
        if os.path.exists(seed_path):
            out = read_json(seed_path)
    if args.bulk_only:
        todo_entries = [e for e in entries if not probed(out.get(e["key"]))]
        work = lambda e: process_bulk(e, bulk, by_name, out.get(e["key"]))  # noqa: E731
    else:
        todo_entries = [e for e in entries if e["key"] not in out]
        work = lambda e: process(e, bulk, by_name)  # noqa: E731
    log("species without image:", len(entries), "; already done:", len(out), "; to do:", len(todo_entries),
        "; Bangladesh records loaded for", len(bulk), "species")
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for i, (key, row) in enumerate(pool.map(work, todo_entries), 1):
            out[key] = row
            if i % 25 == 0:
                write_json(out_path, out)
                log("checkpoint", i, "of", len(todo_entries))
    # probe the image URLs (at most three per species)
    if args.bulk_only:
        todo = sorted({c["url"] for row in out.values() for c in row["candidates"]
                       if ("ok" not in c or (args.retry_failed and not c["ok"])) and free_licence(c)})
    else:
        todo = sorted({c["url"] for row in out.values() for c in row["candidates"][:3] if "ok" not in c})
    log("probing", len(todo), "image URLs")
    with ThreadPoolExecutor(max_workers=args.probe_workers) as pool:
        for url, res in zip(todo, pool.map(probe, todo)):
            for row in out.values():
                for c in row["candidates"]:
                    if c["url"] == url:
                        c.update(res)
    stats = {"species": len(out), "matched": 0, "with_bd": 0, "global_only": 0, "none": 0, "ok": 0,
             "licenses": {}, "hosts": {}, "specimen_only": 0}
    for row in out.values():
        if row["match"]:
            stats["matched"] += 1
        cands = row["candidates"]
        if any(c["scope"] == "BD" for c in cands):
            stats["with_bd"] += 1
        elif cands:
            stats["global_only"] += 1
        else:
            stats["none"] += 1
        good = [c for c in cands if c.get("ok")]
        if good:
            stats["ok"] += 1
            if all(c["basisOfRecord"] == "PRESERVED_SPECIMEN" for c in good):
                stats["specimen_only"] += 1
        for c in cands:
            stats["licenses"][c["license"]] = stats["licenses"].get(c["license"], 0) + 1
            stats["hosts"][c["host"]] = stats["hosts"].get(c["host"], 0) + 1
    write_json(out_path, out)
    log("saved", len(out), "records", stats, "; requests", STATS["requests"], "throttled", STATS["throttled"])


if __name__ == "__main__":
    main()
