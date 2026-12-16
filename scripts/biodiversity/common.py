"""Shared helpers for the biodiversity data-fetch jobs (run on GitHub Actions).

The sandbox cannot reach biodiversity data sources directly, so these scripts run
on a GitHub-hosted runner and commit their normalised JSON output to
`biodiversity-work/out/<job>/` on the working branch.
"""
from __future__ import annotations

import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "ruposhibangla-biodiversity-fetch/1.0 (https://ruposhibangla.org; data import)"

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WORK = os.path.join(ROOT, "biodiversity-work")
OUT = os.path.join(WORK, "out")


def out_dir(job: str) -> str:
    path = os.path.join(OUT, job)
    os.makedirs(path, exist_ok=True)
    return path


def http_get(url: str, params: dict | None = None, *, headers: dict | None = None,
             retries: int = 5, timeout: int = 90, delay: float = 0.0,
             accept: str = "application/json") -> tuple[int, dict, bytes]:
    """GET with polite pacing and exponential backoff. Returns (status, headers, body)."""
    if params:
        url = url + ("&" if "?" in url else "?") + urllib.parse.urlencode(params, doseq=True)
    hdrs = {"User-Agent": UA, "Accept": accept}
    if headers:
        hdrs.update(headers)
    last: Exception | None = None
    for attempt in range(retries):
        if delay:
            time.sleep(delay)
        req = urllib.request.Request(url, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.status, dict(resp.headers.items()), resp.read()
        except urllib.error.HTTPError as exc:  # noqa: PERF203
            if exc.code in (400, 404, 410, 422):
                return exc.code, dict(exc.headers.items()) if exc.headers else {}, b""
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
