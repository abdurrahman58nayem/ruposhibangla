#!/usr/bin/env python3
"""Plain-text lead paragraphs from the Bengali and English Wikipedia for the checklist species.

Input : biodiversity-work/out/wiki-<group>-*/wikimedia.json  (bnwiki / enwiki article URLs)
Output: biodiversity-work/out/<job>/extracts.json            ({key: {"bn": {...}, "en": {...}}})

Only the lead section is taken (`exintro`, `explaintext`), so the text is a short encyclopaedic
paragraph without tables, infoboxes or markup.
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
from common import OUT, get_json, log, out_dir, read_json, write_json  # noqa: E402

BATCH = 20
LIMIT = 1600


def shard(entries: list[tuple[str, dict]], spec: str | None, limit: int | None) -> list[tuple[str, dict]]:
    if spec:
        i, n = (int(x) for x in spec.split("/"))
        entries = [e for k, e in enumerate(entries) if k % n == i]
    if limit:
        entries = entries[:limit]
    return entries


def title_of(url: str) -> str:
    if not url:
        return ""
    return urllib.parse.unquote(url.split("?", 1)[0].rstrip("/").rsplit("/", 1)[-1]).replace("_", " ").strip()


def clip(text: str, limit: int = LIMIT) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    for sep in ("।", ". ", "; "):
        idx = cut.rfind(sep)
        if idx > limit * 0.5:
            return cut[:idx + len(sep)].strip()
    return cut.rsplit(" ", 1)[0].strip()


def extracts(wiki: str, titles: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    titles = sorted(set(t for t in titles if t))
    for i in range(0, len(titles), BATCH):
        chunk = titles[i:i + BATCH]
        try:
            status, _, data = get_json(f"https://{wiki}.wikipedia.org/w/api.php", {
                "action": "query", "format": "json", "prop": "extracts", "exintro": 1, "explaintext": 1,
                "redirects": 1, "converttitles": 1, "titles": "|".join(chunk)}, delay=0.25, retries=5)
        except Exception as exc:  # noqa: BLE001
            log("extracts failed", wiki, chunk[:3], repr(exc))
            continue
        if status != 200 or not data:
            log("extracts status", wiki, status, chunk[:3])
            continue
        q = data.get("query") or {}
        norm = {n["from"]: n["to"] for n in q.get("normalized") or []}
        redir = {r["from"]: r["to"] for r in q.get("redirects") or []}
        pages = {p.get("title"): p for p in (q.get("pages") or {}).values()}
        for t in chunk:
            t2 = norm.get(t, t)
            t3 = redir.get(t2, t2)
            page = pages.get(t3) or {}
            out[t] = {"title": t3, "extract": clip(page.get("extract") or "")}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--group", required=True, choices=("plants", "insects"))
    ap.add_argument("--job", required=True)
    ap.add_argument("--shard", help="i/n — process every n-th entry starting at i")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    args = ap.parse_args()
    wiki: dict[str, dict] = {}
    for path in sorted(glob.glob(os.path.join(OUT, f"wiki-{args.group}-*", "wikimedia.json"))):
        wiki.update(read_json(path))
    # only the species that are in the checklist (the Wikimedia pass covered a wider union)
    wanted = {e.get("wiki_key") or e["key"] for e in read_json(args.input) if e.get("group") == args.group}
    wiki = {k: v for k, v in wiki.items() if k in wanted}
    entries = shard(sorted(wiki.items()), args.shard, args.limit)
    log(args.group, "entries", len(entries), "of", len(wiki), "checklist species")
    bn = extracts("bn", [title_of(v.get("bnwiki") or "") for _, v in entries])
    en = extracts("en", [title_of(v.get("enwiki") or "") for _, v in entries])
    out: dict[str, dict] = {}
    for key, v in entries:
        row: dict = {}
        b = bn.get(title_of(v.get("bnwiki") or "")) or {}
        e = en.get(title_of(v.get("enwiki") or "")) or {}
        if b.get("extract"):
            row["bn"] = b
        if e.get("extract"):
            row["en"] = e
        out[key] = row
    write_json(os.path.join(out_dir(args.job), "extracts.json"), out)
    log("saved", len(out), "records; with Bengali text", sum(1 for r in out.values() if "bn" in r),
        "; with English text", sum(1 for r in out.values() if "en" in r))


if __name__ == "__main__":
    main()
