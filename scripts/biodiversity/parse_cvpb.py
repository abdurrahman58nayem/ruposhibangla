#!/usr/bin/env python3
"""Parse the raw CVPB family posts into one record per taxon.

Input : biodiversity-work/out/cvpb/posts-*.json  (from fetch_cvpb.py)
Output: biodiversity-work/out/cvpb-plants/plants.json and report.txt

Each table row of a family post is:
  <accepted name in bold> <author, citation><refs>; [<synonym in italics>; ...]
  <vernacular name>; <growth habit>; <voucher><refs>
Rows without a vernacular name and/or voucher are common, so the trailing fields are
identified by position and by a small habit vocabulary rather than by count.
"""
from __future__ import annotations

import glob
import html
import json
import os
import re
import sys
import unicodedata
from collections import Counter

sys.path.insert(0, os.path.dirname(__file__))
from common import log, out_dir, read_json, write_json  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "biodiversity-work", "out", "cvpb")

HABIT_WORDS = {
    "herb", "herbs", "tree", "trees", "shrub", "shrubs", "climber", "climbers", "epiphyte", "epiphytes",
    "lithophyte", "lithophytes", "geophyte", "geophytes", "palm", "palms", "bamboo", "bamboos", "creeper",
    "creepers", "vine", "vines", "liana", "lianas", "parasite", "parasites", "saprophyte", "saprophytes",
    "subshrub", "subshrubs", "undershrub", "undershrubs", "helophyte", "helophytes", "hydrosubshrub",
    "scrambling", "prostrate", "annual", "perennial", "aquatic", "epiphytic", "terrestrial", "tufted",
    "rhizomatous", "bulbous", "fern", "ferns", "cycad", "conifer", "grass", "sedge", "shrublet", "forb",
    "succulent", "halophyte", "hydrophyte", "tuberous", "pseudobulbous", "hemiparasitic",
    "hydrogeophyte", "hemi-epiphytic", "epilithic", "rupicolous", "lithophytic", "epiphytic", "shrubby", "tree-like", "hemi-parasite", "hemiparasite", "mycoheterotrophic", "small",
    "medium-sized", "large", "dwarf", "giant", "climbing", "trailing", "twining", "straggling", "decumbent",
    "erect", "rosulate", "caespitose", "arborescent", "woody", "herbaceous",
}
SYN_RE = re.compile(r"^[A-Z][a-z]+(?:\s+[×x]\s+)?\s+[a-z][A-Za-z×\-.]*(?:\s+(?:subsp\.|var\.|f\.)?\s*[a-z][A-Za-z×\-.]*)?\s.*\(\d{4}\)")
# accepted name at the start of the first field: Genus epithet [rank infra]
NAME_RE = re.compile(
    r"^([A-Z][a-z]+)\s+((?:×\s*)?[a-z][a-z\-]*)(?:\s+(subsp\.|var\.|f\.|forma)\s+([a-z][a-z\-]*))?(?=$|[\s.,(])"
)
# a second, unmarked name glued to the citation of the first one (broken italics)
EMBEDDED_SYN_RE = re.compile(r"(?<=\(\d{4}\))\s+([A-Z][a-z]+(?:\s+[×x]\s+)?\s+[a-z][a-z\-]*(?:\s+(?:subsp\.|var\.|f\.)\s+[a-z][a-z\-]*)?\s.*\(\d{4}\).*)$")


def strip_tags(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s)


def cell_text(h: str) -> str:
    """Plain text with markers: \\x01ref\\x02, \\x03name\\x04, \\x05synonym\\x06."""
    h = re.sub(r"<sup\b[^>]*>(.*?)</sup>", lambda m: "\x01" + strip_tags(m.group(1)) + "\x02", h, flags=re.S | re.I)
    h = re.sub(r"<(strong|b)\b[^>]*>(.*?)</\1>", lambda m: "\x03" + m.group(2) + "\x04", h, flags=re.S | re.I)
    h = re.sub(r"<(em|i)\b[^>]*>(.*?)</\1>", lambda m: "\x05" + m.group(2) + "\x06", h, flags=re.S | re.I)
    t = html.unescape(strip_tags(h)).replace("\xa0", " ")
    return re.sub(r"[ \t\r\n]+", " ", t).strip()


def clean(s: str) -> str:
    s = re.sub(r"[\x01\x02\x03\x04\x05\x06]", "", s)
    return re.sub(r"\s+", " ", s).strip().strip(",").strip()


CONNECTORS = {"or", "and"}


def is_habit(s: str) -> bool:
    t = clean(s).lower().strip(".")
    if not t or len(t) > 60 or re.search(r"\d", t):
        return False
    tokens = [re.sub(r"[^a-z\-]", "", w) for w in re.split(r"[\s,]+", t)]
    tokens = [w for w in tokens if w and w not in CONNECTORS]
    if not tokens:
        return False
    for w in tokens:
        if w in HABIT_WORDS:
            continue
        if w.endswith("s") and w[:-1] in HABIT_WORDS:
            continue
        return False
    return True


def split_fields(text: str) -> list[str]:
    """Split on ';' but not inside parentheses (vouchers such as 'Yusuf 867 (BCSIRH: holo.; HCU: iso.)')."""
    out, depth, cur = [], 0, []
    for ch in text:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        if ch == ";" and depth == 0:
            out.append("".join(cur).strip())
            cur = []
        else:
            cur.append(ch)
    out.append("".join(cur).strip())
    return out


def split_glued_habit(c: str) -> tuple[str, str]:
    """'Herb. Robayda 1608', 'Tree, GMH 5007', 'Shrub20172911' -> (habit, voucher)."""
    for rx in (
        r"^([A-Za-z][A-Za-z ,]*?)\.\s+(.+)$",
        r"^([A-Za-z][A-Za-z ]*?),\s+(.+)$",
        r"^([A-Za-z]+(?: or [A-Za-z]+)?)(?=[A-Z0-9])(.+)$",
    ):
        m = re.match(rx, c)
        if m and is_habit(m.group(1)):
            return clean(m.group(1)), clean(m.group(2))
    return "", c


def parse_row(slug: str, title: str, link: str, cats: list, cell_html: str) -> dict | None:
    text = cell_text(cell_html)
    refs = re.findall(r"\x01([^\x02]*)\x02", text)
    refs = [r.strip() for r in refs if r.strip() and r.strip() != "*"]
    text = re.sub(r"\x01[^\x02]*\x02", "", text)
    parts = split_fields(text)

    synonyms: list[str] = []
    # the first field: accepted name, author + citation, sometimes a glued synonym
    first = parts[0]
    for span in re.findall(r"\x05(.*?)\x06", first, flags=re.S):
        syn = clean(span)
        if syn:
            synonyms.append(syn)
    first = re.sub(r"\x05.*?\x06", " ", first, flags=re.S)
    first = clean(first)
    m = NAME_RE.match(first)
    if not m:
        return None
    genus, epithet, rank, infra = m.group(1), m.group(2).replace("× ", "×").strip(), m.group(3) or "", m.group(4) or ""
    author = first[m.end():].strip()
    if not rank:
        # 'Abrus precatorius L. var. albo-spermum Hassan ...' — rank + epithet after the species author
        late = re.search(r"(?<![\w(])(subsp\.?|var\.?)\s*([a-z][a-z\-]*)(?![\w-])", author)
        if late:
            rank = "subsp." if late.group(1).startswith("subsp") else "var."
            infra = late.group(2)
    accepted = " ".join(x for x in (genus, epithet, rank, infra) if x)
    emb = EMBEDDED_SYN_RE.search(author)
    if emb:
        synonyms.append(clean(emb.group(1)))
        author = author[: emb.start()].strip()

    middle: list[str] = []
    for p in parts[1:]:
        if "\x05" in p:
            syn = clean(p)
            if syn:
                synonyms.append(syn)
        else:
            middle.append(p)

    # trailing fields: the last habit-like field ends the vernacular; whatever follows is the voucher
    habit = ""
    habit_idx = None
    for i, p in enumerate(middle):
        if is_habit(p):
            habit_idx = i
    if habit_idx is not None:
        habit = clean(middle[habit_idx])
        head, tail = middle[:habit_idx], middle[habit_idx + 1:]
    else:
        head, tail = middle[:-1], middle[-1:]

    voucher_parts = []
    for t in tail:
        c = clean(t)
        if not c:
            continue
        if SYN_RE.match(c):
            synonyms.append(c)
            continue
        h, v = split_glued_habit(c)
        if h and not habit:
            habit = h
        if v:
            voucher_parts.append(v)
    voucher = "; ".join(voucher_parts)

    vernacular_parts = []
    for p in head:
        c = clean(p)
        if not c:
            continue
        if SYN_RE.match(c):
            synonyms.append(c)
            continue
        glued = re.match(r"^(.*),\s*([^,]+)$", c)
        if glued and is_habit(glued.group(2)):
            if not habit:
                habit = clean(glued.group(2))
            c = clean(glued.group(1))
        if c:
            vernacular_parts.append(c)
    vernacular = "; ".join(vernacular_parts)

    return {
        "family": title.strip().title(),
        "familySlug": slug,
        "url": link,
        "cats": cats,
        "accepted": accepted,
        "genus": genus,
        "epithet": epithet,
        "rank": rank,
        "infra": infra,
        "author": author,
        "synonyms": synonyms,
        "vernacular": vernacular,
        "habit": habit,
        "voucher": voucher,
        "refs": refs,
    }


def main() -> None:
    posts = []
    for p in sorted(glob.glob(os.path.join(SRC, "posts-*.json"))):
        posts += read_json(p)["posts"]
    plants = []
    anomalies = []
    for post in posts:
        content = (post.get("content") or {}).get("rendered", "")
        title = html.unescape(strip_tags((post.get("title") or {}).get("rendered", "")))
        for m in re.finditer(r"<tr\b[^>]*>(.*?)</tr>", content, flags=re.S | re.I):
            tds = re.findall(r"<td\b[^>]*>(.*?)</td>", m.group(1), flags=re.S | re.I)
            if len(tds) < 2:
                anomalies.append(f"{post['slug']}: row with {len(tds)} cells")
                continue
            rec = parse_row(post["slug"], title, post.get("link", ""), post.get("categories", []), tds[1])
            if rec is None:
                anomalies.append(f"{post['slug']}: no accepted name")
                continue
            plants.append(rec)

    out = out_dir("cvpb-plants")
    write_json(os.path.join(out, "plants.json"), plants)

    names = Counter(p["accepted"] for p in plants)
    dups = [n for n, c in names.items() if c > 1]
    genera = {p["genus"] for p in plants}
    families = {p["familySlug"] for p in plants}
    species = sum(1 for p in plants if not p["rank"])
    infra = len(plants) - species
    habits = Counter(p["habit"] or "(none)" for p in plants)
    bangla = [p for p in plants if re.search(r"[\u0980-\u09FF]", p["vernacular"])]
    no_name = re.compile(r"^[A-Z][a-z]+ [a-z][A-Za-z×\-.]*( var\. | subsp\. | f\. )?")
    suspicious = [p for p in plants if p["vernacular"] and no_name.match(p["vernacular"]) and re.search(r"\(\d{4}\)", p["vernacular"])]
    report = [
        f"posts {len(posts)} rows {len(plants)} unique names {len(names)} duplicate names {len(dups)}",
        f"families {len(families)} genera {len(genera)} species-rank {species} infraspecific {infra}",
        f"with vernacular {sum(1 for p in plants if p['vernacular'])} with synonyms {sum(1 for p in plants if p['synonyms'])} "
        f"with voucher {sum(1 for p in plants if p['voucher'])} with habit {sum(1 for p in plants if p['habit'])}",
        f"vernacular in Bangla script {len(bangla)}; vernacular that looks like a scientific name {len(suspicious)}",
        "habits: " + ", ".join(f"{h}={c}" for h, c in habits.most_common(40)),
        f"anomalies {len(anomalies)}",
    ]
    report += anomalies[:60]
    report += [f"dup: {n} x{names[n]}" for n in dups[:40]]
    report += [f"suspicious vernacular: {p['accepted']} :: {p['vernacular']}" for p in suspicious[:40]]
    report += [f"bangla vernacular: {p['accepted']} :: {p['vernacular']}" for p in bangla[:20]]
    with open(os.path.join(out, "report.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(report) + "\n")
    log("\n".join(report[:6]))


if __name__ == "__main__":
    main()
