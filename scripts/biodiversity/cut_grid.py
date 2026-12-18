"""Cut a grid picture (several species in one image) into one picture per species (ImageMagick).

  python scripts/biodiversity/cut_grid.py grid.jpg --slugs cv-a,cv-b,cv-c,...      # 5 x 2 grid
  python scripts/biodiversity/cut_grid.py grid.jpg --slugs ... --cols 4 --rows 3
  python scripts/biodiversity/cut_grid.py grid.jpg --slugs ... --out-dir /tmp/tiles --force

The grid is expected to show its panels on one plain background, every panel outlined by a
light border (the style of the sample grid: two rows of five rounded panels on dark green).
The script finds the gaps between the panels, cuts each panel out, trims the border and the
rounded corners and writes `biodiversity-work/illustrations-raw/<slug>.jpg`;
`finish_illustrations.py` then turns the tiles into the site's 1200x800 files.

The order is never guessed: `--slugs` must name the species panel by panel — first row left to
right, then the second row, and so on. The number of slugs must equal the number of panels
found, otherwise nothing is written. A species that already has a picture is skipped unless
`--force` is given.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
WORK = os.path.join(ROOT, "biodiversity-work")
RAW_DIR = os.path.join(WORK, "illustrations-raw")
FINAL_DIR = os.path.join(ROOT, "public", "illustrations", "species-realistic")
HEX = re.compile(r"#([0-9A-Fa-f]{2,16})")


def run(args: list[str]) -> str:
    proc = subprocess.run(["convert", *args], check=True, capture_output=True, text=True)
    return proc.stdout


def size(path: str) -> tuple[int, int]:
    out = subprocess.run(["identify", "-format", "%w %h", path], check=True, capture_output=True, text=True).stdout
    w, h = out.split()
    return int(w), int(h)


def corner_colour(path: str) -> str:
    out = run([path, "-crop", "6x6+0+0", "+repage", "-scale", "1x1!", "-depth", "8", "txt:-"])
    return "#" + HEX.search(out.splitlines()[-1]).group(1)[:6].upper()


def profile(mask: str, axis: str, length: int) -> list[int]:
    """How much of every column (`axis` = "x") or row ("y") is not background, 0..255."""
    out = run([mask, "-scale", f"{length}x1!" if axis == "x" else f"1x{length}!", "-depth", "8", "txt:-"])
    values = [int(HEX.search(line).group(1)[:2], 16) for line in out.splitlines()[1:] if HEX.search(line)]
    if len(values) != length:
        raise RuntimeError(f"profile {axis}: {len(values)} of {length} values")
    return values


def runs(flags: list[bool]) -> list[tuple[int, int]]:
    found, start = [], None
    for i, on in enumerate(flags + [False]):
        if on and start is None:
            start = i
        elif not on and start is not None:
            found.append((start, i - 1))
            start = None
    return found


def panels(path: str, fuzz: float) -> tuple[list[tuple[int, int]], list[tuple[int, int]]]:
    """The x-ranges and y-ranges of the panels: columns/rows in which no background shows."""
    w, h = size(path)
    bg = corner_colour(path)
    mask = path + ".mask.png"
    try:
        run([path, "-alpha", "set", "-fuzz", f"{fuzz}%", "-transparent", bg, "-alpha", "extract", mask])
        xs = runs([v > 0 for v in profile(mask, "x", w)])
        ys = runs([v > 0 for v in profile(mask, "y", h)])
    finally:
        if os.path.exists(mask):
            os.remove(mask)
    return xs, ys


def find_panels(path: str, cols: int, rows: int) -> tuple[list[tuple[int, int]], list[tuple[int, int]], float]:
    last = ([], [], 0.0)
    for fuzz in (18.0, 10.0, 26.0, 34.0, 6.0):
        xs, ys = panels(path, fuzz)
        last = (xs, ys, fuzz)
        if len(xs) == cols and len(ys) == rows:
            return last
    raise SystemExit(f"{path}: found {len(last[0])} x {len(last[1])} panels, expected {cols} x {rows} "
                     f"(background colour {corner_colour(path)}; the panels need a light border on a plain background)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("grid")
    ap.add_argument("--slugs", required=True, help="species slugs, panel by panel, row by row")
    ap.add_argument("--cols", type=int, default=5)
    ap.add_argument("--rows", type=int, default=2)
    ap.add_argument("--out-dir", default=RAW_DIR)
    ap.add_argument("--force", action="store_true", help="also cut species that already have a picture")
    args = ap.parse_args()

    slugs = [s.strip() for s in args.slugs.split(",") if s.strip()]
    if len(slugs) != args.cols * args.rows or len(set(slugs)) != len(slugs):
        raise SystemExit(f"--slugs needs {args.cols * args.rows} different slugs, got {len(slugs)}")
    if not all(s.startswith(("cv-", "ci-")) for s in slugs):
        raise SystemExit("slugs must be checklist species (cv-… or ci-…)")
    xs, ys, fuzz = find_panels(args.grid, args.cols, args.rows)
    os.makedirs(args.out_dir, exist_ok=True)
    written, skipped = 0, []
    n = 0
    for y0, y1 in ys:
        for x0, x1 in xs:
            slug = slugs[n]
            n += 1
            if not args.force and os.path.exists(os.path.join(FINAL_DIR, slug + ".jpg")):
                skipped.append(slug)
                continue
            w, h = x1 - x0 + 1, y1 - y0 + 1
            inset = max(6, round(min(w, h) * 0.08))  # border and rounded corners
            out = os.path.join(args.out_dir, slug + ".jpg")
            run([args.grid, "-crop", f"{w - 2 * inset}x{h - 2 * inset}+{x0 + inset}+{y0 + inset}", "+repage",
                 "-strip", "-sampling-factor", "4:2:0", "-quality", "92", out])
            written += 1
            print(f"{n:2d}  {slug:34s} {w}x{h}+{x0}+{y0}")
    print(f"cut {written} panels (background fuzz {fuzz:g}%); {len(skipped)} skipped, already have a picture"
          + (f": {', '.join(skipped)}" if skipped else ""))


if __name__ == "__main__":
    sys.exit(main())
