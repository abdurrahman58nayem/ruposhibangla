"""Shared helpers for the biodiversity data-fetch jobs (run on GitHub Actions).

The sandbox cannot reach biodiversity data sources directly, so these scripts run
on a GitHub-hosted runner and commit their normalised JSON output to
`biodiversity-work/out/<job>/` on the working branch.
"""
from __future__ import annotations

import gzip
import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "ruposhibangla-biodiversity-fetch/1.0 (https://ruposhibangla.org; data import)"

# request counters, so that a job can report how often it was throttled
STATS = {"requests": 0, "throttled": 0, "retry_after": []}

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WORK = os.path.join(ROOT, "biodiversity-work")
OUT = os.path.join(WORK, "out")


def out_dir(job: str) -> str:
    path = os.path.join(OUT, job)
    os.makedirs(path, exist_ok=True)
    return path


def http_get(url: str, params: dict | None = None, *, headers: dict | None = None,
             retries: int = 5, timeout: int = 90, delay: float = 0.0,
             accept: str = "application/json", wait_429: float = 60.0) -> tuple[int, dict, bytes]:
    """GET with polite pacing and exponential backoff. Returns (status, headers, body).

    A 429 is retried with a long wait (the source's own `Retry-After` when given),
    because the checklist site throttles hard.
    """
    if params:
        url = url + ("&" if "?" in url else "?") + urllib.parse.urlencode(params, doseq=True)
    hdrs = {"User-Agent": UA, "Accept": accept, "Accept-Encoding": "gzip"}
    if headers:
        hdrs.update(headers)
    last: Exception | None = None
    for attempt in range(retries):
        if delay:
            time.sleep(delay)
        STATS["requests"] += 1
        req = urllib.request.Request(url, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read()
                headers_out = dict(resp.headers.items())
                if headers_out.get("Content-Encoding", "").lower() == "gzip":
                    body = gzip.decompress(body)
                return resp.status, headers_out, body
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 404, 410, 422):
                return exc.code, dict(exc.headers.items()) if exc.headers else {}, b""
            if exc.code == 429 and attempt < retries - 1:
                retry_after = 0.0
                try:
                    retry_after = float((exc.headers or {}).get("Retry-After", "0"))
                except ValueError:
                    retry_after = 0.0
                STATS["throttled"] += 1
                STATS["retry_after"].append(retry_after)
                pause = max(retry_after, wait_429 * (attempt + 1)) + random.random() * 5
                log(f"429 from {url.split('?')[0]} — retry-after {retry_after:.0f}s, waiting {pause:.0f}s "
                    f"(attempt {attempt + 1}/{retries})")
                time.sleep(pause)
                continue
            last = exc
        except Exception as exc:  # network errors, timeouts, truncated reads
            last = exc
        time.sleep(min(60, (2 ** attempt) * 1.5) + random.random())
    raise RuntimeError(f"GET failed after {retries} attempts: {url} ({last})")


def get_json(url: str, params: dict | None = None, **kw):
    status, headers, body = http_get(url, params, **kw)
    if status != 200:
        return status, headers, None
    return status, headers, json.loads(body.decode("utf-8", "replace"))


def write_json(path: str, data) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))


def read_json(path: str):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def log(*args) -> None:
    print(*args, flush=True)
