#!/usr/bin/env python3
"""Resolve order/class for every CVPB family through the GBIF backbone.

Input : biodiversity-work/out/cvpb-plants/plants.json
Output: biodiversity-work/out/gbif-families/families.json  ({family: {order, class, ...}})
"""
from __future__ import annotations

import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from common import get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.gbif.org/v1"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def main() -> None:
    plants = read_json(os.path.join(ROOT, "biodiversity-work", "out", "cvpb-plants", "plants.json"))
    families = sorted({p["family"] for p in plants})
    out = {}
    for fam in families:
        status, _, data = get_json(f"{API}/species/match", {"name": fam, "rank": "FAMILY"}, delay=0.25, retries=4)
        if status == 200 and data and data.get("matchType") != "NONE":
            out[fam] = {k: data.get(k) for k in ("usageKey", "scientificName", "canonicalName", "rank", "status",
                                                 "kingdom", "phylum", "class", "order", "family")}
        else:
            out[fam] = None
            log("no match", fam, status, (data or {}).get("matchType"))
    write_json(os.path.join(out_dir("gbif-families"), "families.json"), out)
    missing = [f for f, v in out.items() if not v or not v.get("order")]
    log("families", len(families), "matched", sum(1 for v in out.values() if v), "without order", len(missing), missing[:30])


if __name__ == "__main__":
    main()
