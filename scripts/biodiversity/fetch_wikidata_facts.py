#!/usr/bin/env python3
"""Structured facts from Wikidata for the checklist species.

Input : biodiversity-work/in/fetch-species.json  ([{key, qid, family, order, class, genus, ...}])
Output: biodiversity-work/out/<job>/facts.json

  species  {key: {"qid", "claims": {Pxxx: [values]}, "chain": {"genus", "family", "order", "class"}}}
  entities {qid: {"bn", "en", "taxonName"}}   labels of every referenced item (incl. the higher taxa)
  taxa     {name: {"qid", "bn", "en"}}        labels for the GBIF / CVPB family, order and class names

The claims kept are the ones the seed can turn into Bengali sentences: habitat (P2974),
flower colour (P2764), fruit colour (P2820), leaf morphology (P4103), height (P2048),
wingspan (P2050), length (P2043), width (P2049), use (P366), pollinator (P2259),
host taxon (P2975), main food source (P1034), taxon synonyms (P1420, P1672),
endemic to (P183), country of origin (P495), type locality (P522), taxon author (P405),
year of publication (P574) and the taxon-name string (P225); plus the identifiers
GBIF (P846), iNaturalist (P3151), IUCN (P627), Commons category (P373) and the
IUCN status (P141).
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import OUT, get_json, log, out_dir, read_json, write_json  # noqa: E402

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


def parents(entity: dict) -> list[str]:
    out: list[str] = []
    for st in (entity.get("claims") or {}).get("P171", []):
        if st.get("rank") == "deprecated":
            continue
        dv = (st.get("mainsnak") or {}).get("datavalue") or {}
        if dv.get("type") == "wikibase-entityid":
            qid = dv["value"].get("id") or ""
            if qid and qid not in out:
                out.append(qid)
    return out


def rank_of(entity: dict) -> str:
    """QID of the taxon rank (P105) of an item, e.g. Q35409 for family.

    Some items carry two ranks, a preferred one and a normal one (Hexapoda is both
    "subphylum" and, in older statements, "class"); the preferred statement wins.
    """
    best = ""
    for st in (entity.get("claims") or {}).get("P105", []):
        if st.get("rank") == "deprecated":
            continue
        dv = (st.get("mainsnak") or {}).get("datavalue") or {}
        if dv.get("type") != "wikibase-entityid":
            continue
        qid = dv["value"].get("id") or ""
        if st.get("rank") == "preferred":
            return qid
        best = best or qid
    return best


# Q36602 is the taxon rank "order" (Q36610 is a Vietnamese province — it never matched).
RANK_QID = {"genus": "Q34740", "family": "Q35409", "order": "Q36602", "class": "Q37517"}


def build_chains(sp: dict, qids: list[str]) -> tuple[dict[str, dict], dict[str, dict]]:
    """Walk the parent-taxon (P171) chain of every species until genus, family, order and class are found.

    The chain is not a fixed number of steps (subfamilies, tribes, suborders and unranked
    clades sit in between), so every ancestor is looked at and ranked by its own P105.
    Butterflies sit more than sixteen steps below their class, hence the generous depth.
    Returns ({species qid: {rank: qid}}, {qid: entity} for every node visited).
    """
    want = {v: k for k, v in RANK_QID.items()}
    nodes: dict[str, dict] = dict(sp)
    chains = {q: {"genus": "", "family": "", "order": "", "class": ""} for q in qids}
    front: dict[str, set[str]] = {q: {q} for q in qids}
    for _ in range(40):
        todo = {p for q in front for p in parents(nodes.get(q) or {}) if p not in nodes}
        if todo:
            nodes.update(entities(sorted(todo), "claims"))
        nxt: dict[str, set[str]] = {}
        for q, below in front.items():
            for p in parents(nodes.get(q) or {}):
                rank = want.get(rank_of(nodes.get(p) or {}))
                for s in below:
                    if rank and not chains[s][rank]:
                        chains[s][rank] = p
                nxt.setdefault(p, set()).update(below)
        front = {p: b for p, b in nxt.items() if any(not all(chains[s].values()) for s in b)}
        if not front:
            break
    return chains, nodes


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


def taxon_names(qids: list[str]) -> dict[str, str]:
    """Scientific name (P225) of every referenced item — the English label is often a common
    name (“longhorn beetle”, “rice”), so a taxon must be named by its taxon name."""
    out: dict[str, str] = {}
    qids = sorted(set(q for q in qids if q))
    for i in range(0, len(qids), 200):
        chunk = qids[i:i + 200]
        values = " ".join("wd:" + q for q in chunk)
        query = "SELECT ?item ?name WHERE { VALUES ?item { %s } ?item wdt:P225 ?name . }" % values
        try:
            status, _, data = get_json(SPARQL, {"query": query, "format": "json"},
                                       accept="application/sparql-results+json", retries=4, timeout=120)
        except Exception as exc:  # noqa: BLE001
            log("taxon-name sparql failed", chunk[:3], repr(exc))
            continue
        if status != 200 or not data:
            log("taxon-name sparql status", status, chunk[:3])
            continue
        for row in data["results"]["bindings"]:
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            name = row["name"]["value"]
            if qid not in out or name < out[qid]:
                out[qid] = name
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="biodiversity-work/in/fetch-species.json")
    ap.add_argument("--job", required=True)
    ap.add_argument("--group", choices=("plants", "insects"))
    ap.add_argument("--shard", help="i/n — process every n-th entry starting at i")
    ap.add_argument("--limit", type=int)
    args = ap.parse_args()
    entries = read_json(args.input)
    # the Wikidata item of a species that is not in the main input yet comes from the Wikimedia lookup
    wiki: dict[str, dict] = {}
    for path in sorted(glob.glob(os.path.join(OUT, f"wiki-{args.group or '*'}-*", "wikimedia.json"))):
        wiki.update(read_json(path))
    for e in entries:
        if not e.get("qid"):
            e["qid"] = (wiki.get(e.get("wiki_key") or e["key"]) or {}).get("qid") or ""
    entries = [e for e in entries if e.get("qid")]
    if args.group:
        entries = [e for e in entries if e.get("group") == args.group]
    entries = shard(entries, args.shard, args.limit)
    log("species with a Wikidata item:", len(entries))

    qids = sorted({e["qid"] for e in entries})
    sp = entities(qids, "claims")
    chains, nodes = build_chains(sp, qids)
    log("chain nodes:", len(nodes), "; species with genus", sum(1 for c in chains.values() if c["genus"]),
        "family", sum(1 for c in chains.values() if c["family"]),
        "order", sum(1 for c in chains.values() if c["order"]),
        "class", sum(1 for c in chains.values() if c["class"]))

    species: dict[str, dict] = {}
    refs: set[str] = set(nodes)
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
        species[e["key"]] = {"qid": e["qid"], "claims": claims, "chain": chains.get(e["qid"], {})}

    labels = entities(sorted(refs), "labels", "bn|en")
    ents_out: dict[str, dict] = {}
    for qid, lab in labels.items():
        l = lab.get("labels") or {}
        rec = {"bn": (l.get("bn") or {}).get("value", ""), "en": (l.get("en") or {}).get("value", "")}
        src = nodes.get(qid)
        if src:
            name = claims_of(src, ["P225"]).get("P225")
            if name:
                rec["taxonName"] = name[0].get("text", "")
        ents_out[qid] = rec

    # হোস্ট/সমার্থকসহ প্রতিটি উল্লিখিত ট্যাক্সনের বৈজ্ঞানিক নাম (P225)
    scientific = taxon_names(list(ents_out))
    for qid, name in scientific.items():
        if name:
            ents_out[qid]["taxonName"] = name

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
