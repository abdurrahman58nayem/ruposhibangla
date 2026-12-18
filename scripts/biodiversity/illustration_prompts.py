#!/usr/bin/env python3
"""Text prompts for the project's own species illustrations (no network, no image generation).

  python scripts/biodiversity/illustration_prompts.py             # write biodiversity-work/in/illustration-prompts.json
  python scripts/biodiversity/illustration_prompts.py --next 20   # the next 20 species that still have no picture
  python scripts/biodiversity/illustration_prompts.py --style art # field-guide watercolours instead of realistic pictures
  python scripts/biodiversity/illustration_prompts.py --grids 10  # prompts for 10 grid pictures of 10 species each (100 species)
  python scripts/biodiversity/illustration_prompts.py --names 100 # the next 100 species without a picture as a numbered name list
                                                          # (they are kept aside in in/reserved.json: --next, --grids and
                                                          #  --names leave them out, so they are not made twice)

Input : biodiversity-work/in/illustration-input.json  (export_imageless.cjs --all), or the four
        biodiversity-work/in/imageless-*.json lists when that file does not exist
Output: biodiversity-work/in/illustration-prompts.json   ([{"slug", "name", "nameBn", "prompt"}, …])
        biodiversity-work/in/grid-prompts.{json,txt}      (with --grids N: N grid pictures, the species of every panel)

The image tool used here makes one picture per call and cannot put several species in one
picture, so grid pictures have to be made elsewhere. `--grids` writes the prompts for them in
the style of the sample grid (two rows of five rounded panels on dark green); the grid picture
is then cut panel by panel with `cut_grid.py`, which needs the panel order kept in the files.

Each picture is made by an image model from one prompt, one species per picture. The prompt
is built from what the species record knows: the scientific name, the family and order, the
growth form of a plant and the English name when there is one. It is not a description of a
specimen — the picture is an AI-made illustration, never a documentary photograph. The default
style is realistic (a picture that looks like a photograph); `--style art` asks for a
field-guide watercolour.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, WORK, read_json, write_json  # noqa: E402

LISTS = ("imageless-plants-a", "imageless-plants-b", "imageless-insects-a", "imageless-insects-b")
RAW_DIR = os.path.join(WORK, "illustrations-raw")
RESERVED = os.path.join(WORK, "in", "reserved.json")
FINAL_DIR = os.path.join(ROOT, "public", "illustrations")

REALISTIC_END = ("in its natural habitat, natural daylight, sharp focus, true-to-life colours, "
                 "the whole subject inside the frame with clear margins. "
                 "No text, no labels, no watermark, no people.")
ART_STYLE = ("Watercolour and ink on cream paper with a soft white vignette, detailed scientific illustration, "
             "one single view of the subject, wide landscape composition with the whole subject inside the frame "
             "and clear margins. No text, no labels, no captions, no inset details, no border, no watermark.")

HABIT = {"ভেষজ": "herb", "বৃক্ষ": "tree", "লতানো": "climbing vine", "গুল্ম": "shrub", "গুল্ম বা বৃক্ষ": "shrub or small tree",
         "পরাশ্রয়ী": "epiphytic plant", "কন্দজ": "tuberous herb", "জলজ ভেষজ": "aquatic herb", "বাঁশজাতীয়": "bamboo",
         "পামজাতীয়": "palm", "শিলাবাসী": "lithophytic plant", "অজানা বৃদ্ধির ধরন": "plant"}

FERNS = {"Aspleniaceae", "Polypodiaceae", "Dryopteridaceae", "Thelypteridaceae", "Athyriaceae", "Blechnaceae",
         "Tectariaceae", "Nephrolepidaceae", "Lygodiaceae", "Schizaeaceae", "Pteridaceae", "Adiantaceae", "Vittariaceae",
         "Lindsaeaceae", "Dennstaedtiaceae", "Osmundaceae", "Gleicheniaceae", "Hymenophyllaceae", "Marsileaceae",
         "Salviniaceae", "Azollaceae", "Equisetaceae", "Lycopodiaceae", "Selaginellaceae", "Ophioglossaceae",
         "Anemiaceae", "Dicksoniaceae", "Cyatheaceae", "Plagiogyriaceae", "Dipteridaceae", "Stenochlaenaceae",
         "Oleandraceae", "Davalliaceae", "Grammitidaceae", "Lomariopsidaceae", "Hypodematiaceae"}
BRANCH = "one flowering branch with leaves"
PLANT_PART = [
    (FERNS, "one frond with its sori"),
    ({"Poaceae", "Cyperaceae"}, "one flowering stem with its leaves"),
    ({"Orchidaceae"}, "the plant in flower"),
    ({"Arecaceae"}, "the crown of fronds"),
    ({"Zingiberaceae"}, "the leafy plant with its flower spike"),
    ({"Fabaceae"}, "one branch with compound leaves, flowers and seed pods"),
    ({"Asteraceae"}, "one flowering stem with its flower heads"),
    ({"Lamiaceae", "Acanthaceae"}, "one flowering stem with opposite leaves"),
    ({"Araceae"}, "the plant with its leaves and spathe"),
]

INSECT = {
    "Lepidoptera": ("moth", "the adult seen from above with wings spread"),
    "Odonata": ("dragonfly", "the adult seen from above with wings spread"),
    "Coleoptera": ("beetle", "the adult seen from above"),
    "Diptera": ("fly", "the adult seen from above with wings spread"),
    "Hymenoptera": ("wasp", "the adult seen from the side with wings spread"),
    "Hemiptera": ("true bug", "the adult seen from above"),
    "Orthoptera": ("grasshopper", "the adult seen from the side"),
    "Thysanoptera": ("thrips", "the adult seen from above with wings spread"),
    "Psocodea": ("barklouse", "the adult seen from above with wings spread"),
    "Blattodea": ("cockroach", "the adult seen from above"),
    "Phasmida": ("stick insect", "the adult seen from the side"),
    "Dermaptera": ("earwig", "the adult seen from above"),
    "Trichoptera": ("caddisfly", "the adult seen from above with wings spread"),
    "Neuroptera": ("lacewing", "the adult seen from above with wings spread"),
    "Mantodea": ("mantis", "the adult seen from the side"),
}
# where the insect sits in a realistic picture
INSECT_VIEW = {
    "Lepidoptera": "the adult resting with wings spread",
    "Odonata": "the adult resting on a twig with wings spread",
    "Coleoptera": "the adult on a leaf",
    "Diptera": "the adult resting on a leaf",
    "Hymenoptera": "the adult on a flower",
    "Hemiptera": "the adult on a leaf",
    "Orthoptera": "the adult on a grass stem",
    "Thysanoptera": "the adult on a leaf",
    "Psocodea": "the adult on bark",
    "Blattodea": "the adult on the ground",
    "Phasmida": "the adult on a twig",
    "Dermaptera": "the adult on the ground",
    "Trichoptera": "the adult resting on a leaf",
    "Neuroptera": "the adult resting on a leaf",
    "Mantodea": "the adult on a twig",
}

FAMILY_GROUP = {
    "Tephritidae": "fruit fly", "Culicidae": "mosquito", "Chironomidae": "non-biting midge", "Syrphidae": "hoverfly",
    "Drosophilidae": "fruit fly", "Muscidae": "house fly", "Sarcophagidae": "flesh fly", "Ceratopogonidae": "biting midge",
    "Cicadellidae": "leafhopper", "Delphacidae": "planthopper", "Membracidae": "treehopper", "Cicadidae": "cicada",
    "Coreidae": "leaf-footed bug", "Pentatomidae": "stink bug", "Miridae": "plant bug", "Lygaeidae": "seed bug",
    "Coccinellidae": "ladybird beetle", "Scarabaeidae": "scarab beetle", "Cerambycidae": "longhorn beetle",
    "Chrysomelidae": "leaf beetle", "Carabidae": "ground beetle", "Curculionidae": "weevil", "Braconidae": "braconid wasp",
    "Ichneumonidae": "ichneumon wasp", "Formicidae": "ant", "Apidae": "bee", "Vespidae": "hornet or wasp",
    "Crabronidae": "digger wasp", "Pompilidae": "spider wasp", "Acrididae": "grasshopper", "Gryllidae": "cricket",
    "Tettigoniidae": "katydid", "Gryllotalpidae": "mole cricket", "Libellulidae": "dragonfly", "Gomphidae": "dragonfly",
    "Aeshnidae": "dragonfly", "Macromiidae": "dragonfly", "Coenagrionidae": "damselfly", "Platycnemididae": "damselfly",
    "Chlorocyphidae": "damselfly", "Calopterygidae": "damselfly", "Lestidae": "damselfly", "Termitidae": "termite",
    "Rhinotermitidae": "termite", "Blattidae": "cockroach", "Ectobiidae": "cockroach", "Blaberidae": "cockroach",
    "Thripidae": "thrips", "Erebidae": "moth", "Noctuidae": "moth", "Crambidae": "moth", "Nolidae": "moth",
    "Geometridae": "moth", "Nepticulidae": "tiny moth", "Psychidae": "bagworm moth", "Gelechiidae": "moth",
    "Tortricidae": "moth", "Pterophoridae": "plume moth", "Pyralidae": "moth", "Sphingidae": "hawk moth",
    "Saturniidae": "giant silk moth", "Bombycidae": "silk moth", "Cossidae": "carpenter moth",
    "Limacodidae": "slug caterpillar moth", "Arctiidae": "tiger moth", "Lycaenidae": "butterfly",
    "Nymphalidae": "butterfly", "Papilionidae": "butterfly", "Pieridae": "butterfly", "Hesperiidae": "skipper butterfly",
    "Riodinidae": "butterfly", "Libytheidae": "butterfly", "Chrysopidae": "green lacewing", "Hemerobiidae": "brown lacewing",
    "Myrmeleontidae": "antlion", "Phasmatidae": "stick insect", "Forficulidae": "earwig", "Leptoceridae": "caddisfly",
    "Hydropsychidae": "caddisfly", "Psocidae": "barklouse", "Liposcelididae": "booklouse",
}


def article(word: str) -> str:
    return "an" if word[:1].lower() in "aeiou" else "a"


def plant_prompt(e: dict, style: str) -> str:
    habit = HABIT.get(e.get("habit") or "", "plant")
    part = next((text for families, text in PLANT_PART if e.get("family") in families), BRANCH)
    head = (f"{e['name']} (family {e.get('family') or 'unknown'}), "
            f"{article(habit)} {habit} of Bangladesh and South Asia: {part}")
    if style == "art":
        return f"Field-guide style botanical illustration of {head}, natural colours. {ART_STYLE}"
    return f"Photorealistic nature photograph of {head}, {REALISTIC_END}"


def insect_prompt(e: dict, style: str) -> str:
    group, view = INSECT.get(e.get("order") or "", ("insect", "the adult seen from above"))
    group = FAMILY_GROUP.get(e.get("family") or "", group)
    en = f" ({e['nameEn']})" if e.get("nameEn") else ""
    head = (f"{e['name']}{en} (family {e.get('family') or 'unknown'}, "
            f"order {e.get('order') or 'unknown'}), {article(group)} {group} of Bangladesh: ")
    if style == "art":
        return (f"Field-guide style entomological illustration of {head}{view}, "
                f"natural colours, accurate anatomy. {ART_STYLE}")
    return f"Photorealistic macro photograph of {head}{INSECT_VIEW.get(e.get('order') or '', 'the adult in the wild')}, {REALISTIC_END}"


def plant_subject(e: dict) -> str:
    habit = HABIT.get(e.get("habit") or "", "plant")
    part = next((text for families, text in PLANT_PART if e.get("family") in families), BRANCH)
    return (f"{e['name']} (family {e.get('family') or 'unknown'}), "
            f"{article(habit)} {habit} of Bangladesh and South Asia, {part}")


def insect_subject(e: dict) -> str:
    group, _ = INSECT.get(e.get("order") or "", ("insect", ""))
    group = FAMILY_GROUP.get(e.get("family") or "", group)
    en = f" ({e['nameEn']})" if e.get("nameEn") else ""
    view = INSECT_VIEW.get(e.get("order") or "", "the adult in the wild")
    return (f"{e['name']}{en} (family {e.get('family') or 'unknown'}, order {e.get('order') or 'unknown'}), "
            f"{article(group)} {group} of Bangladesh, {view}")


ROW_NAMES = ("Top", "Second", "Third", "Fourth", "Fifth", "Sixth")
GRID_STYLE = ("on a plain dark green background, every panel with rounded corners and a thin white border, "
              "no text, no labels, no numbers, no watermark. Every panel is a realistic nature photograph of a "
              "different species in its natural habitat, natural daylight, sharp focus, true-to-life colours, "
              "the whole subject centred inside its panel with clear margins. ")


def grid_prompt(subjects: list[str], cols: int) -> str:
    rows = -(-len(subjects) // cols)
    text = (f"One wide image made of {len(subjects)} separate photo panels in a {cols} by {rows} grid "
            f"({rows} rows of {cols} equal panels) {GRID_STYLE}")
    for r in range(rows):
        part = subjects[r * cols:(r + 1) * cols]
        text += f"{ROW_NAMES[r]} row, left to right: " + " ".join(
            f"{r * cols + i + 1}) {s}." for i, s in enumerate(part)) + " "
    return text.strip()


def todo(rows: list[dict], limit: int) -> list[dict]:
    """The next species without a picture, leaving out the ones set aside by --names."""
    kept = set(read_json(RESERVED)) if os.path.exists(RESERVED) else set()
    return [r for r in rows if r["slug"] not in kept and not have_picture(r["slug"])][:limit]


def reserved_rows(rows: list[dict], limit: int) -> list[dict]:
    """The species set aside by --names that still have no picture."""
    kept = set(read_json(RESERVED)) if os.path.exists(RESERVED) else set()
    return [r for r in rows if r["slug"] in kept and not have_picture(r["slug"])][:limit]


def write_grids(rows: list[dict], count: int, cols: int, per: int) -> None:
    # with a name list set aside, the grid prompts belong to that list
    chosen = reserved_rows(rows, count * per) or todo(rows, count * per)
    grids = []
    for g in range(count):
        part = chosen[g * per:(g + 1) * per]
        if len(part) < per:
            break
        subjects = [plant_subject(e) if e.get("group") == "plants" else insect_subject(e) for e in part]
        grids.append({"grid": g + 1, "file": f"grid-{g + 1:02d}.jpg", "cols": cols, "rows": -(-per // cols),
                      "slugs": [e["slug"] for e in part],
                      "panels": [{"n": i + 1, "slug": e["slug"], "name": e["name"], "nameBn": e.get("nameBn") or ""}
                                 for i, e in enumerate(part)],
                      "prompt": grid_prompt(subjects, cols)})
    write_json(os.path.join(WORK, "in", "grid-prompts.json"), grids)
    lines = []
    for grid in grids:
        lines.append(f"=== গ্রিড {grid['grid']} — ফাইল: {grid['file']} ===")
        lines.append(grid["prompt"])
        lines.append("প্যানেলের ক্রম (উপরের সারি বাম থেকে ডানে, তারপর নিচের সারি):")
        lines += [f"  {p['n']}) {p['slug']} — {p['name']} ({p['nameBn']})" for p in grid["panels"]]
        lines.append("")
    with open(os.path.join(WORK, "in", "grid-prompts.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    print(len(grids), "grid prompts for", len(grids) * per, "species ->",
          os.path.relpath(os.path.join(WORK, "in", "grid-prompts.txt"), ROOT))


def load(style: str) -> list[dict]:
    out: list[dict] = []
    seen: set[str] = set()
    everything = os.path.join(WORK, "in", "illustration-input.json")
    paths = ([everything] if os.path.exists(everything)
             else [os.path.join(WORK, "in", f"{name}.json") for name in LISTS])
    for path in paths:
        if not os.path.exists(path):
            continue
        for e in read_json(path):
            if e["slug"] in seen:
                continue
            seen.add(e["slug"])
            out.append({"slug": e["slug"], "name": e["name"], "nameBn": e.get("nameBn") or "", "style": style,
                        "group": e.get("group"), "family": e.get("family") or "", "order": e.get("order") or "",
                        "habit": e.get("habit") or "", "nameEn": e.get("nameEn") or "",
                        "prompt": plant_prompt(e, style) if e.get("group") == "plants" else insect_prompt(e, style)})
    return out


def have_picture(slug: str) -> bool:
    return (os.path.exists(os.path.join(RAW_DIR, slug + ".jpg"))
            or any(os.path.exists(os.path.join(ROOT, "public", "illustrations", folder, slug + ".jpg"))
                   for folder in ("species-realistic", "species")))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--next", type=int, default=0, help="print the next N species without a picture (slug<TAB>prompt)")
    ap.add_argument("--style", choices=("realistic", "art"), default="realistic")
    ap.add_argument("--grids", type=int, default=0, help="write prompts for N grid pictures (10 species each)")
    ap.add_argument("--cols", type=int, default=5, help="panels per row in a grid picture")
    ap.add_argument("--names", type=int, default=0, help="write the next N species without a picture as a name list")
    args = ap.parse_args()
    rows = load(args.style)
    if args.names:
        chosen = todo(rows, args.names)
        path = os.path.join(WORK, "in", "names.txt")
        with open(path, "w", encoding="utf-8") as fh:
            fh.write("\n".join(f"{i}) {r['name']} — {r['nameBn']}" for i, r in enumerate(chosen, 1)) + "\n")
        write_json(RESERVED, [r["slug"] for r in chosen])
        print(len(chosen), "names ->", os.path.relpath(path, ROOT), "(kept aside in", os.path.relpath(RESERVED, ROOT) + ")")
        return
    if args.grids:
        write_grids(rows, args.grids, args.cols, args.cols * 2)
        return
    if args.next:
        chosen = todo(rows, args.next)
        for r in chosen:
            print(f"{r['slug']}\t{r['prompt']}")
        print(f"# {len(chosen)} of {len(todo(rows, len(rows)))} species without a picture", file=sys.stderr)
        return
    write_json(os.path.join(WORK, "in", "illustration-prompts.json"), rows)
    done = sum(1 for r in rows if have_picture(r["slug"]))
    print(len(rows), "prompts;", done, "species already have a picture;", len(rows) - done, "to do")


if __name__ == "__main__":
    main()
