#!/usr/bin/env python3
"""CC0 / CC BY photographs from iNaturalist for species that still have no image.

Input : JSON list of {"key": str, "name": "<binomial>", "synonyms": ["<binomial>", ...],
                      "group": "plants" | "insects"}
Output: biodiversity-work/out/<job>/inat.json  ({key: {"key", "name", "matched", "taxon", "scope",
                                                      "candidates": [...]}})

For every species the script
  1. resolves the name to an iNaturalist taxon (`/v1/taxa?q=` also matches synonyms; the
     synonyms of the record are tried when the accepted name is unknown to iNaturalist),
  2. asks for research-grade observations with photos — first inside Bangladesh (place
     7154), then anywhere. Only photos whose own licence is CC0 or CC BY are kept (the
     licences the project decided to use); insects must be wild (not captive) observations,
  3. probes each kept photo (HTTP 200/206 + image/*) and stores its 1024 px rendition.

The job is resumable: species already in the output file are skipped (use --redo to refetch).
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from common import UA, STATS, get_json, log, out_dir, read_json, write_json  # noqa: E402

API = "https://api.inaturalist.org/v1/observations"
TAXA = "https://api.inaturalist.org/v1/taxa"
BD_PLACE = 7154
FREE = {"cc0": ("CC0", "https://creativecommons.org/publicdomain/zero/1.0/"),
        "cc-by": ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")}
ICONIC = {"plants": "Plantae", "insects": "Insecta"}
# photos are served from the open-data bucket (older API answers name static.inaturalist.org)
PHOTO_HOST = re.compile(r"^https://(?:inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)/photos/(\d+)/$")
PROBE_TIMEOUT = 30.0


def probe(url: str) -> dict:
    """Is the image really served? (a ranged GET: status 200/206, an image type, a body)"""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*", "Range": "bytes=0-2047"})
    try:
        with urllib.request.urlopen(req, timeout=PROBE_TIMEOUT) as resp:
            ctype = resp.headers.get("Content-Type", "")
            body = resp.read(2048)
            return {"ok": resp.status in (200, 206) and ctype.lower().startswith("image/") and bool(body),
                    "status": resp.status, "contentType": ctype}
    except urllib.error.HTTPError as exc:
        return {"ok": False, "status": exc.code, "contentType": ""}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "status": 0, "contentType": "", "error": repr(exc)[:120]}


def resolve(name: str, group: str, delay: float) -> dict | None:
    """The iNaturalist taxon of a scientific name (the name itself or a synonym of it)."""
    status, _, data = get_json(TAXA, {"q": name, "rank": "species", "per_page": 5, "locale": "en"},
                               delay=delay, retries=4, timeout=90, wait_429=90)
    if status != 200 or not data:
        log("taxa failed", name, status)
        return None
    want = ICONIC.get(group, "")
    hits = [t for t in data.get("results") or [] if t.get("name") == name or t.get("matched_term") == name]
    # a name that is accepted somewhere comes before one that is only a synonym;
    # a homonym in another kingdom comes last
    hits.sort(key=lambda t: (0 if t.get("name") == name else 1, 0 if t.get("iconic_taxon_name") == want else 1))
    return hits[0] if hits else None


def observations(taxon_id: int, place: int | None, per_page: int, delay: float, wild: bool) -> list[dict]:
    params = {"taxon_id": taxon_id, "photos": "true", "photo_license": "cc0,cc-by", "quality_grade": "research",
              "order_by": "votes", "per_page": per_page, "locale": "en"}
    if wild:
        params["captive"] = "false"
    if place:
        params["place_id"] = place
    status, _, data = get_json(API, params, delay=delay, retries=4, timeout=90, wait_429=90)
    if status != 200 or not data:
        log("observations failed", taxon_id, place, status)
        return []
    return data.get("results") or []


def photo_candidates(obs: dict, scope: str) -> list[dict]:
    out: list[dict] = []
    user = obs.get("user") or {}
    for ph in obs.get("photos") or []:
        code = (ph.get("license_code") or "").lower()
        if code not in FREE:
            continue
        dims = ph.get("original_dimensions") or {}
        width, height = int(dims.get("width") or 0), int(dims.get("height") or 0)
        if max(width, height) < 600:
            continue
        square = ph.get("url") or ""
        base, _, fname = square.rpartition("/")
        ext = fname.rsplit(".", 1)[-1].lower() if "." in fname else "jpg"
        base += "/"
        m = PHOTO_HOST.match(base)
        if not m:
            continue
        base = f"https://inaturalist-open-data.s3.amazonaws.com/photos/{m.group(1)}/"
        licence, licence_url = FREE[code]
        out.append({
            "url": base + "large." + ext, "orig": base + "original." + ext,
            "host": "inaturalist-open-data.s3.amazonaws.com",
            "license": licence, "licenseUrl": licence_url,
            "creator": ph.get("attribution_name") or user.get("name") or user.get("login") or "",
            "attribution": ph.get("attribution") or "",
            "references": obs.get("uri") or f"https://www.inaturalist.org/observations/{obs.get('id')}",
            "occurrenceKey": obs.get("id"), "basisOfRecord": "HUMAN_OBSERVATION",
            "eventDate": obs.get("observed_on") or "", "year": int((obs.get("observed_on") or "0000")[:4] or 0),
            "country": obs.get("place_guess") or "", "stateProvince": "", "locality": "",
            "scope": scope, "faves": int(obs.get("faves_count") or 0),
            "width": width, "height": height,
        })
    return out


def process(entry: dict, per_page: int, delay: float) -> dict:
    group = entry.get("group") or "plants"
    wild = group != "plants"
    names = [entry["name"]] + [s for s in entry.get("synonyms") or [] if s != entry["name"]]
    tried: list[str] = []
    for name in names:
        tried.append(name)
        taxon = resolve(name, group, delay)
        if not taxon:
            continue
        for place, scope in ((BD_PLACE, "BD"), (None, "global")):
            cands: list[dict] = []
            for obs in observations(taxon["id"], place, per_page, delay, wild):
                cands += photo_candidates(obs, scope)
            good = []
            for c in cands[:6]:
                c.update(probe(c["url"]))
                if c["ok"]:
                    good.append(c)
                time.sleep(0.2)
            if good:
                good.sort(key=lambda c: (-c["faves"], -c["width"]))
                return {"key": entry["key"], "name": entry["name"], "matched": name, "taxon": taxon.get("name") or "",
                        "scope": scope, "candidates": good, "tried": tried}
        break       # the name is an iNaturalist taxon; its synonyms lead to the same observations
    return {"key": entry["key"], "name": entry["name"], "matched": "", "taxon": "", "scope": "",
            "candidates": [], "tried": tried}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, action="append", help="JSON list of species (repeatable)")
    ap.add_argument("--job", required=True)
    ap.add_argument("--delay", type=float, default=1.2,
                    help="seconds between API requests (iNaturalist asks for at most 100 per minute)")
    ap.add_argument("--per-page", type=int, default=5)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--redo", action="store_true")
    args = ap.parse_args()

    entries: list[dict] = []
    for path in args.input:
        entries += read_json(path)
    seen: set[str] = set()
    entries = [e for e in entries if not (e["key"] in seen or seen.add(e["key"]))]
    out_path = os.path.join(out_dir(args.job), "inat.json")
    out: dict[str, dict] = {} if args.redo or not os.path.exists(out_path) else read_json(out_path)
    todo = [e for e in entries if e["key"] not in out]
    if args.limit:
        todo = todo[:args.limit]
    log("species", len(entries), "already done", len(out), "to do", len(todo))
    for i, entry in enumerate(todo, 1):
        try:
            out[entry["key"]] = process(entry, args.per_page, args.delay)
        except Exception as exc:  # noqa: BLE001
            log("failed", entry["key"], repr(exc)[:160])
            out[entry["key"]] = {"key": entry["key"], "name": entry["name"], "matched": "", "taxon": "", "scope": "",
                                 "candidates": [], "error": repr(exc)[:160]}
        if i % 25 == 0 or i == len(todo):
            write_json(out_path, out)
            hits = sum(1 for v in out.values() if v.get("candidates"))
            log(f"{i}/{len(todo)} done; with photo {hits}; requests {STATS['requests']}, throttled {STATS['throttled']}")
    write_json(out_path, out)
    bd = sum(1 for v in out.values() if v.get("scope") == "BD")
    elsewhere = sum(1 for v in out.values() if v.get("scope") == "global")
    log("saved", len(out), "species; Bangladesh photo", bd, "; photo from elsewhere", elsewhere,
        "; none", len(out) - bd - elsewhere, "; requests", STATS["requests"], "throttled", STATS["throttled"])


if __name__ == "__main__":
    main()
