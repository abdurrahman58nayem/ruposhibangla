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
import json
import os
import re
import sys
import threading
import time
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlsplit

sys.path.insert(0, os.path.dirname(__file__))
from common import STATS, license_code, license_info, log, out_dir, pacer, paced_get, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
COUNTRY = "BD"
GROUPS = {"plants": {"kingdomKey": 6}, "insects": {"classKey": 216}}
BASIS = {
    "human": ["HUMAN_OBSERVATION"],
    "other": ["OBSERVATION", "MACHINE_OBSERVATION", "MATERIAL_SAMPLE", "PRESERVED_SPECIMEN",
              "FOSSIL_SPECIMEN", "LIVING_SPECIMEN", "MATERIAL_CITATION", "OCCURRENCE"],
}
INAT_DATASET = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"
RASTER_EXT = (".jpg", ".jpeg", ".png", ".webp")
RASTER_FMT = ("image/jpeg", "image/png", "image/webp")
BASIS_RANK = {"HUMAN_OBSERVATION": 0, "LIVING_SPECIMEN": 1, "OCCURRENCE": 2, "OBSERVATION": 2,
              "MACHINE_OBSERVATION": 2, "MATERIAL_SAMPLE": 3, "PRESERVED_SPECIMEN": 4}
GOOD_HOSTS = ("inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org", "api.gbif.org")
INAT_ORIGINAL = re.compile(r"^(https://inaturalist-open-data\.s3\.amazonaws\.com/photos/\d+/)original\.(jpe?g|png)$", re.I)

PAGE = 300
SOFT = {"year": 12000, "dataset": 2000}     # a part larger than this is split (by year / by dataset)
# --by-dataset splits a large part by each of these in turn (a facet never lists a record
# that has no value for its field; such records go to one part that pages with a skip list)
SPLIT_FIELDS = ["datasetKey", "basisOfRecord", "familyKey", "genusKey", "speciesKey", "stateProvince"]
FACET_PAGE = 1000            # GBIF's limit for a facet
MAX_RECORDS = 99000          # GBIF refuses offset + limit beyond 100,000
FACET_LIMIT = 300
KEEP_MEDIA = 6
TRIM = {"localities": 8, "recordedBy": 5, "identifiedBy": 5, "institutions": 6, "datasets": 6}
COUNTED = ("months", "years", "states", "basis", "localities", "institutions", "datasets", "recordedBy", "identifiedBy")

get = paced_get


def search(query: dict, **extra):
    status, data = get(f"{API}/occurrence/search", {**query, **extra})
    if status != 200 or data is None:
        raise RuntimeError(f"occurrence search failed ({status}) for {query} {extra}")
    return data


def count(query: dict) -> int:
    return int(search(query, limit=0).get("count", 0))


def facet(query: dict, field: str, limit: int | None = None, offset: int = 0) -> dict[str, int]:
    extra = {"facet": field, "facetLimit": FACET_LIMIT if limit is None else limit, "limit": 0}
    if offset:
        extra["facetOffset"] = offset
    data = search(query, **extra)
    out: dict[str, int] = {}
    for f in data.get("facets") or []:
        for b in f.get("counts") or []:
            out[str(b.get("name"))] = int(b.get("count", 0))
    return out


def facet_all(query: dict, field: str) -> dict[str, int]:
    """Every value of a facet, read page by page (a facet shows at most FACET_PAGE values at a time)."""
    out: dict[str, int] = {}
    offset = 0
    page = FACET_PAGE
    while True:
        try:
            part = facet(query, field, limit=page, offset=offset)
        except RuntimeError:
            if page > FACET_LIMIT:
                page = FACET_LIMIT          # the API refused the larger page
                continue
            if offset:
                break                       # the API does not page facets: keep the values we have
            raise
        fresh = {k: v for k, v in part.items() if k not in out}
        out.update(fresh)
        if len(part) < page or not fresh:
            return out
        offset += page


def plan(query: dict, total: int, depth: int = 0, skip: dict | None = None,
         dropped: list[int] | None = None, span: int | None = None,
         mode: str = "") -> list[tuple[dict, int, dict]]:
    """Split a query until every part fits into the offset window.

    A part is (query, count, skip); `skip` lists the records the part must ignore because
    another part already covers them. `total` is the number of records the part keeps and
    `span` the number it has to page through (larger when records are skipped). Records
    that cannot be reached are counted in `dropped` and logged instead of failing the job.

    `mode` splits a large part before it is paged, because deep offsets are slow:
    "year" takes one part per year (records without a year are then not covered),
    "dataset" one part per dataset, then per family, genus and species inside a dataset
    that is still large (every record is kept).
    """
    skip = skip or {}
    dropped = dropped if dropped is not None else []
    span = total if span is None else span
    soft = SOFT.get(mode)
    if mode == "dataset" and soft is not None and span > soft:
        for field in SPLIT_FIELDS:
            if field in query and not isinstance(query[field], (list, tuple)):
                continue        # the part is already limited to one value of this field
            parts = facet_all(query, field)
            if len(parts) <= 1:
                continue
            leaves: list[tuple[dict, int, dict]] = []
            seen = 0
            for value, n in sorted(parts.items(), key=lambda kv: -kv[1]):
                seen += n
                leaves += plan({**query, field: value}, n, depth + 1, skip, dropped, span=n, mode=mode)
            rest = total - seen
            if rest > 0:
                # records without a value for this field: page the part and skip the listed ones
                # (only while that is shallow — a skip list means paging through the whole part)
                if span <= soft:
                    leaves.append((query, rest, {**skip, field: set(parts)}))
                else:
                    log(f"  {rest} records without a {field} are not covered")
                    dropped.append(rest)
            log(f"  split by {field}: {len(parts)} values, {len(leaves)} parts")
            return leaves
    if span <= MAX_RECORDS:
        return [(query, total, skip)]
    if depth == 0:
        parts = facet(query, "datasetKey")
        if len(parts) > 1:
            leaves: list[tuple[dict, int, dict]] = []
            seen = 0
            for ds, n in sorted(parts.items(), key=lambda kv: -kv[1]):
                seen += n
                leaves += plan({**query, "datasetKey": ds}, n, depth + 1, skip, dropped)
            rest = total - seen
            if rest > 0:
                # datasets beyond the facet limit: page the same query and skip the listed ones
                log(f"  {rest} records in datasets beyond the facet limit — fetched with a skip list")
                leaves += plan(query, rest, depth + 1, {**skip, "datasetKey": set(parts)}, dropped, span=total)
            return leaves
    if depth <= 2:
        years = {y: n for y, n in facet(query, "year").items() if y.isdigit()}
        if years:
            without = span - sum(years.values())
            log("  split by year:", len(years), "years,", without, "records without a year")
            leaves = [({**query, "year": y}, n, skip) for y, n in sorted(years.items())]
            if without > 0:
                log(f"  {without} records without a year are not covered")
                dropped.append(without)
            return leaves
    log(f"  cannot split {total} records: {query} — not covered")
    dropped.append(total)
    return []


def skip_record(occ: dict, skip: dict) -> bool:
    """True when another part already covers the record (`skip` maps a field to the values it covers)."""
    for field, values in skip.items():
        v = occ.get(field)
        if v is None:
            continue
        if values is True or str(v) in values:
            return True
    return False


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
    rec_license = license_code(occ.get("license") or "")
    for m in occ.get("media") or []:
        if (m.get("type") or "").lower() != "stillimage":
            continue
        url = (m.get("identifier") or "").strip()
        lic = license_code(m.get("license") or "") or rec_license
        info = license_info(lic)
        if not url.startswith("https://") or not info or url in seen:
            continue
        fmt = (m.get("format") or "").lower()
        if fmt not in RASTER_FMT and not urlsplit(url).path.lower().endswith(RASTER_EXT):
            continue
        use, orig = preferred_url(url)
        seen.add(url)
        a["media"].append({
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


def leaf_key(query: dict, skip: dict | None = None) -> str:
    key = " ".join(f"{k}={v}" for k, v in sorted(query.items()) if k not in ("limit", "offset"))
    if skip:
        key += " skip=" + json.dumps({k: (sorted(v) if isinstance(v, set) else v) for k, v in sorted(skip.items())})
    return key


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--group", required=True, choices=sorted(GROUPS))
    ap.add_argument("--job", required=True)
    ap.add_argument("--basis", choices=sorted(BASIS), help="only observations by people / everything else")
    ap.add_argument("--years", help="A-B — only records from this year range")
    ap.add_argument("--by-year", action="store_true",
                    help="one part per year (shallow offsets); records without a year are not covered")
    ap.add_argument("--by-dataset", action="store_true",
                    help="split by dataset, basis, family, genus, species and state (shallow offsets); keeps every record")
    ap.add_argument("--media-only", action="store_true",
                    help="only records with a still image: far fewer records, but the counts are not the species totals")
    ap.add_argument("--limit-pages", type=int, help="stop after this many pages (trial run)")
    ap.add_argument("--workers", type=int, default=1, help="parallel parts")
    ap.add_argument("--gap", type=float, default=1.0,
                    help="seconds between requests; a 429 still makes the script back off further")
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    args = ap.parse_args()

    pacer.base = pacer.gap = max(0.1, args.gap)
    need_media: set[str] = set()
    if os.path.exists(args.input):
        for e in read_json(args.input):
            if not e.get("image"):
                need_media.add(e["name"])
                need_media.update(e.get("synonyms") or [])

    base: dict = {"country": COUNTRY, **GROUPS[args.group]}
    if args.basis:
        base["basisOfRecord"] = BASIS[args.basis]
    if args.media_only:
        base["mediaType"] = "StillImage"
    out_path = os.path.join(out_dir(args.job), "bulk.json")
    mode = "dataset" if args.by_dataset else "year" if args.by_year else ""
    state = {"group": args.group, "version": 2,
             "query": {"base": base, "years": args.years or "", "mode": mode,
                       "mediaOnly": bool(args.media_only)},
             "records": 0, "pages": 0, "species": {}, "done": []}
    if os.path.exists(out_path):
        old = read_json(out_path)
        if old.get("query") == state["query"] and old.get("version") == state["version"]:
            state.update({k: old.get(k) for k in ("records", "pages", "species", "done")})
            log("resuming:", len(state["done"]), "parts done,", state["records"], "records")

    dropped: list[int] = []
    leaves: list[tuple[dict, int, dict]] | None = None
    query = dict(base)
    if args.years:
        query["year"] = args.years.replace("-", ",")      # GBIF range syntax: 1800,2019
    try:
        total = count(query)
    except RuntimeError as exc:
        if not args.years:
            raise
        log("year range rejected:", str(exc)[:160], "— using single years")
        first, last = (int(x) for x in args.years.split("-"))
        years = facet(base, "year")
        leaves = [({**base, "year": y}, n, {}) for y, n in sorted(years.items())
                  if y.isdigit() and first <= int(y) <= last]
        total = sum(n for _, n, _ in leaves)
    if args.basis:
        # make sure the two basis passes together cover every record of the group
        everything = count({"country": COUNTRY, **GROUPS[args.group]})
        human = count({**base, "basisOfRecord": BASIS["human"]})
        other = count({**base, "basisOfRecord": BASIS["other"]})
        log("group total", everything, "= observations by people", human, "+ other", other,
            "(the other list covers", other, "; unlisted", everything - human - other, ")")
    if leaves is None:
        leaves = plan(query, total, dropped=dropped, mode=mode)
    log(args.group, args.basis or "all", args.years or "", "records", total, "parts", len(leaves),
        "species needing images", len(need_media), "not covered", sum(dropped))

    done = set(state["done"])
    todo = [leaf for leaf in leaves if leaf_key(leaf[0], leaf[2]) not in done]
    pages_left = [args.limit_pages]
    plock = threading.Lock()
    alock = threading.Lock()      # the per-species summaries are shared by the workers

    def run(leaf: tuple[dict, int, dict]) -> tuple[str, int, int, bool]:
        q, n, skip = leaf
        offset, got, pages, complete = 0, 0, 0, True
        while offset < MAX_RECORDS:
            with plock:
                if pages_left[0] is not None:
                    if pages_left[0] <= 0:
                        complete = False
                        break
                    pages_left[0] -= 1
            data = search(q, limit=PAGE, offset=offset)
            results = data.get("results") or []
            for occ in results:
                if skip_record(occ, skip):
                    continue
                with alock:
                    add_record(state["species"], occ, need_media)
                got += 1
            pages += 1
            offset += len(results) or PAGE
            if pages % 20 == 0:
                log(f"  {leaf_key(q, skip)}: {offset}/{n}")
            if data.get("endOfRecords") or not results:
                break
        else:
            complete = False
            log("  part hit the offset limit:", leaf_key(q, skip))
        return leaf_key(q, skip), got, pages, complete

    def save() -> None:
        # the workers add to the summaries while this runs: hold the lock, or the
        # serialiser walks a dictionary that is changing under it
        with alock:
            tidy(state["species"])
            write_json(out_path, state)

    failed = 0
    last_save = [time.monotonic()]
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
            if time.monotonic() - last_save[0] > 20:      # a checkpoint every 20 s, not after every part
                save()
                last_save[0] = time.monotonic()
    done = set(state["done"])
    state["total"] = total
    state["dropped"] = sum(dropped)
    state["complete"] = not failed and not dropped and all(leaf_key(leaf[0], leaf[2]) in done for leaf in leaves)
    save()
    with_media = sum(1 for a in state["species"].values() if a["media"])
    log("saved", len(state["species"]), "species;", state["records"], "records in", state["pages"], "pages;",
        with_media, "species with free Bangladesh images; failed parts", failed,
        "; complete", state["complete"], "; not covered", state["dropped"],
        "; requests", STATS["requests"], "throttled", STATS["throttled"],
        "retry-after", sorted(set(STATS["retry_after"])))
    if failed:
        raise SystemExit(1)
    with open(os.path.join(out_dir(args.job), "DONE"), "w", encoding="utf-8") as fh:
        fh.write(f"complete={state['complete']} records={state['records']} species={len(state['species'])}\n")


if __name__ == "__main__":
    main()
