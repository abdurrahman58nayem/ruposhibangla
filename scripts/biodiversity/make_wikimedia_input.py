#!/usr/bin/env python3
"""Build the taxon lists that `fetch_wikimedia.py` looks up (no network needed).

  python scripts/biodiversity/make_wikimedia_input.py plants   -> biodiversity-work/out/wiki-input/plants.json
  python scripts/biodiversity/make_wikimedia_input.py insects  -> biodiversity-work/out/wiki-input/insects.json

Each entry is {"key": <scientific name>, "name": <scientific name>, "synonyms": [<binomials>]}.
"""
from __future__ import annotations

import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import OUT, read_json, write_json  # noqa: E402

BINOMIAL = re.compile(r"^([A-Z][a-z]+) ((?:×\s*)?[a-z][a-z-]*)(?=$|[\s.,(])")


def binomials(synonyms: list[str]) -> list[str]:
    out = []
    for s in synonyms:
        m = BINOMIAL.match(s.strip())
        if m:
            name = f"{m.group(1)} {m.group(2).replace('× ', '×')}"
            if name not in out:
                out.append(name)
    return out[:8]


def plants() -> list[dict]:
    rows = read_json(os.path.join(OUT, "cvpb-plants", "plants.json"))
    seen: dict[str, dict] = {}
    for p in rows:
        if p["rank"]:
            continue  # species-rank taxa only
        name = p["accepted"]
        if name in seen:
            continue
        seen[name] = {"key": name, "name": name, "synonyms": binomials(p["synonyms"])}
    return list(seen.values())


def insects() -> tuple[list[dict], list[str]]:
    """Union of the iNaturalist species list and the GBIF occurrence list (accepted names)."""
    out = os.path.join(OUT, "gbif-insects", "species.json")
    gbif = {s["canonicalName"]: s for s in read_json(out)["species"]
            if s["rank"] == "SPECIES" and s["taxonomicStatus"] == "ACCEPTED"}
    inat = [r for r in read_json(os.path.join(OUT, "inat-insects", "species.json"))["species"] if r["rank"] == "species"]
    names = sorted(set(gbif) | {r["name"] for r in inat})
    entries = [{"key": n, "name": n, "synonyms": []} for n in names]
    # names that only iNaturalist knows need their order/family from the GBIF backbone
    need_match = sorted({r["name"] for r in inat} - set(gbif))
    return entries, need_match


def main() -> None:
    which = sys.argv[1] if len(sys.argv) > 1 else "plants"
    if which == "insects":
        entries, need_match = insects()
        write_json(os.path.join(OUT, "wiki-input", "insects-need-match.json"), need_match)
        print("insects: need GBIF match for", len(need_match))
    else:
        entries = plants()
    write_json(os.path.join(OUT, "wiki-input", f"{which}.json"), entries)
    print(which, len(entries), "entries;", sum(len(e["synonyms"]) for e in entries), "synonyms")


if __name__ == "__main__":
    main()
