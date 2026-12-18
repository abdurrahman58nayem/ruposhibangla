#!/usr/bin/env python3
"""Identity check of the Commons files that fetch_commons_search.py found.

Input : biodiversity-work/out/<job>/commons.json for every --from job
Output: biodiversity-work/out/<job>/verify.json
        {file title: {"cats": [names], "hidden": [names], "desc": str, "object": str,
                      "license": str, "artist": str, "credit": str}}

For every candidate file the Commons API is asked for the categories of the file (hidden ones
included: they name the licence and the source collection) and for the description written on
the file page. species_fields.py compares them with the species name to decide whether the file
really shows the species and whether it is a photograph, a specimen sheet or a drawing.

The job is resumable: files already in the output file are skipped (use --redo to refetch).
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402
from fetch_wikimedia import strip_html  # noqa: E402

COMMONS = "https://commons.wikimedia.org/w/api.php"
CHUNK = 25
META = "ImageDescription|ObjectName|Categories|LicenseShortName|Artist|Credit|UsageTerms"


def file_facts(titles: list[str], delay: float) -> dict[str, dict]:
    """categories, description and credit of every file title (one API query per 25 titles)."""
    out: dict[str, dict] = {}
    for i in range(0, len(titles), CHUNK):
        chunk = titles[i:i + CHUNK]
        cats: dict[str, list[str]] = {}
        hidden: dict[str, list[str]] = {}
        meta: dict[str, dict] = {}
        params = {"action": "query", "format": "json", "titles": "|".join(t.replace("_", " ") for t in chunk),
                  "prop": "categories|imageinfo", "cllimit": "max", "clprop": "hidden",
                  "iiprop": "extmetadata", "iiextmetadatafilter": META}
        cont: dict = {}
        for _ in range(8):
            status, _, data = get_json(COMMONS, {**params, **cont}, delay=delay, retries=4)
            if status != 200 or not data:
                log("query failed", chunk[:2], status)
                break
            for page in (data.get("query") or {}).get("pages", {}).values():
                title = page["title"].replace(" ", "_")
                for c in page.get("categories") or []:
                    name = c["title"].split(":", 1)[1] if ":" in c["title"] else c["title"]
                    (hidden if c.get("hidden") else cats).setdefault(title, []).append(name)
                infos = page.get("imageinfo") or []
                if infos:
                    m = infos[0].get("extmetadata") or {}
                    g = lambda k: strip_html((m.get(k) or {}).get("value", ""))
                    meta[title] = {"desc": g("ImageDescription")[:1500], "object": g("ObjectName")[:300],
                                   "license": g("LicenseShortName") or g("UsageTerms"),
                                   "artist": g("Artist")[:300], "credit": g("Credit")[:300]}
            cont = data.get("continue") or {}
            if not cont:
                break
        for t in chunk:
            if t in meta:
                out[t] = {"cats": sorted(set(cats.get(t, []))), "hidden": sorted(set(hidden.get(t, []))), **meta[t]}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="jobs", required=True, action="append", help="job whose commons.json is checked")
    ap.add_argument("--job", required=True)
    ap.add_argument("--delay", type=float, default=0.2)
    ap.add_argument("--redo", action="store_true")
    args = ap.parse_args()

    files: set[str] = set()
    for job in args.jobs:
        data = read_json(os.path.join(out_dir(job), "commons.json"))
        for row in data.values():
            files.update(c["file"] for c in row.get("candidates") or [])
    out_path = os.path.join(out_dir(args.job), "verify.json")
    out: dict[str, dict] = {} if args.redo or not os.path.exists(out_path) else read_json(out_path)
    todo = sorted(f for f in files if f not in out)
    log("files", len(files), "already done", len(out), "to do", len(todo))
    for i in range(0, len(todo), CHUNK):
        out.update(file_facts(todo[i:i + CHUNK], args.delay))
        write_json(out_path, out)
        log(f"{min(i + CHUNK, len(todo))}/{len(todo)} done; found {len(out)}")
    write_json(out_path, out)
    log("saved", len(out), "files")


if __name__ == "__main__":
    main()
