#!/usr/bin/env python3
"""Probe every data source once and write a short report (no bulk download).

Usage: python scripts/biodiversity/probe.py
Output: biodiversity-work/out/probe/probe.txt
"""
from __future__ import annotations

import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, http_get, log, out_dir  # noqa: E402

WP = "https://eflorabd.natureinfo.com.bd/wp-json/wp/v2"
lines: list[str] = []


def emit(*parts) -> None:
    lines.append(" ".join(str(p) for p in parts))


def probe_cvpb() -> None:
    emit("## CVPB categories")
    cats = []
    page = 1
    while True:
        status, headers, data = get_json(f"{WP}/categories", {"per_page": 100, "page": page}, delay=0.3)
        if status != 200 or not data:
            break
        cats.extend(data)
        if len(data) < 100:
            break
        page += 1
    emit("categories:", len(cats))
    for c in cats:
        emit(f"  cat {c['id']}|{c['name']}|{c['slug']}|parent={c.get('parent')}|count={c.get('count')}")

    emit("## CVPB posts")
    status, headers, data = get_json(
        f"{WP}/posts", {"per_page": 100, "page": 1, "_fields": "id,slug,title,categories,date,modified"}, delay=0.3
    )
    total = headers.get("X-WP-Total") or headers.get("x-wp-total")
    pages = headers.get("X-WP-TotalPages") or headers.get("x-wp-totalpages")
    emit("status", status, "total", total, "pages", pages)
    posts = list(data or [])
    page = 2
    while data and len(data) == 100 and page <= int(pages or 1):
        status, headers, data = get_json(
            f"{WP}/posts", {"per_page": 100, "page": page, "_fields": "id,slug,title,categories,date,modified"}, delay=0.3
        )
        posts.extend(data or [])
        page += 1
    emit("posts fetched:", len(posts))
    for p in posts:
        emit(f"  post {p['id']}|{p['slug']}|cats={p.get('categories')}|{p.get('date')}|{p.get('modified')}")

    for slug in ("hydrangeaceae", "acoraceae", "fabaceae"):
        status, headers, data = get_json(f"{WP}/posts", {"slug": slug, "_fields": "id,slug,title,categories,content"}, delay=0.3)
        if status != 200 or not data:
            emit("## post", slug, "missing", status)
            continue
        content = data[0].get("content", {}).get("rendered", "")
        emit(f"## post {slug} length={len(content)} cats={data[0].get('categories')}")
        if slug == "fabaceae":
            rows = re.findall(r"<tr\b.*?</tr>", content, flags=re.S | re.I)
            emit("rows:", len(rows))
            for row in rows[:4]:
                emit("  ROW:", row[:1800].replace("\n", " "))
            emit("  TAIL:", content[-1500:].replace("\n", " "))
        else:
            emit(content[:7000].replace("\n", " "))


def probe_gbif() -> None:
    emit("## GBIF")
    for name in ("Insecta", "Malacostraca", "Actinopterygii", "Plantae"):
        status, _, data = get_json("https://api.gbif.org/v1/species/match", {"name": name, "verbose": "false"})
        emit("match", name, status, (data or {}).get("usageKey"), (data or {}).get("matchType"), (data or {}).get("rank"))
    queries = {
        "insects": {"country": "BD", "classKey": 216},
        "plants": {"country": "BD", "kingdomKey": 6},
        "malacostraca": {"country": "BD", "classKey": 229},
        "fish": {"country": "BD", "classKey": 204},
    }
    for label, q in queries.items():
        params = dict(q, facet="speciesKey", facetLimit=100000, limit=0)
        status, _, data = get_json("https://api.gbif.org/v1/occurrence/search", params)
        facets = (data or {}).get("facets", [])
        buckets = facets[0].get("counts", []) if facets else []
        emit(label, "status", status, "occurrences", (data or {}).get("count"), "species buckets", len(buckets),
             "top", buckets[:5])


def probe_inat() -> None:
    emit("## iNaturalist")
    base = "https://api.inaturalist.org/v1"
    for name, rank in (("Papilionoidea", "superfamily"), ("Actinopterygii", "class"), ("Malacostraca", "class"),
                       ("Insecta", "class"), ("Plantae", "kingdom")):
        status, _, data = get_json(f"{base}/taxa", {"q": name, "rank": rank, "per_page": 3})
        for t in (data or {}).get("results", []):
            emit("taxon", name, t.get("id"), t.get("name"), t.get("rank"), t.get("preferred_common_name"))
    ids = {"Insecta": 47158, "Plantae": 47126, "Arachnida": 47119}
    for label, tid in ids.items():
        for qg in ("research", None):
            params = {"place_id": 7154, "taxon_id": tid, "per_page": 1}
            if qg:
                params["quality_grade"] = qg
            status, _, data = get_json(f"{base}/observations/species_counts", params)
            emit("species_counts", label, "qg", qg, "status", status, "total", (data or {}).get("total_results"))


def probe_wikidata() -> None:
    emit("## Wikidata")
    query = (
        'SELECT ?name ?item ?bn WHERE { VALUES ?name { "Abrus precatorius" "Acorus calamus" } '
        '?item wdt:P225 ?name . OPTIONAL { ?item rdfs:label ?bn . FILTER(LANG(?bn) = "bn") } }'
    )
    status, _, data = get_json(
        "https://query.wikidata.org/sparql",
        {"query": query, "format": "json"},
        headers={"Accept": "application/sparql-results+json"},
    )
    emit("sparql status", status)
    for row in ((data or {}).get("results", {}).get("bindings", [])):
        emit("  ", row.get("name", {}).get("value"), row.get("item", {}).get("value"), row.get("bn", {}).get("value"))


def main() -> None:
    for fn in (probe_cvpb, probe_gbif, probe_inat, probe_wikidata):
        try:
            fn()
        except Exception as exc:  # keep the report even if one source fails
            emit("## ERROR in", fn.__name__, repr(exc))
    path = os.path.join(out_dir("probe"), "probe.txt")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    log("wrote", path, len(lines), "lines")


if __name__ == "__main__":
    main()
