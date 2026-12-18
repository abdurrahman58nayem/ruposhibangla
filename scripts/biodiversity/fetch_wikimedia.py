#!/usr/bin/env python3
"""Bengali names, IUCN status and freely licensed Commons images for a list of taxa.

Input : JSON list of {"key": str, "name": "<binomial>", "synonyms": ["<binomial>", ...]}
Output: biodiversity-work/out/<job>/wikimedia.json  ({key: {...}})

For every taxon name the script
  1. finds its Wikidata item (taxon name P225, or taxon synonym P1420),
  2. reads the Bengali and English labels, bn/en Wikipedia titles, IUCN status (P141),
     lead images (P18) and Commons category (P373),
  3. asks the Commons API for the licence and author of each image (extmetadata) and keeps
     only CC0 / public domain / CC BY / CC BY-SA raster files — never NC or ND,
     never maps, diagrams or drawings,
  4. when no lead image is usable, picks a photograph from the taxon's Commons category.

Names without a Wikidata item simply come back without image and labels.
"""
from __future__ import annotations

import argparse
import html
import os
import re
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

SPARQL = "https://query.wikidata.org/sparql"
COMMONS = "https://commons.wikimedia.org/w/api.php"
BATCH = 80
STEPS = (20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840)
RASTER = ("image/jpeg", "image/png", "image/webp")

IUCN_CODES = {
    "least concern": "LC", "near threatened": "NT", "vulnerable": "VU", "endangered": "EN",
    "critically endangered": "CR", "data deficient": "DD", "extinct": "EX",
    "extinct in the wild": "EW", "not evaluated": "NE",
}
ALLOWED_LICENSE = re.compile(
    r"^(cc0|cc-by(?:-sa)?-\d(?:\.\d)?|cc-pd|pd(?:-[a-z0-9-]+)?|no-restrictions|public domain)$", re.I)
ALLOWED_SHORT = re.compile(r"^(cc0|cc by(?:-sa)? \d(?:\.\d)?|public domain|cc pd|pd\b|no restrictions)", re.I)
BAD_FILE = re.compile(
    r"(distribution|diagram|\bmap\b|\brange\b|\bchart\b|\bgraph\b|\bicon\b|\blogo\b|\bflag\b|coat[ _]of[ _]arms|\bstamp\b|"
    r"\bsignature\b|\bseal\b|\bbanner\b|\blocator\b|\bdrawing\b|\billustration\b|\bplate\b|\bfigure\b|\bsketch\b|\bengraving\b|"
    r"\blithograph\b|\bpainting\b|\.svg\b|\bspecimen\b|\bherbarium\b|\bholotype\b|\bisotype\b|\blectotype\b|\bsyntype\b|"
    r"\bparatype\b|line[ _]art|\banatomy\b|flower[ _]diagram)", re.I)


def bad_file(title: str) -> bool:
    """Does the file name say it is a map, drawing, specimen sheet…?

    Titles reach the filters with underscores for spaces ("Goodia_species_plate_3.jpg"),
    where `\b` does not see a word boundary — so the patterns are matched against the
    title with underscores turned back into spaces.
    """
    return bool(BAD_FILE.search(title.replace("_", " ")))


def sparql(query: str) -> list[dict]:
    status, _, data = get_json(SPARQL, {"query": query, "format": "json"},
                               accept="application/sparql-results+json", retries=4, timeout=120)
    if status != 200 or not data:
        raise RuntimeError(f"SPARQL failed ({status})")
    return data["results"]["bindings"]


def values(names: list[str]) -> str:
    return " ".join('"' + n.replace("\\", "\\\\").replace('"', '\\"') + '"' for n in names)


DETAILS = """
  OPTIONAL { ?item rdfs:label ?bn FILTER(LANG(?bn) = "bn") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?item wdt:P141 ?status . ?status rdfs:label ?statusLabel FILTER(LANG(?statusLabel) = "en") }
  OPTIONAL { ?item wdt:P373 ?cat }
  OPTIONAL { ?bnwiki schema:about ?item ; schema:isPartOf <https://bn.wikipedia.org/> }
  OPTIONAL { ?enwiki schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
"""


def blank() -> dict:
    return {"bn": "", "en": "", "images": [], "statusLabel": "", "cat": "", "bnwiki": "", "enwiki": ""}


def merge_rows(rows: list[dict]) -> dict[str, dict]:
    items: dict[str, dict] = {}
    for row in rows:
        qid = row["item"]["value"].rsplit("/", 1)[-1]
        rec = items.setdefault(qid, blank())
        for field in ("bn", "en", "statusLabel", "cat", "bnwiki", "enwiki"):
            if not rec[field] and field in row:
                rec[field] = row[field]["value"]
        if "image" in row and row["image"]["value"] not in rec["images"]:
            rec["images"].append(row["image"]["value"])
    return items


def details_for(qids: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for i in range(0, len(qids), BATCH):
        chunk = qids[i:i + BATCH]
        query = "SELECT ?item ?bn ?en ?image ?statusLabel ?cat ?bnwiki ?enwiki WHERE { VALUES ?item { %s } %s }" % (
            " ".join("wd:" + q for q in chunk), DETAILS)
        try:
            out.update(merge_rows(sparql(query)))
        except Exception as exc:
            log("details batch failed", chunk[:3], repr(exc))
    return out


def score(d: dict) -> tuple:
    return (bool(d["bn"]), bool(d["bnwiki"]), bool(d["images"]), bool(d["enwiki"]), bool(d["en"]))


def find_items(entries: list[dict]) -> dict[str, dict]:
    """key -> {"qid", "matchedAs", "wdName", **details}"""
    found: dict[str, dict] = {}
    by_name: dict[str, list[str]] = {}
    syn_map: dict[str, list[tuple[str, str]]] = {}
    for e in entries:
        by_name.setdefault(e["name"], []).append(e["key"])
        for syn in e.get("synonyms", []):
            syn_map.setdefault(syn, []).append((e["key"], e["name"]))
    names = sorted(by_name)
    by_qid: dict[str, dict[str, str]] = {}
    for i in range(0, len(names), BATCH):
        chunk = names[i:i + BATCH]
        query = "SELECT ?name ?item WHERE { VALUES ?name { %s } ?item wdt:P225 ?name . }" % values(chunk)
        try:
            for row in sparql(query):
                for key in by_name.get(row["name"]["value"], []):
                    by_qid.setdefault(key, {})[row["item"]["value"].rsplit("/", 1)[-1]] = "name"
        except Exception as exc:
            log("name batch failed", chunk[:3], repr(exc))
    syns = sorted(syn_map)
    syn_qids: dict[str, dict[str, str]] = {}
    for i in range(0, len(syns), BATCH):
        chunk = syns[i:i + BATCH]
        query = ("SELECT ?syn ?item ?name WHERE { VALUES ?syn { %s } ?item wdt:P1420 ?syn ; wdt:P225 ?name . }"
                 % values(chunk))
        try:
            for row in sparql(query):
                for key, _ in syn_map.get(row["syn"]["value"], []):
                    qid = row["item"]["value"].rsplit("/", 1)[-1]
                    syn_qids.setdefault(key, {})[qid] = row["name"]["value"]
        except Exception as exc:
            log("synonym batch failed", chunk[:3], repr(exc))
    qids = sorted({q for d in by_qid.values() for q in d} | {q for d in syn_qids.values() for q in d})
    log("distinct wikidata items", len(qids))
    details = details_for(qids)
    for key, exact in by_qid.items():
        best = max(exact, key=lambda q: score(details.get(q, blank())))
        found[key] = {"qid": best, "matchedAs": "name", "wdName": "", **details.get(best, blank())}
    for key, via_syn in syn_qids.items():
        if key in found:
            continue
        best = max(via_syn, key=lambda q: score(details.get(q, blank())))
        found[key] = {"qid": best, "matchedAs": "synonym", "wdName": via_syn[best], **details.get(best, blank())}
    return found


def strip_html(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def file_title(url: str) -> str:
    name = urllib.parse.unquote(url.split("?", 1)[0].rsplit("/", 1)[-1])
    return "File:" + name.replace(" ", "_")


def clean_url(url: str) -> str:
    """The Commons API appends tracking parameters; the site needs the bare file URL."""
    return (url or "").split("?", 1)[0]


def thumb_width(url: str) -> int | None:
    m = re.search(r"/(\d+)px-", url)
    return int(m.group(1)) if m else None


def image_info(titles: list[str]) -> dict[str, dict]:
    """title -> normalised image record (only freely licensed raster images)."""
    out: dict[str, dict] = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        status, _, data = get_json(COMMONS, {
            "action": "query", "format": "json", "titles": "|".join(chunk), "prop": "imageinfo",
            "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 960,
            "iiextmetadatafilter": "LicenseShortName|LicenseUrl|License|Artist|Credit|UsageTerms",
        }, delay=0.15, retries=4)
        if status != 200 or not data:
            log("imageinfo failed", chunk[:2], status)
            continue
        for page in (data.get("query") or {}).get("pages", {}).values():
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            meta = info.get("extmetadata") or {}
            g = lambda k: strip_html((meta.get(k) or {}).get("value", ""))
            lic, short = g("License"), g("LicenseShortName")
            ok = bool(ALLOWED_LICENSE.match(lic)) or (not lic and bool(ALLOWED_SHORT.match(short)))
            if ok and re.search(r"\b(nc|nd)\b|non-?commercial|no ?deriv", short, re.I):
                ok = False
            mime = info.get("mime", "")
            if not ok or mime not in RASTER:
                continue
            width = int(info.get("width") or 0)
            url, thumb = clean_url(info.get("url", "")), clean_url(info.get("thumburl", ""))
            use = url
            if width > 960 and thumb and "/thumb/" in thumb:
                w = thumb_width(thumb)
                if w in STEPS:
                    use = thumb
            title = page["title"].replace(" ", "_")
            out[title] = {
                "file": title,
                "url": use,
                "orig": url,
                "width": width,
                "height": int(info.get("height") or 0),
                "mime": mime,
                "license": short or lic,
                "licenseUrl": clean_url(g("LicenseUrl")),
                "artist": g("Artist"),
                "credit": g("Credit"),
                "descriptionUrl": clean_url(info.get("descriptionurl", "")),
            }
    return out


def category_files(category: str) -> list[str]:
    status, _, data = get_json(COMMONS, {
        "action": "query", "format": "json", "list": "categorymembers",
        "cmtitle": "Category:" + category.replace("_", " "), "cmtype": "file", "cmlimit": 60,
    }, delay=0.3, retries=3)
    if status != 200 or not data:
        return []
    return [m["title"].replace(" ", "_") for m in (data.get("query") or {}).get("categorymembers", [])]


def rank_files(name: str, files: list[str]) -> list[str]:
    """Photographs first; files that name the species before files that do not."""
    genus, _, epithet = name.partition(" ")
    epithet = epithet.replace("×", "").strip().lower()
    genus = genus.lower()

    def key(f: str) -> tuple:
        low = f.lower().replace("_", " ")
        return (
            0 if epithet and epithet in low else 1,
            0 if genus and genus in low else 1,
            0 if low.endswith((".jpg", ".jpeg")) else 1,
            f,
        )

    return sorted((f for f in files if not bad_file(f)), key=key)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--job", required=True)
    ap.add_argument("--no-category", action="store_true", help="only use Wikidata lead images")
    args = ap.parse_args()
    entries = read_json(args.input)
    log("entries", len(entries))
    found = find_items(entries)
    log("wikidata items", len(found), "with bn label", sum(1 for v in found.values() if v["bn"]),
        "with bnwiki", sum(1 for v in found.values() if v["bnwiki"]),
        "with P18", sum(1 for v in found.values() if v["images"]))

    titles = sorted({file_title(u) for v in found.values() for u in v["images"]})
    images = image_info(titles)
    log("lead images usable", len(images), "of", len(titles))

    want_cat = [e for e in entries if e["key"] in found and not any(file_title(u) in images for u in found[e["key"]]["images"])
                and found[e["key"]]["cat"] and not args.no_category]
    log("categories to search", len(want_cat))
    with ThreadPoolExecutor(max_workers=3) as pool:
        cat_lists = list(pool.map(lambda e: category_files(found[e["key"]]["cat"]), want_cat))
    picks: dict[str, list[str]] = {}
    for e, files in zip(want_cat, cat_lists):
        ranked = rank_files(e["name"], files)[:6]
        if ranked:
            picks[e["key"]] = ranked
    cat_images = image_info(sorted({t for ts in picks.values() for t in ts}))
    log("category images usable", len(cat_images), "of", len({t for ts in picks.values() for t in ts}))

    out: dict[str, dict] = {}
    for e in entries:
        rec = found.get(e["key"])
        row = {"key": e["key"], "name": e["name"], "qid": None, "matchedAs": None, "wdName": "",
               "bn": "", "en": "", "bnwiki": "", "enwiki": "", "iucn": "", "iucnLabel": "",
               "commonsCategory": "", "image": None}
        if not rec:
            out[e["key"]] = row
            continue
        row.update(qid=rec["qid"], matchedAs=rec["matchedAs"], wdName=rec["wdName"], bn=rec["bn"], en=rec["en"],
                   bnwiki=rec["bnwiki"], enwiki=rec["enwiki"], commonsCategory=rec["cat"])
        label = rec["statusLabel"].strip().lower()
        row["iucnLabel"] = rec["statusLabel"]
        row["iucn"] = IUCN_CODES.get(label, "")
        img = None
        for title in rank_files(e["name"], [file_title(u) for u in rec["images"]]):
            if title in images:
                img = {**images[title], "source": "P18"}
                break
        if not img:
            for title in picks.get(e["key"], []):
                if title in cat_images:
                    img = {**cat_images[title], "source": "category"}
                    break
        row["image"] = img
        out[e["key"]] = row

    write_json(os.path.join(out_dir(args.job), "wikimedia.json"), out)
    log("saved", len(out), "records; with image", sum(1 for v in out.values() if v["image"]),
        "; bn label", sum(1 for v in out.values() if v["bn"]),
        "; bnwiki only", sum(1 for v in out.values() if not v["bn"] and v["bnwiki"]),
        "; iucn", sum(1 for v in out.values() if v["iucn"]))


if __name__ == "__main__":
    main()
