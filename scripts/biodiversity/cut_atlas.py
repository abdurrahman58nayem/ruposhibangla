"""Cut a labelled species atlas (10 numbered panels with a caption band) into one picture per species.

  python scripts/biodiversity/cut_atlas.py grids/grid-01.png --bands /tmp/bands
      # writes the 10 caption bands as one tall picture (labels-<grid>.png) to read the names
  python scripts/biodiversity/cut_atlas.py grids/grid-01.png --first 1 --out-dir DIR
      # writes the photo part of panels 1..10 as <panel number>.jpg (no caption, no footer)

The atlases are not like the plain grid of `cut_grid.py`: the background is near white, the
panels of one row touch each other, every panel carries a dark caption band with the number,
the scientific name and the Bangla name, and all but the first atlas end in a full-width
footer banner. This script therefore

  * finds the two panel rows (the two tallest runs of non-background rows; the footer is dropped),
  * finds the five panels of each row from the background gaps between them, looked at inside
    the panel rows only,
  * finds the caption band of every panel (the run of dark rows at the bottom) and cuts just
    above the light line that separates it from the photograph.

Nothing is written to the species folders here: the names are read from the bands first, then
`map_atlas.py` decides which panel belongs to which species.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess

HEX = re.compile(r"#([0-9A-Fa-f]{2,16})")


def run(args: list[str]) -> str:
    return subprocess.run(["convert", *args], check=True, capture_output=True, text=True).stdout


def size(path: str) -> tuple[int, int]:
    w, h = subprocess.run(["identify", "-format", "%w %h", path], check=True, capture_output=True,
                          text=True).stdout.split()
    return int(w), int(h)


def pixel(path: str, x: int, y: int) -> str:
    out = run([path, "-crop", f"8x4+{x}+{y}", "+repage", "-scale", "1x1!", "-depth", "8", "txt:-"])
    return "#" + HEX.search(out.splitlines()[-1]).group(1)[:6].upper()


def profile(mask: str, axis: str, length: int) -> list[int]:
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


def panel_rects(path: str, cols: int = 5, rows: int = 2) -> list[tuple[int, int, int, int]]:
    """(x0, y0, x1, y1) of every panel, first row left to right, then the second row."""
    w, h = size(path)
    bg = pixel(path, 0, 0)
    mask = path + ".atlas-mask.png"
    try:
        run([path, "-alpha", "set", "-fuzz", "8%", "-transparent", bg, "-alpha", "extract", mask])
        row_runs = [r for r in runs([v > 0 for v in profile(mask, "y", h)]) if r[1] - r[0] >= 200]
        if len(row_runs) != rows:
            raise SystemExit(f"{path}: {len(row_runs)} panel rows of 200 px or more, expected {rows}")
        column_sets = []
        for y0, y1 in row_runs:
            band = path + ".atlas-row.png"
            run([mask, "-crop", f"{w}x{y1 - y0 + 1}+0+{y0}", "+repage", band])
            column_sets.append(runs([v > 0 for v in profile(band, "x", w)]))
            os.remove(band)
    finally:
        if os.path.exists(mask):
            os.remove(mask)
    if any(len(c) != cols for c in column_sets):
        raise SystemExit(f"{path}: panel columns differ between the rows: {column_sets}")
    columns = []
    for first, second in zip(*column_sets):
        # the rounded corners make the two rows differ by a few pixels: take the outer edges
        if abs(first[0] - second[0]) > 6 or abs(first[1] - second[1]) > 6:
            raise SystemExit(f"{path}: panel columns differ between the rows: {column_sets}")
        columns.append((min(first[0], second[0]), max(first[1], second[1])))
    return [(x0, y0, x1, y1) for y0, y1 in row_runs for x0, x1 in columns]


def band_top(path: str, rect: tuple[int, int, int, int]) -> tuple[int, int]:
    """(first band row, first photograph row) of a panel; rows are counted inside the panel.

    The caption band is the run of dark rows at the bottom of the panel; it ends at the thin
    light line that separates it from the photograph.
    """
    x0, y0, x1, y1 = rect
    w, h = x1 - x0 + 1, y1 - y0 + 1
    panel = path + ".atlas-panel.png"
    dark = panel + ".dark.png"
    try:
        run([path, "-crop", f"{w}x{h}+{x0}+{y0}", "+repage", panel])
        run([panel, "-colorspace", "Gray", "-threshold", "40%", "-negate", dark])
        share = profile(dark, "y", h)
    finally:
        for tmp in (panel, dark):
            if os.path.exists(tmp):
                os.remove(tmp)
    top = h
    slack = 4  # the panel's light bottom edge
    while top > 0 and slack > 0 and share[top - 1] < 26:
        top -= 1
        slack -= 1
    # rows of large letters are only a tenth dark, the light line above the band is not dark at all
    while top > 0 and share[top - 1] >= 26:
        top -= 1
    line = top
    while line > max(0, top - 6) and share[line - 1] < 26:  # the thin light line above the band
        line -= 1
    if top < h * 0.5 or top > h * 0.94:  # the band is the bottom fifth of the panel
        raise SystemExit(f"{path}: caption band of panel at {rect} starts at row {top} of {h}")
    return top, line


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("grid")
    ap.add_argument("--first", type=int, default=1, help="number printed on the first panel")
    ap.add_argument("--bands", help="write the caption bands as one picture into this directory")
    ap.add_argument("--out-dir", help="write the photographs as <panel number>.jpg into this directory")
    ap.add_argument("--cols", type=int, default=5)
    ap.add_argument("--rows", type=int, default=2)
    args = ap.parse_args()

    rects = panel_rects(args.grid, args.cols, args.rows)
    bands = [band_top(args.grid, rect) for rect in rects]
    # all panels of one row share the band position; a row of very large letters can end the
    # search early, so the row's median is used and a panel that differs is reported
    for start in range(0, len(rects), args.cols):
        group = sorted(top for top, _ in bands[start:start + args.cols])
        median = group[len(group) // 2]
        for i in range(start, min(start + args.cols, len(rects))):
            top, line = bands[i]
            if abs(top - median) > 2:
                print(f"    panel {args.first + i}: band row {top} -> {median} (median of its row)")
                bands[i] = (median, median - (top - line))
    band_files, n = [], args.first
    for rect, (top, line) in zip(rects, bands):
        x0, y0, x1, y1 = rect
        w, h = x1 - x0 + 1, y1 - y0 + 1
        print(f"{n:3d}  panel {w}x{h}+{x0}+{y0}  band from row {top} ({top / h:.0%}), photo {line}x{w}")
        if args.bands:
            os.makedirs(args.bands, exist_ok=True)
            out = os.path.join(args.bands, f"band-{n:03d}.png")
            run([args.grid, "-crop", f"{w}x{h - top + 6}+{x0}+{y0 + top - 6}", "+repage",
                 "-filter", "Lanczos", "-resize", "200%", out])
            band_files.append(out)
        if args.out_dir:
            os.makedirs(args.out_dir, exist_ok=True)
            side = max(4, round(w * 0.015))  # rounded corners
            run([args.grid, "-crop", f"{w - 2 * side}x{line - side}+{x0 + side}+{y0 + side}", "+repage",
                 "-strip", "-sampling-factor", "4:2:0", "-quality", "95",
                 os.path.join(args.out_dir, f"{n:03d}.jpg")])
        n += 1
    if args.bands:
        out = os.path.join(args.bands, f"labels-{os.path.splitext(os.path.basename(args.grid))[0]}.png")
        run([*band_files, "-background", "white", "-append", out])
        for tmp in band_files:
            os.remove(tmp)
        print("labels:", out)


if __name__ == "__main__":
    main()
