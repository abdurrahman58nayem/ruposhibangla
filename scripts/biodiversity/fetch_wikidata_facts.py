#!/usr/bin/env python3
"""Structured facts from Wikidata for the checklist species.

Input : biodiversity-work/in/fetch-species.json  ([{key, qid, family, order, class, genus, ...}])
Output: biodiversity-work/out/<job>/facts.json

  species  {key: {"qid", "claims": {Pxxx: [values]}, "chain": {"genus", "family", "order", "class"}}}
  entities {qid: {"bn", "en", "taxonName"}}   labels of every referenced item (incl. the higher taxa)
  taxa     {name: {"qid", "bn", "en"}}        labels for the GBIF / CVPB family, order and class names

The claims kept are the ones the seed can turn into Bengali sentences: habitat (P2974),
leaf morphology (P2764), flower colour (P2820), fruit colour (P4103), height (P2048),
wingspan (P2050), length (P2043), use (P366), pollinator (P2259), host taxon (P2975),
eaten by (P1034), source of (P1672), endemic to (P183), type locality (P522),
taxon author (P405), year (P574), synonyms (P1420) and the taxon-name string (P225).
"""
from __future__ import annotations

import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

WD = "https://www.wikidata.org/w/api.php"
SPARQL = "https://query.wikidata.org/sparql"
BATCH = 50
PROPS = ["P225", "P405", "P574", "P1420", "P171", "P105", "P141", "P2974", "P2764", "P2820", "P4103",
         "P2048", "P2050", "P2043", "P2049", "P366", "P2259", "P2975", "P1034", "P1672", "P183", "P495",
         "P3151", "P846", "P627", "P373", "P522"]


def shard(entries: list[dict], spec: str | None, limit: int | None) -> list[dict]:
    if spec:
        i, n = (int(x) for x in spec.split("/"))
        entries = [e for k, e in enumerate(entries) if k % n == i]
    if limit:
        entries = entries[:limit]
    return entries


def entities(ids: list[str], props: str, languages: str | None = None) -> dict[str, dict]:
    out: dict[str, dict] = {}
    ids = sorted(set(ids))
    for i in range(0, len(ids), BATCH):
        chunk = ids[i:i + BATCH]
        params = {"action": "wbgetentities", "format": "json", "ids": "|".join(chunk), "props": props}
        if languages:
            params["languages"] = languages
        try:
            status, _, data = get_json(WD, params, delay=0.25, retries=5)
        except Exception as exc:  # noqa: BLE001
            log("wbgetentities failed", chunk[:3], repr(exc))
            continue
        if status != 200 or not data:
            log("wbgetentities status", status, chunk[:3])
            continue
        out.update(data.get("entities") or {})
    return out


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def value_of(snak: dict) -> dict | None:
    if snak.get("snaktype") != "value":
        return None
    dv = snak.get("datavalue") or {}
    kind, v = dv.get("type"), dv.get("value")
    if kind == "wikibase-entityid":
        return {"qid": v.get("id")}
    if kind == "string":
        return {"text": v}
    if kind == "monolingualtext":
        return {"text": v.get("text"), "lang": v.get("language")}
    if kind == "quantity":
        unit = v.get("unit") or "1"
        return {"amount": num(v.get("amount")), "unit": unit.rsplit("/", 1)[-1] if unit != "1" else "1",
                "lower": num(v.get("lowerBound")), "upper": num(v.get("upperBound"))}
    if kind == "time":
        m = re.match(r"^[+-](\d+)-", v.get("time") or "")
        return {"year": int(m.group(1)) if m else None}
    return None


def claims_of(entity: dict, props: list[str]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    all_claims = entity.get("claims") or {}
    for p in props:
        vals: list[dict] = []
        for st in all_claims.get(p, []):
            if st.get("rank") == "deprecated":
                continue
            val = value_of(st.get("mainsnak") or {})
            if val is not None and val not in vals:
                vals.append(val)
        if vals:
            out[p] = vals
    return out


def first_parent(entity: dict) -> str:
    for st in (entity.get("claims") or {}).get("P171", []):
        if st.get("rank") == "deprecated":
            continue
        dv = (st.get("mainsnak") or {}).get("datavalue") or {}
        if dv.get("type") == "wikibase-entityid":
            return dv["value"].get("id") or ""
    return ""


def values(names: list[str]) -> str:
    return " ".join('"' + n.replace("\\", "\\\\").replace('"', '\\"') + '"' for n in names)


def taxa_labels(names: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    names = sorted(set(n for n in names if n))
    for i in range(0, len(names), 80):
        chunk = names[i:i + 80]
        query = ('SELECT ?name ?item ?bn ?en WHERE { VALUES ?name { %s } ?item wdt:P225 ?name . '
                 'OPTIONAL { ?item rdfs:label ?bn FILTER(LANG(?bn) = "bn") } '
                 'OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") } }' % values(chunk))
        try:
            status, _, data = get_json(SPARQL, {"query": query, "format": "json"},
                                       accept="application/sparql-results+json", retries=4, timeout=120)
        except Exception as exc:  # noqa: BLE001
            log("taxa sparql failed", chunk[:3], repr(exc))
            continue
        if status != 200 or not data:
            continue
        for row in data["results"]["bindings"]:
            name = row["name"]["value"]
            rec = out.setdefault(name, {"qid": "", "bn": "", "en": ""})
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            bn = row.get("bn", {}).get("value", "")
            if not rec["qid"] or (bn and not rec["bn"]):
                rec["qid"] = qid
            if bn and not rec["bn"]:
                rec["bn"] = bn
            if row.get("en") and not rec["en"]:
                rec["en"] = row["en"]["value"]
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    ap.add_argument("--job", required=True)
    ap.add_argument("--group", choices=("plants", "insects"))
    ap.add_argument("--shard", help="i/n — process every n-th entry starting at i")
    ap.add_argument("--limit", type=int)
    args = ap.parse_args()
    entries = [e for e in read_json(args.input) if e.get("qid")]
    if args.group:
        entries = [e for e in entries if e.get("group") == args.group]
    entries = shard(entries, args.shard, args.limit)
    log("species with a Wikidata item:", len(entries))

    qids = sorted({e["qid"] for e in entries})
    sp = entities(qids, "claims")
    genus = entities([q for q in (first_parent(sp.get(x, {})) for x in qids) if q], "claims")
    family = entities([q for q in (first_parent(genus.get(x, {})) for x in genus) if q], "claims")
    order = entities([q for q in (first_parent(family.get(x, {})) for x in family) if q], "claims")
    klass = entities([q for q in (first_parent(order.get(x, {})) for x in order) if q], "claims")
    log("chain sizes: genus", len(genus), "family", len(family), "order", len(order), "class", len(klass))

    species: dict[str, dict] = {}
    refs: set[str] = set(genus) | set(family) | set(order) | set(klass)
    for e in entries:
        ent = sp.get(e["qid"])
        if not ent:
            continue
        claims = claims_of(ent, PROPS)
        for vals in claims.values():
            for v in vals:
                if v.get("qid"):
                    refs.add(v["qid"])
                if v.get("unit") and v["unit"] != "1":
                    refs.add(v["unit"])
        g = first_parent(ent)
        f = first_parent(genus.get(g, {})) if g else ""
        o = first_parent(family.get(f, {})) if f else ""
        c = first_parent(order.get(o, {})) if o else ""
        chain = {"genus": g, "family": f, "order": o, "class": c}
        refs.update(q for q in chain.values() if q)
        species[e["key"]] = {"qid": e["qid"], "claims": claims, "chain": chain}

    labels = entities(sorted(refs), "labels", "bn|en")
    ents_out: dict[str, dict] = {}
    for qid, lab in labels.items():
        l = lab.get("labels") or {}
        rec = {"bn": (l.get("bn") or {}).get("value", ""), "en": (l.get("en") or {}).get("value", "")}
        src = genus.get(qid) or family.get(qid) or order.get(qid) or klass.get(qid)
        if src:
            name = claims_of(src, ["P225"]).get("P225")
            if name:
                rec["taxonName"] = name[0].get("text", "")
        ents_out[qid] = rec

    names = [e.get(k, "") for e in entries for k in ("family", "order", "class")]
    taxa = taxa_labels(names)
    write_json(os.path.join(out_dir(args.job), "facts.json"), {"species": species, "entities": ents_out, "taxa": taxa})
    have = lambda p: sum(1 for s in species.values() if p in s["claims"])  # noqa: E731
    log("saved", len(species), "species; with habitat", have("P2974"), "leaf", have("P2764"), "flower colour",
        have("P2820"), "fruit colour", have("P4103"), "height", have("P2048"), "wingspan", have("P2050"),
        "length", have("P2043"), "use", have("P366"), "pollinator", have("P2259"), "host", have("P2975"),
        "eaten by", have("P1034"), "source of", have("P1672"), "endemic", have("P183"), "author", have("P405"),
        "year", have("P574"), "synonyms", have("P1420"), "; taxa names", len(taxa),
        "with bn label", sum(1 for t in taxa.values() if t["bn"]))


if __name__ == "__main__":
    main()
