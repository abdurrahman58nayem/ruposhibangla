#!/usr/bin/env python3
"""Commons photographs for species that have no Wikidata lead image: title and category search.

Input : JSON list of {"key": str, "name": "<binomial>", "synonyms": ["<binomial>", ...]}
Output: biodiversity-work/out/<job>/commons.json  ({key: {"key", "name", "matched", "source", "candidates": [...]}})

`fetch_wikimedia.py` only finds a Commons photo through Wikidata (P18) or the taxon's
Commons category (P373). Many files are titled with the scientific name but belong to
neither, so this job searches the File namespace for the name itself and, when that finds
nothing, the category named exactly after the species (files of other species in the
category are left out). What the same licence and file-type rules accept is kept: CC0 /
public domain / CC BY / CC BY-SA raster files — never NC or ND, never maps, diagrams,
drawings or specimens.

The job is resumable: species already in the output file are skipped (use --redo to refetch).
"""
from __future__ import annotations

import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402
from fetch_wikimedia import bad_file, category_files, image_info, rank_files  # noqa: E402

COMMONS = "https://commons.wikimedia.org/w/api.php"
CHUNK = 20
MAX_SYNONYMS = 3


def search(name: str, namespace: int, limit: int, delay: float) -> list[str]:
    status, _, data = get_json(COMMONS, {
        "action": "query", "format": "json", "list": "search", "srsearch": f'intitle:"{name}"',
        "srnamespace": namespace, "srlimit": limit,
    }, delay=delay, retries=3)
    if status != 200 or not data:
        log("search failed", name, namespace, status)
        return []
    return [hit["title"].replace(" ", "_") for hit in (data.get("query") or {}).get("search", [])]


def title_files(name: str, limit: int, delay: float) -> list[str]:
    """Files whose title contains the name (a different taxon — a variety, a hybrid with
    the species — is not this species)."""
    genus, _, epithet = name.partition(" ")
    epithet = epithet.replace("×", "").strip()
    infraspecific = re.compile(r"%s\s+(?:var\.|subsp\.|ssp\.|f\.|×|x\s)" % re.escape(name), re.I)
    files = []
    for f in search(name, 6, limit, delay):
        title = f.replace("_", " ")
        if bad_file(f) or infraspecific.search(title):
            continue
        if epithet and epithet.lower() not in title.lower():
            continue
        files.append(f)
    return rank_files(name, files)[:4]


def category_of(name: str, delay: float) -> list[str]:
    """Files from the category named exactly after the species."""
    files: list[str] = []
    for title in search(name, 14, 5, delay):
        category = title.split(":", 1)[1].replace("_", " ")
        if category.lower() != name.lower():
            continue
        genus, _, epithet = name.partition(" ")
        epithet = epithet.replace("×", "").strip().lower()
        for f in category_files(category):
            if not bad_file(f) and epithet and epithet in f.replace("_", " ").lower():
                files.append(f)
    return rank_files(name, files)[:4]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, action="append", help="JSON list of species (repeatable)")
    ap.add_argument("--job", required=True)
    ap.add_argument("--delay", type=float, default=0.3)
    ap.add_argument("--limit", type=int, default=10, help="search hits examined per name")
    ap.add_argument("--max", type=int, default=0)
    ap.add_argument("--redo", action="store_true")
    args = ap.parse_args()

    entries: list[dict] = []
    for path in args.input:
        entries += read_json(path)
    seen: set[str] = set()
    entries = [e for e in entries if not (e["key"] in seen or seen.add(e["key"]))]
    out_path = os.path.join(out_dir(args.job), "commons.json")
    out: dict[str, dict] = {} if args.redo or not os.path.exists(out_path) else read_json(out_path)
    todo = [e for e in entries if e["key"] not in out]
    if args.max:
        todo = todo[:args.max]
    log("species", len(entries), "already done", len(out), "to do", len(todo))

    done = 0
    for start in range(0, len(todo), CHUNK):
        chunk = todo[start:start + CHUNK]
        picks: dict[str, tuple[str, str, list[str]]] = {}
        titles: list[str] = []
        for e in chunk:
            names = [e["name"]] + [s for s in e.get("synonyms") or [] if s != e["name"]][:MAX_SYNONYMS]
            for name in names:
                files = title_files(name, args.limit, args.delay)
                if files:
                    picks[e["key"]] = (name, "title", files)
                    break
            else:
                files = category_of(e["name"], args.delay)
                if files:
                    picks[e["key"]] = (e["name"], "category", files)
            if e["key"] in picks:
                titles += picks[e["key"]][2]
            else:
                out[e["key"]] = {"key": e["key"], "name": e["name"], "matched": "", "source": "", "candidates": []}
        images = image_info(sorted(set(titles))) if titles else {}
        for key, (name, source, files) in picks.items():
            e = next(x for x in chunk if x["key"] == key)
            out[key] = {"key": key, "name": e["name"], "matched": name, "source": source,
                        "candidates": [images[f] for f in files if f in images]}
        done += len(chunk)
        write_json(out_path, out)
        log(f"{done}/{len(todo)} done; with photo {sum(1 for v in out.values() if v.get('candidates'))}")
    write_json(out_path, out)
    log("saved", len(out), "species; with photo", sum(1 for v in out.values() if v.get("candidates")))


if __name__ == "__main__":
    main()
