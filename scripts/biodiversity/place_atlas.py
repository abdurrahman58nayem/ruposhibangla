"""Put the photographs of a cut species atlas where the species records expect them.

  python scripts/biodiversity/place_atlas.py            # panels 1..100 of the 10 atlases
  python scripts/biodiversity/place_atlas.py --force    # also panels whose species already has a picture

Input : biodiversity-work/in/user-grids/mapping.json   (written by biodiversity-work/in/atlas-map.cjs:
        every panel with its printed name and the seed record that carries that name)
        biodiversity-work/atlas-cut/grid-NN/NNN.jpg    (cut_atlas.py --out-dir)
Output: biodiversity-work/illustrations-raw/<slug>.jpg  for the panels whose species has no picture yet
        biodiversity-work/in/user-grids/placed.json     (panel -> slug)

A panel is only used when its label names exactly one record and that record is still without
a picture. Panels whose species already has a picture (a real photograph or an illustration)
are left alone, and so are panels whose label names no record.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, WORK, read_json, write_json  # noqa: E402

GRIDS = os.path.join(WORK, "in", "user-grids")
CUT_DIR = os.path.join(WORK, "atlas-cut")
RAW_DIR = os.path.join(WORK, "illustrations-raw")
FINAL_DIR = os.path.join(ROOT, "public", "illustrations", "species-realistic")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    rows = read_json(os.path.join(GRIDS, "mapping.json"))
    os.makedirs(RAW_DIR, exist_ok=True)
    placed, skipped = [], []
    for row in rows:
        n = row["n"]
        photo = os.path.join(CUT_DIR, f"grid-{(n - 1) // 10 + 1:02d}", f"{n:03d}.jpg")
        if len(row["hits"]) != 1:
            skipped.append((n, row["label"], "no record with this name" if not row["hits"] else "several records"))
            continue
        hit = row["hits"][0]
        if not hit["gap"]:
            skipped.append((n, row["label"], "the species already has a picture"))
            continue
        if not args.force and (hit["own"] or os.path.exists(os.path.join(FINAL_DIR, hit["slug"] + ".jpg"))):
            skipped.append((n, row["label"], "an illustration already exists"))
            continue
        if not os.path.exists(photo):
            skipped.append((n, row["label"], "the panel was not cut"))
            continue
        shutil.copyfile(photo, os.path.join(RAW_DIR, hit["slug"] + ".jpg"))
        placed.append({"panel": n, "label": row["label"], "slug": hit["slug"], "nameBn": hit["nameBn"]})
    write_json(os.path.join(GRIDS, "placed.json"), placed)
    print(f"placed {len(placed)} panels; {len(skipped)} not used")
    for n, label, why in skipped:
        print(f"  {n:3d}  {label:28s} {why}")


if __name__ == "__main__":
    main()
