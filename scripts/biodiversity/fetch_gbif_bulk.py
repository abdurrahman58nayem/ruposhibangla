#!/usr/bin/env python3
"""Bangladesh occurrence evidence and freely licensed images for a whole group, in one pass.

Input : biodiversity-work/in/fetch-species.json   (species that still need an image)
Output: biodiversity-work/out/<job>/bulk.json

GBIF's occurrence search is rate limited far more strictly than the rest of the API, so
instead of one query per species this script pages through every Bangladesh record of the
group (kingdom Plantae / class Insecta) and aggregates what the checklist needs:

  * per species: number of records, months, years, districts (stateProvince), basis of
    record, localities, herbaria / collections and recorders;
  * photographs of the species taken in Bangladesh that are free to reuse (CC0, CC BY,
    CC BY-SA), for the species that have no usable Wikimedia Commons image.

A query with more than 100,000 records cannot be paged (GBIF caps the offset), so such a
query is split — first by dataset, then by year — and the result is checkpointed after
every split, so a job that is cut short can be resumed with the same arguments.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlsplit

sys.path.insert(0, os.path.dirname(__file__))
from common import STATS, get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
COUNTRY = "BD"
GROUPS = {"plants": {"kingdomKey": 6}, "insects": {"classKey": 216}}
BASIS = {
    "human": ["HUMAN_OBSERVATION"],
    "other": ["OBSERVATION", "MACHINE_OBSERVATION", "MATERIAL_SAMPLE", "PRESERVED_SPECIMEN",
              "FOSSIL_SPECIMEN", "LIVING_SPECIMEN", "MATERIAL_CITATION", "OCCURRENCE"],
}
INAT_DATASET = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"
LICENSES = {
    "CC0_1_0": ("CC0", "https://creativecommons.org/publicdomain/zero/1.0/"),
    "CC_BY_4_0": ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
    "CC_BY_SA_4_0": ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
}
RASTER_EXT = (".jpg", ".jpeg", ".png", ".webp")
RASTER_FMT = ("image/jpeg", "image/png", "image/webp")
BASIS_RANK = {"HUMAN_OBSERVATION": 0, "LIVING_SPECIMEN": 1, "OCCURRENCE": 2, "OBSERVATION": 2,
              "MACHINE_OBSERVATION": 2, "MATERIAL_SAMPLE": 3, "PRESERVED_SPECIMEN": 4}
GOOD_HOSTS = ("inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org", "api.gbif.org")
INAT_ORIGINAL = re.compile(r"^(https://inaturalist-open-data\.s3\.amazonaws\.com/photos/\d+/)original\.(jpe?g|png)$", re.I)

PAGE = 300
MAX_RECORDS = 99000          # GBIF refuses offset + limit beyond 100,000
FACET_LIMIT = 300
KEEP_MEDIA = 6
TRIM = {"localities": 8, "recordedBy": 5, "identifiedBy": 5, "institutions": 6, "datasets": 6}
COUNTED = ("months", "years", "states", "basis", "localities", "institutions", "datasets", "recordedBy", "identifiedBy")

_lock = threading.Lock()
_last = 0.0
PACE = 1.0                   # seconds between requests (all threads)


def get(url: str, params: dict | None = None, retries: int = 4):
    """One request, never faster than PACE across threads."""
    global _last
    with _lock:
        wait = _last + PACE - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _last = time.monotonic()
    status, _, data = get_json(url, params, retries=retries, timeout=180)
    return status, data


def search(query: dict, **extra):
    status, data = get(f"{API}/occurrence/search", {**query, **extra})
    if status != 200 or data is None:
        raise RuntimeError(f"occurrence search failed ({status}) for {query} {extra}")
    return data


def count(query: dict) -> int:
    return int(search(query, limit=0).get("count", 0))


def facet(query: dict, field: str) -> dict[str, int]:
    data = search(query, facet=field, facetLimit=FACET_LIMIT, limit=0)
    out: dict[str, int] = {}
    for f in data.get("facets") or []:
        for b in f.get("counts") or []:
            out[str(b.get("name"))] = int(b.get("count", 0))
    return out


def plan(query: dict, total: int, depth: int = 0) -> list[tuple[dict, int]]:
    """Split a query until every part fits into the offset window."""
    if total <= MAX_RECORDS:
        return [(query, total)]
    if depth == 0:
        parts = facet(query, "datasetKey")
        if len(parts) > 1:
            leaves: list[tuple[dict, int]] = []
            seen = 0
            for ds, n in sorted(parts.items(), key=lambda kv: -kv[1]):
                seen += n
                leaves += plan({**query, "datasetKey": ds}, n, depth + 1)
            if total - seen > 0:
                leaves.append((query, total - seen))  # records the facet does not list
            return leaves
    if depth <= 2:
        years = facet(query, "year")
        if years:
            log("  split by year:", len(years), "years,", total - sum(years.values()), "records without a year")
            return [({**query, "year": y}, n) for y, n in sorted(years.items())]
    raise RuntimeError(f"cannot split query with {total} records: {query}")


def preferred_url(url: str) -> tuple[str, str]:
    """iNaturalist originals can be many megabytes; the 1024 px rendition is the sensible default."""
    m = INAT_ORIGINAL.match(url)
    if m:
        return m.group(1) + "large." + m.group(2), url
    return url, url


def bump(hist: dict, name, cap: int = 400) -> None:
    if name is None or name == "":
        return
    key = str(name)
    hist[key] = hist.get(key, 0) + 1


def media_rank(c: dict) -> tuple:
    host = 0 if c["host"] == GOOD_HOSTS[0] else 1 if c["host"] in GOOD_HOSTS[1:] else 2
    return (host, BASIS_RANK.get(c["basisOfRecord"], 5), 0 if c["datasetKey"] == INAT_DATASET else 1,
            0 if c["eventDate"] else 1, -(c["year"] or 0), c["url"])


def add_record(species: dict, occ: dict, need_media: set[str]) -> None:
    key = occ.get("speciesKey")
    if not key and occ.get("taxonRank") == "SPECIES":
        key = occ.get("taxonKey")
    if not key:
        return
    a = species.setdefault(str(key), {"name": occ.get("species") or "", "count": 0, "media": []})
    a["count"] += 1
    if not a["name"] and occ.get("species"):
        a["name"] = occ["species"]
    bump(a.setdefault("months", {}), occ.get("month"))
    bump(a.setdefault("years", {}), occ.get("year"))
    bump(a.setdefault("states", {}), (occ.get("stateProvince") or "").strip())
    bump(a.setdefault("basis", {}), occ.get("basisOfRecord"))
    bump(a.setdefault("localities", {}), (occ.get("locality") or "").strip())
    inst = " ".join(x for x in (occ.get("institutionCode"), occ.get("collectionCode")) if x)
    bump(a.setdefault("institutions", {}), inst.strip())
    bump(a.setdefault("datasets", {}), occ.get("datasetKey"))
    bump(a.setdefault("recordedBy", {}), (occ.get("recordedBy") or "").strip())
    bump(a.setdefault("identifiedBy", {}), (occ.get("identifiedBy") or "").strip())
    for field, value in (("minimumElevationInMeters", "elevMin"), ("maximumElevationInMeters", "elevMax")):
        v = occ.get(field)
        if isinstance(v, (int, float)):
            a[value] = min(a[value], v) if value in a else v
    if not need_media:
        return
    name = occ.get("species") or ""
    if name not in need_media:
        return
    seen = {c["orig"] for c in a["media"]}
    rec_license = (occ.get("license") or "").strip().upper()
    for m in occ.get("media") or []:
        if (m.get("type") or "").lower() != "stillimage":
            continue
        url = (m.get("identifier") or "").strip()
        lic = (m.get("license") or "").strip().upper() or rec_license
        if not url.startswith("https://") or lic not in LICENSES or url in seen:
            continue
        fmt = (m.get("format") or "").lower()
        if fmt not in RASTER_FMT and not urlsplit(url).path.lower().endswith(RASTER_EXT):
            continue
        use, orig = preferred_url(url)
        seen.add(url)
        a["media"].append({
            "url": use, "orig": orig, "host": urlsplit(use).hostname or "",
            "license": LICENSES[lic][0], "licenseUrl": LICENSES[lic][1], "licenseCode": lic,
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
            "scientificName": occ.get("scientificName") or "", "species": name, "scope": "BD",
        })
    if len(a["media"]) > 2 * KEEP_MEDIA:
        a["media"] = sorted(a["media"], key=media_rank)[:KEEP_MEDIA]


def tidy(species: dict) -> None:
    for a in species.values():
        a["media"] = sorted(a["media"], key=media_rank)[:KEEP_MEDIA]
        for field, cap in TRIM.items():
            hist = a.get(field) or {}
            a[field] = dict(sorted(hist.items(), key=lambda kv: (-kv[1], kv[0]))[:cap])
        a["months"] = {k: a["months"][k] for k in sorted(a.get("months") or {}, key=lambda x: int(x))}
        a["years"] = dict(sorted((a.get("years") or {}).items(), key=lambda kv: int(kv[0])))
        if a["years"]:
            a["firstYear"] = int(next(iter(a["years"])))
            a["lastYear"] = int(next(reversed(a["years"])))
        else:
            a.pop("firstYear", None)
            a.pop("lastYear", None)


def leaf_key(query: dict) -> str:
    return " ".join(f"{k}={v}" for k, v in sorted(query.items()) if k not in ("limit", "offset"))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--group", required=True, choices=sorted(GROUPS))
    ap.add_argument("--job", required=True)
    ap.add_argument("--basis", choices=sorted(BASIS), help="only observations by people / everything else")
    ap.add_argument("--years", help="A-B — only records from this year range")
    ap.add_argument("--limit-pages", type=int, help="stop after this many pages (trial run)")
    ap.add_argument("--workers", type=int, default=2)
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    args = ap.parse_args()

    need_media: set[str] = set()
    if os.path.exists(args.input):
        for e in read_json(args.input):
            if not e.get("image"):
                need_media.add(e["name"])
                need_media.update(e.get("synonyms") or [])

    query: dict = {"country": COUNTRY, **GROUPS[args.group]}
    if args.basis:
        query["basisOfRecord"] = BASIS[args.basis]
    if args.years:
        query["year"] = args.years
    out_path = os.path.join(out_dir(args.job), "bulk.json")
    state = {"group": args.group, "query": {k: v for k, v in query.items()}, "records": 0, "pages": 0,
             "species": {}, "done": []}
    if os.path.exists(out_path):
        old = read_json(out_path)
        if old.get("query") == state["query"]:
            state.update({k: old.get(k) for k in ("records", "pages", "species", "done")})
            log("resuming:", len(state["done"]), "parts done,", state["records"], "records")
    total = count(query)
    if args.basis:
        # make sure the two basis passes together cover every record of the group
        everything = count({k: v for k, v in query.items() if k not in ("basisOfRecord", "year")})
        human = count({**{k: v for k, v in query.items() if k != "year"}, "basisOfRecord": BASIS["human"]})
        other = everything - human
        log("group total", everything, "= observations by people", human, "+ other", other,
            "; this job covers", total)
    leaves = plan(query, total)
    log(args.group, args.basis or "all", args.years or "", "records", total, "parts", len(leaves),
        "species needing images", len(need_media))

    todo = [(q, n) for q, n in leaves if leaf_key(q) not in set(state["done"])]
    pages_left = [args.limit_pages]
    plock = threading.Lock()

    def run(leaf: tuple[dict, int]) -> tuple[str, int, int, bool]:
        q, n = leaf
        offset, got, pages, complete = 0, 0, 0, True
        while offset < n and offset < MAX_RECORDS:
            with plock:
                if pages_left[0] is not None:
                    if pages_left[0] <= 0:
                        complete = False
                        break
                    pages_left[0] -= 1
            data = search(q, limit=PAGE, offset=offset)
            results = data.get("results") or []
            for occ in results:
                add_record(state["species"], occ, need_media)
            got += len(results)
            pages += 1
            offset += len(results) or PAGE
            if data.get("endOfRecords") or not results:
                break
        return leaf_key(q), got, pages, complete

    def save() -> None:
        tidy(state["species"])
        write_json(out_path, state)

    failed = 0
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = [pool.submit(run, leaf) for leaf in todo]
        for fut in as_completed(futures):
            try:
                key, got, pages, complete = fut.result()
            except Exception as exc:  # noqa: BLE001
                failed += 1
                log("part failed:", repr(exc)[:300])
                continue
            state["records"] += got
            state["pages"] += pages
            if complete:
                state["done"].append(key)
            save()
    save()
    with_media = sum(1 for a in state["species"].values() if a["media"])
    log("saved", len(state["species"]), "species;", state["records"], "records in", state["pages"], "pages;",
        with_media, "species with free Bangladesh images; failed parts", failed,
        "; requests", STATS["requests"], "throttled", STATS["throttled"],
        "retry-after", sorted(set(STATS["retry_after"])))
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
