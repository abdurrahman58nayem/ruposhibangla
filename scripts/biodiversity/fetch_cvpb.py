#!/usr/bin/env python3
"""Download the CVPB family posts (WordPress REST) as raw JSON.

The site throttles hard (HTTP 429 after a handful of requests), so this makes only
three requests, spaced out, and caches each page on disk. Parsing happens locally.

Output: biodiversity-work/out/cvpb/posts-<page>.json and summary.txt
"""
from __future__ import annotations

import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from common import http_get, log, out_dir, write_json  # noqa: E402

WP = "https://eflorabd.natureinfo.com.bd/wp-json/wp/v2"
FIELDS = "id,slug,link,title,categories,content,date,modified"
PACE_SECONDS = 25


def load_cached(path: str):
    if not (os.path.exists(path) and os.path.getsize(path) > 1000):
        return None
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def main() -> None:
    out = out_dir("cvpb")
    page = 1
    total_pages = 1
    first = True
    while page <= total_pages:
        path = os.path.join(out, f"posts-{page}.json")
        cached = load_cached(path)
        if cached:
            log("cached", path, len(cached.get("posts", [])), "posts")
            total_pages = int(cached.get("_total_pages", 1))
            page += 1
            continue
        time.sleep(2 if first else PACE_SECONDS)
        first = False
        status, headers, body = http_get(
            f"{WP}/posts",
            {"per_page": 100, "page": page, "_fields": FIELDS},
            retries=8, timeout=180, wait_429=90,
        )
        if status != 200:
            raise SystemExit(f"CVPB returned {status} for page {page}")
        posts = json.loads(body.decode("utf-8", "replace"))
        total_pages = int(headers.get("X-WP-TotalPages") or headers.get("x-wp-totalpages") or 1)
        total = int(headers.get("X-WP-Total") or headers.get("x-wp-total") or len(posts))
        write_json(path, {"_total": total, "_total_pages": total_pages, "posts": posts})
        log("fetched page", page, "of", total_pages, "posts", len(posts), "bytes", len(body))
        page += 1

    lines = []
    all_posts = []
    for p in range(1, total_pages + 1):
        data = load_cached(os.path.join(out, f"posts-{p}.json"))
        if data:
            all_posts.extend(data["posts"])
    for post in all_posts:
        content = (post.get("content") or {}).get("rendered", "")
        rows = len(re.findall(r"<tr\b", content, flags=re.I))
        title = (post.get("title") or {}).get("rendered", "")
        lines.append(f"{post['id']}|{post['slug']}|{title}|cats={post.get('categories')}|len={len(content)}|rows={rows}")
    with open(os.path.join(out, "summary.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    log("posts", len(all_posts), "rows", sum(int(re.search(r"rows=(\d+)", l).group(1)) for l in lines))


if __name__ == "__main__":
    main()
