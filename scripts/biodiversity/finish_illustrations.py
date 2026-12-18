#!/usr/bin/env python3
"""Turn the generated pictures into the site's illustration files (ImageMagick).

  python scripts/biodiversity/finish_illustrations.py                 # realistic pictures
  python scripts/biodiversity/finish_illustrations.py --style art     # field-guide watercolours

biodiversity-work/illustrations-raw/<slug>.jpg
  -> public/illustrations/species-realistic/<slug>.jpg   (--style realistic, the default)
  -> public/illustrations/species/<slug>.jpg             (--style art)

Every file becomes a 1200x800 JPEG without metadata. Nothing of the subject is cut off: the
whole picture is placed in the middle and the rest of the canvas is
  - realistic: a blurred, enlarged copy of the picture itself,
  - art:       the colour of the picture's own corner.
A picture wider than 3:2 (the renders) is scaled to the canvas width, so the strip is above
and below; a taller one (the panels of a species atlas) is scaled to fit, so the strip is left
and right. The raw picture is removed once its file is written.
"""
from __future__ import annotations

import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, WORK, log  # noqa: E402

RAW_DIR = os.path.join(WORK, "illustrations-raw")
FINAL_DIRS = {"realistic": os.path.join(ROOT, "public", "illustrations", "species-realistic"),
              "art": os.path.join(ROOT, "public", "illustrations", "species")}
WIDTH, HEIGHT = 1200, 800


def size(path: str) -> tuple[int, int]:
    out = subprocess.run(["identify", "-format", "%w %h", path], capture_output=True, text=True, check=True)
    w, h = out.stdout.split()
    return int(w), int(h)


def corner_colour(path: str) -> str:
    out = subprocess.run(["convert", path, "-format", "%[pixel:p{3,3}]", "info:"], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def run(args: list[str]) -> None:
    subprocess.run(["convert", *args], check=True, capture_output=True)


def finish(raw: str, final: str, style: str) -> None:
    if style == "art":
        run([raw, "-resize", f"{WIDTH}x{HEIGHT}", "-background", corner_colour(raw),
             "-gravity", "center", "-extent", f"{WIDTH}x{HEIGHT}",
             "-strip", "-sampling-factor", "4:2:0", "-quality", "80", final])
    else:
        # the picture scaled to cover the canvas and blurred = the fill behind the sharp picture
        fill = final + ".fill.png"
        run([raw, "-resize", f"{WIDTH}x{HEIGHT}^", "-gravity", "center", "-extent", f"{WIDTH}x{HEIGHT}",
             "-blur", "0x28", fill])
        # the whole picture, its edges faded out: at canvas width when it is wide, fitted when it is tall
        top = final + ".top.png"
        rw, rh = size(raw)
        geometry = f"{WIDTH}x" if rw * HEIGHT >= rh * WIDTH else f"{WIDTH}x{HEIGHT}"
        run([raw, "-filter", "Lanczos", "-resize", geometry, "-alpha", "set", "-virtual-pixel", "transparent",
             "-channel", "A", "-blur", "0x9", "+channel", top])
        run([fill, top, "-gravity", "center", "-compose", "over", "-composite",
             "-strip", "-sampling-factor", "4:2:0", "-quality", "82", final])
        for tmp in (fill, top):
            os.remove(tmp)
    fw, fh = size(final)
    if (fw, fh) != (WIDTH, HEIGHT):
        raise RuntimeError(f"{final}: {fw}x{fh}")


def main() -> None:
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--style", choices=("realistic", "art"), default="realistic")
    args = ap.parse_args()
    if not os.path.isdir(RAW_DIR):
        log("no raw pictures in", RAW_DIR)
        return
    final_dir = FINAL_DIRS[args.style]
    os.makedirs(final_dir, exist_ok=True)
    done, failed = 0, []
    for name in sorted(os.listdir(RAW_DIR)):
        if not name.endswith(".jpg"):
            continue
        raw = os.path.join(RAW_DIR, name)
        final = os.path.join(final_dir, name)
        try:
            finish(raw, final, args.style)
        except Exception as exc:  # noqa: BLE001
            failed.append((name, repr(exc)[:120]))
            continue
        os.remove(raw)
        done += 1
    total = sum(1 for n in os.listdir(final_dir) if n.endswith(".jpg"))
    log("finished", done, args.style, "pictures;", len(failed), "failed;", total, "files in",
        os.path.relpath(final_dir, ROOT))
    for name, why in failed:
        log("  failed", name, why)


if __name__ == "__main__":
    main()
