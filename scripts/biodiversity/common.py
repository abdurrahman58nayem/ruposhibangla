"""Shared helpers for the biodiversity data-fetch jobs (run on GitHub Actions).

The sandbox cannot reach biodiversity data sources directly, so these scripts run
on a GitHub-hosted runner and commit their normalised JSON output to
`biodiversity-work/out/<job>/` on the working branch.
"""
from __future__ import annotations

import glob
import gzip
import json
import os
import random
import re
import threading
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


def header(headers: dict, name: str, default: str = "") -> str:
    """Header lookup that ignores the case of the name."""
    name = name.lower()
    for k, v in headers.items():
        if k.lower() == name:
            return v
    return default


def http_get(url: str, params: dict | None = None, *, headers: dict | None = None,
             retries: int = 5, timeout: int = 90, delay: float = 0.0,
             accept: str = "application/json", wait_429: float = 60.0,
             retry_429: bool = True) -> tuple[int, dict, bytes]:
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
                if body[:2] == b"\x1f\x8b":      # gzip (some servers send a lower-case header)
                    body = gzip.decompress(body)
                return resp.status, headers_out, body
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 404, 410, 422):
                return exc.code, dict(exc.headers.items()) if exc.headers else {}, b""
            if exc.code == 429 and not retry_429:
                return 429, dict(exc.headers.items()) if exc.headers else {}, b""
            if exc.code == 429 and attempt < retries - 1:
                retry_after = 0.0
                try:
                    retry_after = float(header(dict(exc.headers.items()) if exc.headers else {}, "Retry-After", "0"))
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
    """GET + JSON. A 200 response that is not JSON (an error page from a proxy) is retried."""
    tries = kw.pop("json_retries", 2)
    for attempt in range(tries + 1):
        status, headers, body = http_get(url, params, **kw)
        if status != 200:
            return status, headers, None
        try:
            return status, headers, json.loads(body.decode("utf-8", "replace"))
        except ValueError:
            if attempt == tries:
                raise
            log(f"non-JSON response from {url.split('?')[0]} ({len(body)} bytes, "
                f"{header(headers, 'Content-Type')}): {body[:60]!r} — retrying")
            time.sleep(5 + 5 * attempt)
    raise RuntimeError("unreachable")


def write_json(path: str, data) -> None:
    """Write JSON through a temporary file, so that a crash never leaves half a file behind."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def read_json(path: str):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)

def bulk_paths() -> list[str]:
    """The GBIF bulk outputs to load.

    A group has one set of records that are not observations by people. Several passes can
    exist: by dataset (`…-other4`, every record), the full pass in one query (`…-other2`),
    by year (`…-other3`, which leaves out the records without a year) and an image-only
    pass (`mediaOnly`, far fewer records). The pass that covers the most records is
    loaded — a complete one before an incomplete one — and, the same way, the best
    image-only pass.
    """
    paths = sorted(glob.glob(os.path.join(OUT, "gbif-bulk-*", "bulk.json")))
    groups: dict[str, list[tuple[str, tuple[int, int]]]] = {}
    images: dict[str, list[tuple[str, tuple[int, int]]]] = {}
    unreadable: set[str] = set()
    for path in paths:
        m = re.search(r"gbif-bulk-(\w+?)-(other\d+)", path)
        if not m:
            continue
        try:
            with open(path, encoding="utf-8") as fh:
                d = json.load(fh)
        except (OSError, ValueError):
            unreadable.add(path)        # a job stopped in the middle of a write
            continue
        rank = (1 if d.get("complete") else 0, int(d.get("records") or 0))
        if (d.get("query") or {}).get("mediaOnly"):
            images.setdefault(m.group(1), []).append((path, rank))
        else:
            groups.setdefault(m.group(1), []).append((path, rank))
    skip: set[str] = set()
    for files in list(groups.values()) + list(images.values()):
        # of the passes of one kind, the complete one with the most records; an unfinished
        # one only when none of them finished
        best = max(files, key=lambda item: item[1])
        if best[1][0] == 0:
            best = max(files, key=lambda item: item[1][1])
        skip.update(p for p, _ in files if p != best[0])
    return [p for p in paths if p not in skip and p not in unreadable]


def log(*args) -> None:
    print(*args, flush=True)


class Pacer:
    """Keeps the request rate inside whatever the API currently allows.

    A 429 means the limit was hit: the gap between requests grows (up to 30 s) and the
    pause given by the server is respected; a long run of successes shrinks it again.
    """

    def __init__(self, base: float = 1.0, max_gap: float = 30.0) -> None:
        self.base, self.gap, self.max_gap = base, base, max_gap
        self.lock = threading.Lock()
        self.next_ok = 0.0

    def wait(self) -> None:
        with self.lock:
            now = time.monotonic()
            start = max(now, self.next_ok)
            self.next_ok = start + self.gap
        time.sleep(max(0.0, start - time.monotonic()))

    def throttled(self) -> None:
        with self.lock:
            self.gap = min(self.max_gap, self.gap * 1.5)

    def fine(self) -> None:
        with self.lock:
            self.gap = max(self.base, self.gap * 0.95)


pacer = Pacer()


def paced_get(url: str, params: dict | None = None, attempts: int = 40):
    """GET + JSON for heavily throttled endpoints (GBIF occurrence search).

    429s are handled here, so that the pacing can adapt to the limit the server enforces.
    Returns (status, data).
    """
    server_errors = 0
    for _ in range(attempts):
        pacer.wait()
        STATS["requests"] += 1
        try:
            status, headers, body = http_get(url, params, retries=1, retry_429=False, timeout=180)
        except Exception as exc:  # noqa: BLE001
            log("request error", repr(exc)[:160])
            time.sleep(15)
            continue
        if status == 429:
            STATS["throttled"] += 1
            try:
                retry_after = float(header(headers, "Retry-After", "0"))
            except ValueError:
                retry_after = 0.0
            STATS["retry_after"].append(retry_after)
            pause = max(retry_after, 30.0)
            pacer.throttled()
            log(f"429 (retry-after {retry_after:.0f}s) — pausing {pause:.0f}s, gap now {pacer.gap:.1f}s")
            time.sleep(pause)
            continue
        if status >= 500:
            server_errors += 1
            if server_errors > 6:
                return status, None
            log(f"{status} from {url.split('?')[0]} — retrying in 20s")
            time.sleep(20)
            continue
        if status != 200:
            return status, None
        try:
            data = json.loads(body.decode("utf-8", "replace"))
        except ValueError:
            log("non-JSON response", body[:80])
            time.sleep(15)
            continue
        pacer.fine()
        return status, data
    raise RuntimeError(f"gave up after {attempts} throttled attempts: {url}")


def license_code(value: str) -> str:
    """Normalise a GBIF licence to its code.

    GBIF reports a media licence as a URL ("http://creativecommons.org/licenses/by/4.0/",
    "https://creativecommons.org/publicdomain/zero/1.0/legalcode"); older records use the
    code itself ("CC_BY_4_0"). Returns "" when there is no licence (all rights reserved).
    """
    v = (value or "").strip()
    if not v:
        return ""
    u = v.lower().replace("https://", "").replace("http://", "").rstrip("/")
    if u.startswith("creativecommons.org/publicdomain/zero/1.0"):
        return "CC0_1_0"
    m = re.match(r"creativecommons\.org/licenses/(by(?:-[a-z]+)*)/(\d)\.(\d)", u)
    if m:
        return "CC_{}_{}_{}".format(m.group(1).upper().replace("-", "_"), m.group(2), m.group(3))
    return v.upper()


def license_info(code: str) -> tuple[str, str] | None:
    """(name, url) for a licence that is free to reuse; None for NC / ND / unknown licences."""
    if code == "CC0_1_0":
        return "CC0", "https://creativecommons.org/publicdomain/zero/1.0/"
    m = re.match(r"^CC_BY(_SA)?_(\d)_(\d)$", code or "")
    if m:
        kind = "by-sa" if m.group(1) else "by"
        name = "CC BY-SA" if m.group(1) else "CC BY"
        return f"{name} {m.group(2)}.{m.group(3)}", f"https://creativecommons.org/licenses/{kind}/{m.group(2)}.{m.group(3)}/"
    return None
