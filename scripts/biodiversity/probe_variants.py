#!/usr/bin/env python3
"""Diagnostic: why do some image hosts answer 403 to the probe? Try a few request variants.

Usage: probe_variants.py --job probe-variants --from media-plants-e0 [--from media-plants-e1 ...]
Reads the media.json of each --from job, takes the candidates that did not probe OK and
prints the status of five request variants for a sample of them.
"""
from __future__ import annotations

import argparse
import collections
import os
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from common import UA, log, out_dir, read_json  # noqa: E402

BROWSER_UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/126.0 Safari/537.36")
VARIANTS = {
    "ua+range": {"User-Agent": UA, "Accept": "image/*", "Range": "bytes=0-2047"},
    "ua": {"User-Agent": UA, "Accept": "image/*"},
    "browser": {"User-Agent": BROWSER_UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"},
    "browser+referer": {"User-Agent": BROWSER_UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8",
                        "Referer": "https://www.gbif.org/"},
    "browser+range": {"User-Agent": BROWSER_UA, "Accept": "image/*", "Range": "bytes=0-2047"},
}


def try_one(url: str, headers: dict) -> dict:
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            body = resp.read(512)
            return {"status": resp.status, "ctype": resp.headers.get("Content-Type", ""), "len": len(body),
                    "server": resp.headers.get("Server", "")}
    except urllib.error.HTTPError as exc:
        return {"status": exc.code, "server": exc.headers.get("Server", ""),
                "body": exc.read(200).decode("utf-8", "replace")[:120]}
    except Exception as exc:  # noqa: BLE001
        return {"status": 0, "error": repr(exc)[:100]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--job", required=True)
    ap.add_argument("--from", dest="sources", action="append", default=[])
    ap.add_argument("--per-host", type=int, default=2)
    args = ap.parse_args()
    by_host: dict[str, list[str]] = collections.defaultdict(list)
    ok_hosts: set[str] = set()
    for src in args.sources:
        data = read_json(os.path.join(out_dir(src), "media.json"))
        for row in data.values():
            for c in row.get("candidates") or []:
                if c.get("ok"):
                    ok_hosts.add(c.get("host") or "")
                elif c.get("url") not in by_host[c.get("host") or ""]:
                    by_host[c.get("host") or ""].append(c["url"])
    log("hosts with a working image:", sorted(ok_hosts))
    log("hosts without:", {h: len(u) for h, u in sorted(by_host.items(), key=lambda kv: -len(kv[1]))})
    for host, urls in sorted(by_host.items(), key=lambda kv: -len(kv[1])):
        for url in urls[:args.per_host]:
            res = {name: try_one(url, headers) for name, headers in VARIANTS.items()}
            log(host, url[:110], res)
    log("done")


if __name__ == "__main__":
    main()
