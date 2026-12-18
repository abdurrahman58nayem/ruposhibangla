#!/usr/bin/env node
/**
 * §12 — public/seed-এর “যাচাই বাকি” ছবিগুলোর উৎস, লেখক ও লাইসেন্স শনাক্ত করে।
 *
 * কীভাবে কাজ করে:
 *   1. `scripts/credits-pending.cjs` একটি কাজের তালিকা (pending.json) বানায় — প্রতিটি ছবির
 *      ৩২×৩২ গ্রেস্কেল থাম্বনেইল, মাপ, উৎস-পাতার লিংক ও প্রজাতির বৈজ্ঞানিক নামসহ।
 *   2. এই স্ক্রিপ্ট উইকিমিডিয়া কমন্স API দিয়ে উৎস-পাতার প্রার্থী ফাইলগুলোর মাপ দেখে স্থানীয়
 *      ছবির মাপের সঙ্গে মিলিয়ে সংক্ষিপ্ত তালিকা করে (স্থানীয় ছবিগুলো মূল ফাইলের নির্দিষ্ট
 *      প্রস্থের রেন্ডার — যেমন ৫০০px/৯৬০px — তাই মাপ মিললে সেটিই সম্ভাব্য উৎস), তারপর
 *      ১২০px থাম্বনেইল এনে পিক্সেল-ম্যাচ (normalized cross-correlation) করে। মিললে
 *      extmetadata থেকে লেখক/লাইসেন্স নেয়; না মিললে বা লাইসেন্স মুক্ত না হলে কমন্স সার্চ
 *      দিয়ে যাচাইযোগ্য বিকল্প ছবি খুঁজে নামায়।
 *   3. ফলাফল `out/result.json`-এ এবং বিকল্প ছবি `out/repl/`-এ থাকে; সেগুলো
 *      `scripts/credits-apply.cjs` সিড ফাইলে বসায়।
 *
 * কখনোই অনুমান করে ক্রেডিট লেখা হয় না: পিক্সেল-ম্যাচ ও API-র লাইসেন্স তথ্য ছাড়া কোনো
 * রেকর্ড “যাচাইকৃত” হয় না।
 *
 * চালানো:  node scripts/verify-media-credits.cjs credits-work/pending.json credits-work/out
 * প্রয়োজন: Node ≥ 20, ImageMagick (`convert`), commons.wikimedia.org ও upload/thumb.wikimedia.org-এ নেটওয়ার্ক।
 * পরিবেশ:  CREDITS_UA, CREDITS_DEADLINE_MIN, CREDITS_API_BASE, CREDITS_UPLOAD_BASE (টেস্টের জন্য)
 *
 * কমন্সের ছবি-সার্ভার রেট-লিমিট (HTTP 429) এড়াতে থাম্বনেইল ডাউনলোড কম ও ধীর রাখা হয়েছে;
 * 429 এলে বিরতি নেওয়া হয় এবং প্রয়োজনে স্থানীয় মাপের রেন্ডার (ক্যাশে থাকার সম্ভাবনা বেশি) ব্যবহার করা হয়।
 */
const { spawn, spawnSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')

const UA =
  process.env.CREDITS_UA ||
  `RuposhiBanglaCreditAudit/1.0 (+https://github.com/abdurrahman58nayem/ruposhibangla) Node.js/${process.version}`
const API_BASE = process.env.CREDITS_API_BASE || ''
const UPLOAD_BASE = process.env.CREDITS_UPLOAD_BASE || ''
const DEADLINE_MS = Number(process.env.CREDITS_DEADLINE_MIN || 60) * 60_000
const startedAt = Date.now()

const RASTER = 96
const THUMB_WIDTH = 120
const FULL_THRESHOLD = 0.95
const CROP_THRESHOLD = 0.96
const FULL_MARGIN = 0.04
const CROP_MARGIN = 0.06
const CROP_SCALES = [1, 0.85, 0.7]
// সূক্ষ্ম অনুসন্ধান — মোটা অনুসন্ধানে প্রায়-মিল (≥ 0.97) না পেলে চালানো হয়
const CROP_SCALES_FINE = Array.from({ length: 21 }, (_, i) => 1 - i * 0.025)
const API_LIMIT = 2
const API_GAP_MS = 60
const DOWNLOAD_LIMIT = 2
const DOWNLOAD_GAP_MS = 500
const ENTRY_CONCURRENCY = 3
const MAX_CATEGORY_FILES = 900
const MAX_PAGE_IMAGES = 900
const META_FIELDS = 'Artist|LicenseShortName|LicenseUrl|UsageTerms|AttributionRequired|Copyrighted|Credit|ObjectName|ImageDescription'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex')
const stats = { api: 0, api429: 0, dlOk: 0, dl429: 0, dlOther: 0, dlError: 0, cooldowns: 0, failures: [], errors: [] }

async function pool(items, limit, worker) {
  const queue = [...items]
  const runners = []
  const run = async () => {
    while (queue.length) {
      const item = queue.shift()
      try {
        await worker(item)
      } catch {
        /* worker-level errors are recorded by the caller */
      }
    }
  }
  for (let i = 0; i < Math.min(limit, items.length); i++) runners.push(run())
  await Promise.all(runners)
}

/** একসঙ্গে সর্বোচ্চ `limit`টি কাজ এবং দুটি কাজের শুরুর মাঝে কমপক্ষে `gapMs` বিরতি */
function limiter(limit, gapMs) {
  let active = 0
  let lastStart = 0
  let timer = null
  const queue = []
  const pump = () => {
    if (timer || !queue.length || active >= limit) return
    const wait = lastStart + gapMs - Date.now()
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = null
        pump()
      }, wait)
      return
    }
    const { fn, resolve, reject } = queue.shift()
    active++
    lastStart = Date.now()
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--
        pump()
      })
    pump()
  }
  return (fn) =>
    new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject })
      pump()
    })
}

const apiLimit = limiter(API_LIMIT, API_GAP_MS)
const downloadLimit = limiter(DOWNLOAD_LIMIT, DOWNLOAD_GAP_MS)
let cooldownUntil = 0
let consecutive429 = 0

/* ───────────────────────── network ───────────────────────── */

async function fetchJson(url, body, tries = 4) {
  let lastError
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'User-Agent': UA,
          'Api-User-Agent': UA,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(45_000),
      })
      if (res.status === 429 || res.status >= 500) {
        const error = new Error(`HTTP ${res.status}`)
        error.status = res.status
        error.retryAfter = Number(res.headers.get('retry-after')) || 0
        if (res.status === 429) {
          stats.api429++
          if (tries < 6) tries = 6
        }
        throw error
      }
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status}`)
        error.fatal = true
        throw error
      }
      return await res.json()
    } catch (error) {
      lastError = error
      if (error.fatal || i === tries - 1) break
      // ৪২৯ এলে সার্ভারের নির্দেশ মেনে দীর্ঘ বিরতি (৫, ১৫, ৩০, ৬০, ৬০ সেকেন্ড); ৫xx/নেটওয়ার্কে ছোট বিরতি
      const wait =
        error.status === 429
          ? Math.min(Math.max(error.retryAfter * 1000, [5000, 15000, 30000, 60000, 60000][i] || 60000), 120_000)
          : 2000 * (i + 1)
      await sleep(wait)
    }
  }
  throw lastError
}

function api(host, params) {
  const base = API_BASE || `https://${host}/w/api.php`
  const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  return apiLimit(() => {
    stats.api++
    return fetchJson(base, body)
  })
}

async function fetchOnce(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*' }, signal: AbortSignal.timeout(45_000) })
    if (!res.ok) return { ok: false, status: res.status, retryAfter: res.headers.get('retry-after') }
    return { ok: true, buf: Buffer.from(await res.arrayBuffer()) }
  } catch (error) {
    return { ok: false, status: 0, error: error.message }
  }
}

/**
 * থাম্বনেইল ডাউনলোড — 429 এলে বিরতি, প্রয়োজনে বিকল্প URL (ক্যাশে থাকা রেন্ডার)। candidates: [{ url, fmt }]
 * ফলাফল: { ok: true, buf, fmt } অথবা { ok: false, transient } — transient মানে নেটওয়ার্ক/রেট-লিমিটজনিত
 * ব্যর্থতা (পরের রানে আবার চেষ্টা করা দরকার); ফাইল নেই (400/404/410) হলে transient = false।
 */
async function fetchBuf(candidates) {
  return downloadLimit(async () => {
    const wait = cooldownUntil - Date.now()
    if (wait > 0) await sleep(wait)
    let transient = false
    for (const candidate of candidates) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetchOnce(UPLOAD_BASE ? UPLOAD_BASE + new URL(candidate.url).pathname : candidate.url)
        if (res.ok) {
          stats.dlOk++
          consecutive429 = 0
          return { ok: true, buf: res.buf, fmt: candidate.fmt }
        }
        if (res.status === 429) {
          stats.dl429++
          consecutive429++
          transient = true
          const retryAfter = Number(res.retryAfter) || 0
          if (consecutive429 >= 4) {
            cooldownUntil = Date.now() + 30_000
            consecutive429 = 0
            stats.cooldowns++
          }
          await sleep(Math.max(retryAfter * 1000, [3000, 8000, 20_000][attempt]))
          continue
        }
        if (res.status >= 500 || res.status === 0) {
          stats.dlError++
          transient = true
          await sleep(2000 * (attempt + 1))
          continue
        }
        stats.dlOther++
        if (stats.failures.length < 60) stats.failures.push(`${res.status} ${candidate.url.slice(0, 140)}`)
        break
      }
    }
    return { ok: false, transient }
  })
}

/* ───────────────────────── image helpers ───────────────────────── */

function parsePgm(buf) {
  let pos = 0
  const tokens = []
  while (tokens.length < 4) {
    while (pos < buf.length && /\s/.test(String.fromCharCode(buf[pos]))) pos++
    if (buf[pos] === 0x23) {
      while (pos < buf.length && buf[pos] !== 0x0a) pos++
      continue
    }
    const start = pos
    while (pos < buf.length && !/\s/.test(String.fromCharCode(buf[pos]))) pos++
    tokens.push(buf.subarray(start, pos).toString('latin1'))
  }
  pos++
  const [magic, w, h, max] = tokens
  const width = Number(w)
  const height = Number(h)
  if (magic !== 'P5' || Number(max) !== 255) throw new Error(`unexpected PGM header: ${tokens.join(' ')}`)
  const data = buf.subarray(pos, pos + width * height)
  if (data.length !== width * height) throw new Error('truncated PGM')
  return { w: width, h: height, data: new Uint8Array(data) }
}

/** যেকোনো র‍্যাস্টার ছবি → সর্বোচ্চ ৯৬px বাহুবিশিষ্ট গ্রেস্কেল র‍্যাস্টার (অ্যাসপেক্ট অক্ষুণ্ণ) */
function grayRaster(buf, fmt) {
  return new Promise((resolve, reject) => {
    const args = [`${fmt}:-`, '-auto-orient', '-colorspace', 'sRGB', '-colorspace', 'Gray', '-resize', `${RASTER}x${RASTER}`, '-depth', '8', 'pgm:-']
    const child = spawn('convert', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    const chunks = []
    let stderr = ''
    child.stdout.on('data', (chunk) => chunks.push(chunk))
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`convert exited ${code}: ${stderr.slice(0, 160)}`))
      try {
        resolve(parsePgm(Buffer.concat(chunks)))
      } catch (error) {
        reject(error)
      }
    })
    child.stdin.on('error', () => {})
    child.stdin.end(buf)
  })
}

/** (x0,y0,cw,ch) অংশকে ৩২×৩২-এ এরিয়া-গড় করে নামায় */
function areaResample32(src, sw, sh, x0, y0, cw, ch) {
  const out = new Float32Array(1024)
  for (let ty = 0; ty < 32; ty++) {
    const ya = y0 + (ty * ch) / 32
    const yb = y0 + ((ty + 1) * ch) / 32
    const iy0 = Math.max(0, Math.floor(ya))
    const iy1 = Math.min(sh - 1, Math.ceil(yb) - 1)
    for (let tx = 0; tx < 32; tx++) {
      const xa = x0 + (tx * cw) / 32
      const xb = x0 + ((tx + 1) * cw) / 32
      const ix0 = Math.max(0, Math.floor(xa))
      const ix1 = Math.min(sw - 1, Math.ceil(xb) - 1)
      let sum = 0
      let wsum = 0
      for (let y = iy0; y <= iy1; y++) {
        const wy = Math.min(y + 1, yb) - Math.max(y, ya)
        if (wy <= 0) continue
        for (let x = ix0; x <= ix1; x++) {
          const wx = Math.min(x + 1, xb) - Math.max(x, xa)
          if (wx <= 0) continue
          const w = wx * wy
          sum += src[y * sw + x] * w
          wsum += w
        }
      }
      out[ty * 32 + tx] = wsum > 0 ? sum / wsum : 0
    }
  }
  return out
}

function ncc(a, b) {
  let sa = 0
  let sb = 0
  for (let i = 0; i < 1024; i++) {
    sa += a[i]
    sb += b[i]
  }
  const ma = sa / 1024
  const mb = sb / 1024
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < 1024; i++) {
    const x = a[i] - ma
    const y = b[i] - mb
    num += x * y
    da += x * x
    db += y * y
  }
  if (da === 0 || db === 0) return 0
  return num / Math.sqrt(da * db)
}

/** স্থানীয় ছবির থাম্বনেইল — কমন্স প্রার্থীদের জন্য একই র‍্যাস্টার/রিস্যাম্পল পথ ব্যবহার করে */
async function localThumb(file) {
  const buf = await fsp.readFile(file)
  const raster = await grayRaster(buf, 'jpeg')
  const thumb = areaResample32(raster.data, raster.w, raster.h, 0, 0, raster.w, raster.h)
  return Buffer.from(Array.from(thumb, (v) => Math.max(0, Math.min(255, Math.round(v)))))
}

function fmtOf(mime, url) {
  const m = String(mime || '').toLowerCase()
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpeg'
  if (m.includes('png')) return 'png'
  if (m.includes('gif')) return 'gif'
  if (m.includes('webp')) return 'webp'
  if (m.includes('tiff')) return 'tiff'
  const lower = String(url || '').toLowerCase().split('?')[0]
  if (lower.endsWith('.png')) return 'png'
  if (lower.endsWith('.gif')) return 'gif'
  if (lower.endsWith('.webp')) return 'webp'
  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) return 'tiff'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpeg'
  return ''
}

function bestMatch(entry, raster) {
  const a = entry.w / entry.h
  let best = { ncc: -1, full: true, crop: null }
  const consider = (x0, y0, cw, ch) => {
    const thumb = areaResample32(raster.data, raster.w, raster.h, x0, y0, cw, ch)
    const score = ncc(entry.thumb, thumb)
    if (score > best.ncc) {
      const full = x0 === 0 && y0 === 0 && cw === raster.w && ch === raster.h
      best = { ncc: score, full, crop: full ? null : { x0, y0, cw, ch, rw: raster.w, rh: raster.h } }
    }
  }
  consider(0, 0, raster.w, raster.h)
  if (best.ncc >= 0.985) return best
  const search = (scales, coarse) => {
    for (const scale of scales) {
      let ch = Math.min(raster.h, Math.round(raster.h * scale))
      let cw = Math.min(raster.w, Math.round(ch * a))
      if (cw > raster.w) {
        cw = raster.w
        ch = Math.min(raster.h, Math.round(cw / a))
      }
      if (cw < 8 || ch < 8) continue
      if (Math.abs(cw / ch / a - 1) > 0.03) continue
      const steps = coarse ? (scale === 1 ? 12 : 4) : 16
      for (let iy = 0; iy <= steps; iy++) {
        for (let ix = 0; ix <= steps; ix++) {
          const x0 = Math.round(((raster.w - cw) * ix) / steps)
          const y0 = Math.round(((raster.h - ch) * iy) / steps)
          if (x0 === 0 && y0 === 0 && cw === raster.w && ch === raster.h) continue
          consider(x0, y0, cw, ch)
        }
      }
    }
  }
  search(CROP_SCALES, true)
  if (best.ncc < 0.97) search(CROP_SCALES_FINE, false)
  return best
}

/* ───────────────────────── Commons API ───────────────────────── */

function parseSource(src) {
  if (!src) return { type: 'empty' }
  let url
  try {
    url = new URL(src)
  } catch {
    return { type: 'other', host: '?' }
  }
  const host = url.hostname
  const match = url.pathname.match(/^\/wiki\/(.+)$/)
  const title = match ? decodeURIComponent(match[1]).replace(/_/g, ' ') : ''
  if (host === 'commons.wikimedia.org' && match) {
    if (/^File:/i.test(title)) return { type: 'file', title: title.replace(/^File:/i, 'File:') }
    if (/^Category:/i.test(title)) return { type: 'category', title: title.replace(/^Category:/i, 'Category:') }
    return { type: 'page', title }
  }
  if (host.endsWith('wikipedia.org') && match) return { type: 'wikipedia', host, title }
  return { type: 'other', host }
}

const INFO_PROPS = { action: 'query', prop: 'imageinfo', iiprop: 'url|size|mime|thumbmime', iiurlwidth: String(THUMB_WIDTH) }

function collectInfos(json, out) {
  for (const page of json.query?.pages || []) {
    if (page.missing || !page.imageinfo?.length) continue
    out.set(page.title, { title: page.title, ...page.imageinfo[0] })
  }
}

/** ক্যাটাগরির সরাসরি ফাইলগুলো + তাদের ১২০px থাম্বনেইল তথ্য */
async function categoryInfos(title, cap = MAX_CATEGORY_FILES) {
  const out = new Map()
  let cont = {}
  while (out.size < cap) {
    const json = await api('commons.wikimedia.org', { ...INFO_PROPS, generator: 'categorymembers', gcmtitle: title, gcmtype: 'file', gcmlimit: '50', ...cont })
    collectInfos(json, out)
    if (!json.continue) break
    cont = json.continue
  }
  return [...out.values()].slice(0, cap)
}

/** পাতায় ব্যবহৃত ফাইলগুলো + তাদের ১২০px থাম্বনেইল তথ্য */
async function pageInfos(host, title, cap = MAX_PAGE_IMAGES) {
  const out = new Map()
  let cont = {}
  while (out.size < cap) {
    const json = await api(host, { ...INFO_PROPS, generator: 'images', titles: title, gimlimit: '50', redirects: '1', ...cont })
    collectInfos(json, out)
    if (!json.continue) break
    cont = json.continue
  }
  return [...out.values()].filter((ii) => /^File:/i.test(ii.title)).slice(0, cap)
}

async function imageInfo(host, titles, { width = 0, meta = false } = {}) {
  const out = new Map()
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40)
    const params = {
      action: 'query',
      titles: batch.join('|'),
      prop: 'imageinfo',
      iiprop: `url|size|mime${width ? '|thumbmime' : ''}${meta ? '|sha1|extmetadata' : ''}`,
      redirects: '1',
    }
    if (width) params.iiurlwidth = String(width)
    if (meta) params.iiextmetadatafilter = META_FIELDS
    const json = await api(host, params)
    collectInfos(json, out)
  }
  return out
}

async function searchTitles(query, limit = 50) {
  const json = await api('commons.wikimedia.org', { action: 'query', generator: 'search', gsrnamespace: '6', gsrsearch: query, gsrlimit: String(limit) })
  return (json.query?.pages || []).map((page) => page.title).filter((title) => /^File:/i.test(title))
}

async function searchPages(query, limit = 50) {
  const json = await api('commons.wikimedia.org', {
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: query,
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|sha1|extmetadata',
    iiurlwidth: '960',
    iiextmetadatafilter: META_FIELDS,
  })
  return (json.query?.pages || []).filter((page) => page.imageinfo?.length).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
}

/* ───────────────────────── license ───────────────────────── */

function stripHtml(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

const UNKNOWN_ARTIST = /^(unknown|unknown author|anonymous|anon|unbekannt|inconnu|desconocido|own work|self-published|own photo|my own work|অজানা)$/i
/** “Unknown author Unknown author”, “Anonymous Unknown author” — এগুলোও অজানা লেখক */
const isUnknownArtist = (name) => !name || UNKNOWN_ARTIST.test(name) || /\bunknown author\b/i.test(name) || /^anonymous\b/i.test(name)

/**
 * extmetadata-এর Artist/Credit ক্ষেত্র → ক্রেডিট-লাইনে দেখানোর উপযোগী লেখকের নাম
 * (scripts/link-commons-images.py-এর clean_html-এর মতো: প্রথম লাইন, ইমেইল/URL/ক্যামেরার তথ্য বাদ,
 * “(c)”/“© বছর”/“en:User:” উপসর্গ বাদ, দ্বৈত পুনরাবৃত্তি সাফ)।
 */
function cleanArtist(value) {
  const text = String(value || '')
    .replace(/<\/?(?:br|p|div|li|tr|td|th|table|ul|ol|h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
  let name = text.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
  for (const marker of ['[at]', '@', 'http', 'www.', ',', ';']) {
    if (name.includes(marker)) name = name.split(marker)[0]
  }
  name = name
    .replace(/^No machine-readable author provided\.?\s*(.+?)\s+assumed\b.*$/i, '$1')
    .replace(/^This (?:photo|picture|image) was taken by\s+(.+?)\s*\.\s*Feel free.*$/i, '$1')
    .replace(/^(?:File:)?\S+\.(?:jpe?g|png|gif|tiff?|svg|webp)\s*:\s*(.+)$/i, '$1')
  name = name
    .trim()
    .replace(/^[\s/–—-]+|[\s/–—-]+$/g, '')
    .replace(/^(?:\(c\)|©|copyright)\s*(?:\d{4}(?!\d)[-–/]?\s*)?/i, '')
    .replace(/^[a-z]{2,3}:User:/i, '')
    .replace(/^User:/i, '')
    .trim()
  const half = name.length / 2
  if (name.length > 8 && Number.isInteger(half) && name.slice(0, half) === name.slice(half)) name = name.slice(0, half)
  return name.slice(0, 90)
}

function licenseOf(ext) {
  const value = (key) => stripHtml(ext?.[key]?.value)
  const short = value('LicenseShortName')
  const usage = value('UsageTerms')
  const url = value('LicenseUrl')
  const credit = value('Credit')
  const artist = cleanArtist(ext?.Artist?.value) || (/^(own work|self-published)/i.test(credit) ? '' : cleanArtist(credit))
  const name = short || usage
  const lower = name.toLowerCase()
  const nonFree = /\b(nc|nd|non-?commercial|no ?deriv|fair use|all rights reserved)\b/.test(lower) || /by-nc|by-nd/.test(url)
  const free =
    !nonFree &&
    /^(cc[ -]?by|cc0|cc-zero|public domain|pd\b|pd-|gfdl|attribution|free art|fal\b|no restrictions|copyrighted free use|cc[ -]?pddl)/.test(lower)
  const publicDomain = /^(cc0|cc-zero|public domain|pd\b|pd-|no restrictions|cc[ -]?pddl)/.test(lower) || /publicdomain\/zero/.test(url)
  const artistKnown = !isUnknownArtist(artist)
  return { name, url, artist, artistKnown, free, publicDomain }
}

function creditDecision(lic) {
  if (!lic.free) return { ok: false, reason: `license not free or unknown: ${lic.name || '(none)'}` }
  if (!lic.artistKnown && !lic.publicDomain) return { ok: false, reason: 'author unknown for an attribution license' }
  return { ok: true, credit: lic.artistKnown ? lic.artist : 'অজানা লেখক (পাবলিক ডোমেইন)' }
}

/* ───────────────────────── candidate selection ───────────────────────── */

/** মূল ফাইলের long side `L`-এ রেন্ডার করলে যে মাপ হবে */
function expectedAt(ii, L) {
  const long = Math.max(ii.width, ii.height)
  if (!(long >= L)) return null
  const scale = L / long
  return { w: Math.round(ii.width * scale), h: Math.round(ii.height * scale) }
}

/**
 * মাপ দেখে প্রার্থীদের সংক্ষিপ্ত তালিকা:
 *   t1 — স্থানীয় মাপের রেন্ডার (যেমন ৫০০px/৯৬০px) মূল ফাইল থেকে পাওয়া যায়
 *   t2 — মূল ফাইলের মাপই স্থানীয় মাপ
 *   t3 — অ্যাসপেক্ট এক, মূল ফাইল যথেষ্ট বড় (অন্য রেন্ডার/রাউন্ডিং)
 *   t4 — স্থানীয় ছবি বর্গাকার (ক্রপ): যথেষ্ট বড় মূল ফাইল
 */
function tiers(entry, infos) {
  const L = Math.max(entry.w, entry.h)
  const S = Math.min(entry.w, entry.h)
  const a = entry.w / entry.h
  const square = entry.w === entry.h
  const t1 = []
  const t2 = []
  const t3 = []
  const t4 = []
  for (const ii of infos) {
    if (!ii.width || !ii.height) continue
    const e = expectedAt(ii, L)
    if (e && Math.abs(e.w - entry.w) <= 1 && Math.abs(e.h - entry.h) <= 2) {
      t1.push(ii)
      continue
    }
    if (Math.abs(ii.width - entry.w) <= 1 && Math.abs(ii.height - entry.h) <= 2) {
      t2.push(ii)
      continue
    }
    const diff = Math.abs(ii.width / ii.height / a - 1)
    const long = Math.max(ii.width, ii.height)
    if (square) {
      if (Math.min(ii.width, ii.height) >= 0.6 * S && long >= S) t4.push({ ii, diff })
    } else if (diff <= 0.006 && long >= 0.9 * L) {
      t3.push({ ii, diff })
    }
  }
  t3.sort((x, y) => x.diff - y.diff || Math.max(y.ii.width, y.ii.height) - Math.max(x.ii.width, x.ii.height))
  t4.sort((x, y) => x.diff - y.diff || Math.max(y.ii.width, y.ii.height) - Math.max(x.ii.width, x.ii.height))
  return { t1, t2, t3: t3.slice(0, 15).map((x) => x.ii), t4: t4.slice(0, 80).map((x) => x.ii) }
}

/** ১২০px থাম্বনেইল URL থেকে অন্য প্রস্থের রেন্ডার URL */
function atWidth(thumbUrl, L) {
  try {
    const url = new URL(thumbUrl)
    const match = url.pathname.match(/^(.*\/)(\d+)px-([^/]+)$/)
    if (!match) return null
    url.pathname = `${match[1]}${L}px-${match[3]}`
    return url.toString()
  } catch {
    return null
  }
}

/* ───────────────────────── matching ───────────────────────── */

async function scoreCandidates(entry, infos) {
  const scored = []
  let failed = 0
  await pool(infos, 4, async (ii) => {
    const thumbUrl = ii.thumburl || ii.url
    const thumbFmt = fmtOf(ii.thumburl ? ii.thumbmime || ii.mime : ii.mime, thumbUrl)
    if (!thumbUrl || !thumbFmt) return
    try {
      // ১২০px থাম্বনেইল না এলে স্থানীয় প্রস্থের রেন্ডার (ক্যাশে থাকার সম্ভাবনা বেশি) বা মূল ফাইল
      const wideUrl = ii.thumburl ? atWidth(ii.thumburl, entry.w) : null
      const list = [{ url: thumbUrl, fmt: thumbFmt }]
      if (wideUrl) list.push({ url: wideUrl, fmt: thumbFmt })
      if (ii.url && ii.url !== thumbUrl && ii.url !== wideUrl) list.push({ url: ii.url, fmt: fmtOf(ii.mime, ii.url) })
      const res = await fetchBuf(list.filter((candidate) => candidate.fmt))
      if (!res.ok) {
        if (res.transient) failed++
        return
      }
      const raster = await grayRaster(res.buf, res.fmt)
      const match = bestMatch(entry, raster)
      scored.push({ title: ii.title, ncc: Number(match.ncc.toFixed(4)), full: match.full, crop: match.crop, w: ii.width, h: ii.height, mime: ii.mime })
    } catch (error) {
      failed++
      if (stats.errors.length < 20) stats.errors.push(`${ii.title} [${thumbFmt}]: ${error.message}`)
    }
  })
  scored.sort((a, b) => b.ncc - a.ncc || a.title.localeCompare(b.title))
  return { scored, failed }
}

function qualifies(entry, candidate) {
  const sameAspect = candidate.w && candidate.h ? Math.abs(candidate.w / candidate.h / (entry.w / entry.h) - 1) < 0.02 : false
  const full = candidate.full && sameAspect
  return candidate.ncc >= (full ? FULL_THRESHOLD : CROP_THRESHOLD)
}

function decide(entry, scored) {
  if (!scored.length) return null
  const top = scored[0]
  if (!qualifies(entry, top)) return null
  const margin = top.full ? FULL_MARGIN : CROP_MARGIN
  const strong = scored.filter((candidate) => qualifies(entry, candidate) && top.ncc - candidate.ncc < margin)
  if (strong.length === 1) return top
  // একই ছবি কমন্সে একাধিক ফাইলে থাকলে (ডুপ্লিকেট/ডেরিভেটিভ) সেগুলোকে আলাদা প্রার্থী ধরা হয় না
  if (strong.every((candidate) => candidate.ncc >= 0.985)) {
    return { ...top, duplicates: strong.slice(1, 4).map((candidate) => candidate.title) }
  }
  return null
}

function dedupeScored(scored) {
  const byTitle = new Map()
  for (const item of scored) {
    const previous = byTitle.get(item.title)
    if (!previous || item.ncc > previous.ncc) byTitle.set(item.title, item)
  }
  return [...byTitle.values()].sort((a, b) => b.ncc - a.ncc || a.title.localeCompare(b.title))
}

/* ───────────────────────── replacement ───────────────────────── */

const EXCLUDE_TITLE =
  /\b(map|maps|range|distribution|stamp|stamps|diagram|diagrams|drawing|drawings|illustration|illustrations|plate|plates|logo|logos|icon|icons|chart|charts|graph|graphs|flag|flags|coat|seal|signature|poster|posters|label|labels|scan|scans|page|pages|book|books|manuscript|document|text|postcard|banknote|coin|coins|statue|sculpture|painting|engraving|lithograph|sketch|silhouette|locator|blank|template|svg|taxobox|barnstar|award|ribbon|banner|specimen|specimens|skull|skull|skeleton|fossil|footprint|taxidermy|herbarium|cartoon|comic|meme|screenshot|collage|montage|toy|plush)\b/i

/* ───────────────────────── replacement guards ───────────────────────── */

const BINOMIAL = /^[A-Z][a-z]+\s+[a-z]{3,}(?:-[a-z]+)*$/
const RANK_MARKER = /^(?:var|subsp|ssp|f|fo|forma|cv|cultivar)$/i
const UNCERTAIN_ABBR = /\b(?:cf|aff|sp|spp|spec)\.(?=\s|$)/i
// লাতিন-ধর্মী প্রত্যয় — উপ-প্রজাতি/প্রকরণের নাম সাধারণত এগুলোতে শেষ হয়
const LATIN_ENDINGS = ['ensis', 'oides', 'opsis', 'folia', 'folium', 'folius', 'phylla', 'phyllum', 'carpa', 'carpum', 'nervia', 'flora', 'florum', 'antha', 'anthum', 'sperma', 'lepis', 'stachya', 'clada', 'rhiza', 'rrhiza', 'loba', 'lobum', 'caulis', 'poda', 'pogon', 'ina', 'inus', 'inum', 'ana', 'anus', 'anum', 'aria', 'arium', 'ata', 'atus', 'atum', 'ica', 'icus', 'icum', 'ii', 'ae', 'ia', 'ium', 'ius', 'ea', 'eum', 'eus', 'ua', 'uum', 'uus', 'oa', 'oon', 'um', 'us', 'is', 'os', 'on', 'en', 'er', 'or', 'ax', 'ex', 'ix', 'ox', 'ux', 'ys', 'a', 'i']
// শিরোনামে প্রজাতির নামের পরে আসতে পারে এমন সাধারণ ইংরেজি/স্থাননাম/স্থানীয় নাম (লাতিন-ধর্মী প্রত্যয়সহ)
const TITLE_STOPWORDS = new Set(
  `area idea data camera flora fauna extra ultra mega sofa cola soda pizza pasta toga zebra panda tuna yucca banana papaya guava cobra mamba llama alpaca vicuna larva pupa stigma samara delta taiga tundra mesa lava magma caldera peninsula panorama diorama drama trauma plasma enigma india china korea java sumatra papua africa america asia australia malaysia indonesia lanka cuba florida georgia virginia carolina california colombia venezuela argentina bolivia panama guinea nigeria somalia tanzania zambia kenya uganda ethiopia algeria tunisia libya syria arabia persia russia siberia burma mongolia anatolia romania bulgaria serbia croatia albania macedonia ukraine lithuania latvia estonia armenia angola botswana namibia orissa kerala goa karnataka maharashtra haryana tripura meghalaya kolkata bangalore patna agartala kohima dhaka khulna cumilla bogura sitakunda lawachara bhawal sea tea areca gewa keora cowpea canola okra carambola kamranga kadamba krishnachura aparajita hasnahena rajanigandha dahlia zinnia shapla padma kochuripana azolla salvinia pistia mula jhinga chichinga bhorta shosha ada jeera dhonepata pudina baka kalka champa surja chandrima ashoka acacia gardenia mahua
   aquarium stadium forum museum album quantum spectrum bacterium septum sternum cranium cerebrum cerebellum atrium duodenum ileum jejunum rectum ovum vacuum medium podium quorum serum opium herbarium arboretum terrarium vivarium paludarium riparium insectarium mycelium hymenium capitulum sporangium peridium chrysanthemum capsicum cardamom datum stratum erratum
   campus lotus crocus hibiscus cactus nucleus virus fetus thallus pileus nautilus hippopotamus octopus platypus fungus genus humus detritus eucalyptus mauritius belarus
   basis axis pelvis testis penis iris cannabis gratis finis tennis paris mantis chrysalis oasis crisis thesis analysis
   taxi safari sushi deli mini bikini chilli fungi loci graffiti confetti macaroni zucchini bonsai samurai origami tsunami martini spaghetti
   media criteria trivia bacteria malaria insomnia amnesia dementia
   moon balloon cartoon lagoon typhoon monsoon cosmos chaos
   heron falcon pigeon gibbon bison lion python monitor scorpion antlion onion cinnamon cotton monsoon division region nation population collection exhibition cultivation pollination germination irrigation incubation gestation lactation season canyon cavern taxon person surgeon prison poison weapon reason horizon crimson marathon electron proton photon neutron carbon silicon icon wagon dragon common ribbon bacon beacon oignon
   golden wooden broken hidden fallen frozen chosen open often even seven eleven garden chicken children women oxen lichen pollen stamen raven oven queen green then when
   under over after other water river flower flowers tiger spider summer winter order member number letter matter father mother sister brother daughter hunter fisher gardener farmer worker teacher driver player singer dancer swimmer runner climber flyer feather weather leather silver copper beaver otter badger hamster deer reindeer adder viper salamander mudskipper flounder snapper grouper croaker puffer shoveler kingfisher woodpecker flowerpecker warbler flycatcher plover sandpiper diver surfer walker hiker biker rider angler rower paddler camper explorer discoverer pioneer settler villager laborer labourer researcher photographer painter writer builder maker seller buyer trader keeper breeder trainer handler officer soldier lecturer professor manager engineer developer designer planner promoter organizer organiser publisher printer baker butcher grocer miller miner landscaper forester ranger warden poacher tuber creeper pepper ginger coriander vetiver sunflower safflower cauliflower cucumber madhupur kanpur harbor harbour sector castor camphor gulmohar gajor tier wasser garten meer samen blätter blüten wurzeln käfer adler reiher sperber pieper kaninchen knospen früchten
   minor major alligator predator pollinator vector indicator creator curator director author editor translator index simplex matrix fox
   strata sonata cantata regatta status apparatus hiatus aria aquaria herbaria terraria vivaria
   flor fruta fruto hoja hojas semilla semillas planta plantas arbol árbol aka henna`
    .split(/\s+/)
    .filter(Boolean),
)

function isBinomial(query) {
  return BINOMIAL.test(String(query || '').trim())
}

/**
 * শিরোনামে প্রশ্নের দ্বিপদ নামের পরে উপ-প্রজাতি/প্রকরণ/কাল্টিভারের নাম থাকলে { kind, name }; না থাকলে null।
 * kind: 'rank' (var./subsp./f.), 'cultivar' (উদ্ধৃত নাম), 'epithet' (লাতিন-ধর্মী তৃতীয় নাম)
 */
function infraspecificReason(query, title) {
  const words = query.toLowerCase().split(/\s+/)
  const ql = words.join(' ')
  const lower = title.toLowerCase()
  const idx = lower.indexOf(ql)
  if (idx < 0) return null
  if (/[a-z0-9]/.test(lower[idx - 1] || '') || /[a-z0-9]/.test(lower[idx + ql.length] || '')) return null
  const rest = title.slice(idx + ql.length)
  // নামের ঠিক পরে ড্যাশ/কোলন থাকলে পরের শব্দটি সাধারণত স্থানীয় নাম (“Saraca asoca- ashoka tree”)
  const direct = /^[\-–—:;,]/.test(rest)
  let m = rest.match(/^[\s,;:()[\]\-–—]*(['"‘“])([^'"’”]{1,40})['"’”]/)
  if (m) return { kind: 'cultivar', name: m[2].trim() }
  m = rest.match(/^[\s,;:()[\]\-–—]*(?:(var|subsp|ssp|fo|forma|cv|cultivar)\.?|f\.)(?=\s|$)(?:\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'’-]*))?/i)
  if (m) {
    // “f. 12” (চিত্র নম্বর) বা “var. 2” — পরের শব্দটি সংখ্যা হলে এটি র‍্যাঙ্ক চিহ্ন নয়
    if (!m[2] && /^\s*\d/.test(rest.slice(m[0].length))) return null
    return { kind: 'rank', name: (m[1] ? `${m[1]}. ${m[2] || ''}` : `f. ${m[2] || ''}`).trim().replace(/\.(jpe?g|png|gif|tiff?)$/i, '') }
  }
  m = rest.match(/^[\s,;:()[\]\-–—]*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]*)/)
  if (!m) return null
  const tok = m[1].replace(/[.'’-]+$/, '')
  if (!direct && tok.length >= 3 && tok === tok.toLowerCase() && LATIN_ENDINGS.some((end) => tok.endsWith(end)) && !TITLE_STOPWORDS.has(tok) && tok !== words[1]) {
    return { kind: 'epithet', name: tok }
  }
  return null
}

/** যাচাইকৃত ছবির শিরোনামে প্রশ্নের গণের সঙ্গে ভিন্ন প্রজাতি/উপ-প্রজাতির নাম থাকলে তা চিহ্নিত করে (ক্রেডিট ঠিক, কিন্তু প্রজাতি যাচাই করা দরকার) */
function identityNotes(query, title) {
  const q = String(query || '').trim()
  if (!isBinomial(q)) return []
  const [genus, epithet] = q.toLowerCase().split(/\s+/)
  const notes = []
  const re = new RegExp(`\\b${genus}\\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]*)`, 'gi')
  let m
  while ((m = re.exec(title))) {
    const raw = m[1].replace(/[.'’-]+$/, '').replace(/\d+$/, '')
    const tok = raw.toLowerCase()
    if (tok.length >= 3 && tok !== epithet && raw === tok && LATIN_ENDINGS.some((end) => tok.endsWith(end)) && !TITLE_STOPWORDS.has(tok)) {
      notes.push({ kind: 'species', name: `${genus[0].toUpperCase()}${genus.slice(1)} ${tok}` })
    }
  }
  const below = infraspecificReason(q, title)
  if (below) notes.push({ kind: 'infraspecific', name: below.name, via: below.kind })
  else if (new RegExp(`\\b${genus}\\s+${epithet}\\s+${epithet}\\b`, 'i').test(title)) {
    notes.push({ kind: 'infraspecific', name: `${genus[0].toUpperCase()}${genus.slice(1)} ${epithet} ${epithet}`, via: 'trinomen' })
  }
  return notes
}

function scoreCandidate(entry, page, index) {
  const ii = page.imageinfo[0]
  const lic = licenseOf(ii.extmetadata)
  if (!creditDecision(lic).ok) return null
  if (!['image/jpeg', 'image/png'].includes(ii.mime)) return null
  if (!(ii.width >= 600 && ii.height >= 400)) return null
  const title = page.title.replace(/^File:/i, '')
  if (EXCLUDE_TITLE.test(title)) return null
  if (/[?¿]/.test(title)) return null // অনিশ্চিত শনাক্তকরণ
  const query = String(entry.query || '').trim()
  const lower = title.toLowerCase()
  const description = `${stripHtml(ii.extmetadata?.ObjectName?.value)} ${stripHtml(ii.extmetadata?.ImageDescription?.value)}`.toLowerCase()
  let score = Math.max(0, 3 - index / 10)
  if (query) {
    const ql = query.toLowerCase()
    const words = ql.split(/\s+/).filter(Boolean)
    const binomial = isBinomial(query)
    const hay = `${lower} ${description}`
    if (binomial) {
      // দ্বিপদ নামটি শিরোনাম বা বিবরণে হুবহু থাকতে হবে; “sp./cf.” বা উপ-প্রজাতি/প্রকরণের নাম থাকলে বাতিল
      if (!hay.includes(ql)) return null
      if (UNCERTAIN_ABBR.test(title)) return null
      if (infraspecificReason(query, title)) return null
    } else {
      const hits = words.filter((word) => hay.includes(word)).length
      const need = words.length >= 3 ? Math.ceil(words.length / 2) : 1
      if (hits < need) return null
      if (words.length <= 2 && !hay.includes(words[0])) return null
    }
    if (lower.includes(ql)) score += 4
    else if (description.includes(ql)) score += 2
    else if (lower.includes(words[0])) score += 1
  }
  if (ii.mime === 'image/jpeg') score += 0.5
  if (lic.publicDomain) score += 0.2
  return { title: page.title, score: Number(score.toFixed(2)), index, lic, ii }
}

async function findReplacement(entry) {
  if (!entry.query) return { candidates: [], searched: true }
  // তিনটি কুয়েরি: শিরোনামে নাম, সব শব্দ, এবং হুবহু বাক্যাংশ (নাম প্রায়ই শুধু বিবরণে থাকে)
  const queries = [`intitle:"${entry.query}"`, `${entry.query} filetype:bitmap`, `"${entry.query}" filetype:bitmap`]
  const found = new Map()
  let searched = 0
  for (const query of queries) {
    let pages = []
    try {
      pages = await searchPages(query)
      searched++
    } catch {
      continue
    }
    pages.forEach((page, index) => {
      const candidate = scoreCandidate(entry, page, index)
      if (!candidate) return
      const previous = found.get(candidate.title)
      if (!previous || candidate.score > previous.score) found.set(candidate.title, candidate)
    })
    if (found.size >= 3) break
  }
  return { candidates: [...found.values()].sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 3), searched: searched > 0 }
}

/* ───────────────────────── per-entry pipeline ───────────────────────── */

async function verifyMatch(entry, out, top, scored) {
  const titles = [top.title, ...(top.duplicates || [])]
  const info = await imageInfo('commons.wikimedia.org', titles, { meta: true })
  let chosen = null
  let chosenDecision = null
  for (const title of titles) {
    const ii = info.get(title)
    if (!ii) continue
    const lic = licenseOf(ii.extmetadata)
    const decision = creditDecision(lic)
    if (!chosen) {
      chosen = { title, ii, lic }
      chosenDecision = decision
    }
    if (decision.ok) {
      chosen = { title, ii, lic }
      chosenDecision = decision
      break
    }
  }
  if (!chosen) {
    out.notes.push('matched file has no imageinfo')
    return false
  }
  const { ii, lic } = chosen
  const decision = chosenDecision
  out.match = {
    title: chosen.title,
    ncc: top.ncc,
    full: top.full,
    crop: top.crop,
    width: ii.width,
    height: ii.height,
    mime: ii.mime,
    sha1: ii.sha1,
    source: ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(chosen.title.replace(/ /g, '_'))}`,
    artist: decision.credit || lic.artist,
    license: lic.name,
    licenseUrl: lic.url,
  }
  const others = titles.filter((title) => title !== chosen.title)
  if (others.length) out.notes.push(`same picture also on Commons as: ${others.join('; ')}`)
  if (!decision.ok) {
    out.notes.push(decision.reason)
    return false
  }
  out.status = 'verified'
  const identity = identityNotes(entry.query, chosen.title)
  if (identity.length) out.identity = identity
  const runnerUp = scored.find((candidate) => candidate.title !== chosen.title)
  if (runnerUp && runnerUp.ncc >= FULL_THRESHOLD && top.ncc - runnerUp.ncc < FULL_MARGIN) {
    out.notes.push(`near-duplicate candidates: ${scored.filter((c) => c.title !== chosen.title).slice(0, 2).map((s) => `${s.title} (${s.ncc})`).join('; ')}`)
  }
  return true
}

/** প্রার্থীদের মাপ-ভিত্তিক সংক্ষিপ্ত তালিকা ধরে ধাপে ধাপে পিক্সেল-ম্যাচ */
async function matchTiers(entry, out, infos, stage, always = []) {
  const t = tiers(entry, infos)
  const seen = new Set([...t.t1, ...t.t2, ...t.t3, ...t.t4])
  const src = always.filter((ii) => !seen.has(ii))
  out.shortlist = out.shortlist || {}
  out.shortlist[stage] = { t1: t.t1.length, t2: t.t2.length, t3: t.t3.length, t4: t.t4.length, src: src.length }
  const tried = []
  for (const [name, list] of [['t1', t.t1], ['t2', t.t2], ['t3', t.t3], ['t4', t.t4], ['src', src]]) {
    if (!list.length) continue
    const { scored, failed } = await scoreCandidates(entry, list)
    tried.push(`${name}:${scored.length}${failed ? `(${failed} failed)` : ''}`)
    const top = decide(entry, scored)
    if (top && (await verifyMatch(entry, out, top, scored))) return true
    // সবচেয়ে সম্ভাব্য প্রার্থীর থাম্বনেইল না এলে ছবি বদলানো হয় না — পরের রানে আবার চেষ্টা হয়
    if (failed && (name === 't1' || name === 't2' || name === 'src')) {
      out.downloadFailed = true
      break
    }
  }
  out.tried = `${out.tried || ''}${stage}[${tried.join(' ')}] `
  return false
}

async function processEntry(entry, outDir) {
  const out = { file: entry.file, slug: entry.slug, subject: entry.subject, source: entry.source, status: 'pending', notes: [] }
  const src = parseSource(entry.source)
  let lookupFailed = false
  try {
    if (src.type === 'file') {
      out.method = 'file-page'
      const infos = [...(await imageInfo('commons.wikimedia.org', [src.title], { width: THUMB_WIDTH })).values()]
      // উৎস-ফাইলটি মাপের সংক্ষিপ্ত তালিকায় না পড়লেও (যেমন ক্রপ করা ছবি) শেষ ধাপে সেটি ক্রপ-ম্যাচ করা হয়
      if (await matchTiers(entry, out, infos, 'source', infos)) return out
    } else if (src.type === 'category') {
      out.method = 'category'
      const infos = await categoryInfos(src.title)
      out.candidates = infos.length
      if (await matchTiers(entry, out, infos, 'source')) return out
    } else if (src.type === 'page') {
      out.method = 'gallery-page'
      const infos = await pageInfos('commons.wikimedia.org', src.title)
      out.candidates = infos.length
      if (await matchTiers(entry, out, infos, 'source')) return out
    } else if (src.type === 'wikipedia') {
      out.method = 'wikipedia-page'
      const infos = await pageInfos(src.host, src.title)
      out.candidates = infos.length
      if (await matchTiers(entry, out, infos, 'source')) return out
    } else {
      out.method = src.type
    }

    // উৎস-পাতায় না মিললে প্রজাতির নামে কমন্স সার্চের ফলাফলের সঙ্গে মেলানো
    if (entry.query && !out.downloadFailed) {
      const titles = new Set()
      let searched = 0
      for (const query of [`intitle:"${entry.query}"`, `${entry.query} filetype:bitmap`, `"${entry.query}" filetype:bitmap`]) {
        try {
          for (const title of await searchTitles(query)) titles.add(title)
          searched++
        } catch {
          /* পরের কুয়েরিতে যায় */
        }
      }
      out.searchCandidates = titles.size
      if (searched) {
        out.method = `${out.method}+search`
        if (titles.size) {
          const info = await imageInfo('commons.wikimedia.org', [...titles], { width: THUMB_WIDTH })
          if (await matchTiers(entry, out, [...info.values()], 'search')) return out
        }
      } else {
        lookupFailed = true
      }
    }
  } catch (error) {
    out.notes.push(`error: ${error.message}`)
    lookupFailed = true
  }

  if (out.downloadFailed || lookupFailed) {
    out.notes.push(out.downloadFailed ? 'thumbnail download failed; will retry' : 'source lookup failed; will retry')
    return out
  }
  out.notes.push(['empty', 'other'].includes(src.type) ? 'no Commons source recorded' : 'no pixel match above threshold')
  out.notes = [...new Set(out.notes)]

  try {
    const { candidates, searched } = await findReplacement(entry)
    if (!searched) {
      out.notes.push('replacement search failed; will retry')
      return out
    }
    if (!candidates.length) {
      out.notes.push('no replacement candidate found')
      return out
    }
    const pick = candidates[0]
    const res = await fetchBuf(
      [pick.ii.thumburl || pick.ii.url, pick.ii.url]
        .filter((url, index, all) => url && all.indexOf(url) === index)
        .map((url) => ({ url, fmt: fmtOf(pick.ii.mime, url) }))
        .filter((candidate) => candidate.fmt),
    )
    if (!res.ok) {
      out.notes.push(res.transient ? 'replacement download failed; will retry' : 'replacement file unavailable')
      return out
    }
    const buf = res.buf
    const ext = pick.ii.mime === 'image/png' ? 'png' : 'jpg'
    const name = `${String(entry.index).padStart(4, '0')}.${ext}`
    await fsp.writeFile(path.join(outDir, 'repl', name), buf)
    const decision = creditDecision(pick.lic)
    out.status = 'replace'
    out.repl = {
      file: `repl/${name}`,
      title: pick.title,
      source: pick.ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(pick.title.replace(/ /g, '_'))}`,
      artist: decision.credit || pick.lic.artist,
      license: pick.lic.name,
      licenseUrl: pick.lic.url,
      width: pick.ii.thumbwidth || pick.ii.width,
      height: pick.ii.thumbheight || pick.ii.height,
      mime: pick.ii.mime,
      sha1: sha1(buf),
      score: pick.score,
      alternates: candidates.slice(1).map((c) => ({ title: c.title, artist: c.lic.artist, license: c.lic.name, score: c.score })),
    }
  } catch (error) {
    out.notes.push(`replacement error: ${error.message}`)
  }
  return out
}

/* ───────────────────────── main ───────────────────────── */

/** `convert` না থাকলে কোনো ছবি র‍্যাস্টার করা যাবে না — শুরুতেই থামা ভালো (চুপচাপ সব “pending” দেওয়ার চেয়ে) */
function assertImageMagick() {
  const probe = spawnSync('convert', ['-version'], { encoding: 'utf8' })
  if (probe.error || probe.status !== 0) {
    console.error('ImageMagick-এর `convert` পাওয়া যায়নি — পিক্সেল-ম্যাচিং অসম্ভব (apt-get install imagemagick)।')
    process.exit(3)
  }
}

async function main() {
  const [input, outDir = 'credits-work/out'] = process.argv.slice(2)
  if (!input) {
    console.error('usage: node scripts/verify-media-credits.cjs <pending.json> [outDir]')
    process.exit(2)
  }
  assertImageMagick()
  const pending = JSON.parse(await fsp.readFile(input, 'utf8'))
  await fsp.mkdir(path.join(outDir, 'repl'), { recursive: true })

  // আগের রানের ফলাফল থাকলে সেখান থেকে শুরু (resume)
  const results = new Array(pending.length)
  let resumed = 0
  try {
    const previous = JSON.parse(await fsp.readFile(path.join(outDir, 'result.json'), 'utf8'))
    const byFile = new Map((previous.entries || []).map((entry) => [entry.file, entry]))
    pending.forEach((entry, index) => {
      const done = byFile.get(entry.file)
      // নেটওয়ার্ক/রেট-লিমিটজনিত ব্যর্থতা (“will retry”) থাকলে সেটি আবার চালানো হয়
      const retry = done?.status === 'pending' && (done.notes || []).some((note) => /will retry/.test(note))
      if (done && !retry) {
        results[index] = done
        resumed++
      }
    })
  } catch {
    /* নতুন রান */
  }

  const order = { file: 0, category: 1, page: 2, wikipedia: 3, other: 4, empty: 5 }
  const entries = pending.map((entry, index) => ({ ...entry, index, thumb: Buffer.from(entry.thumb, 'base64') }))
  entries.sort((a, b) => order[parseSource(a.source).type] - order[parseSource(b.source).type] || a.index - b.index)

  let done = resumed
  let stopped = false
  let writeChain = Promise.resolve()
  const writeResults = () => {
    writeChain = writeChain.then(async () => {
      const finished = results.filter(Boolean)
      await fsp.writeFile(
        path.join(outDir, 'result.json'),
        JSON.stringify({ generatedAt: new Date().toISOString(), ua: UA, total: entries.length, finished: finished.length, entries: finished }),
      )
    })
    return writeChain
  }
  const log = (line) => fsp.appendFile(path.join(outDir, 'log.txt'), `${new Date().toISOString()} ${line}\n`)

  await pool(entries, ENTRY_CONCURRENCY, async (entry) => {
    if (results[entry.index]) return
    if (stopped) return
    if (Date.now() - startedAt > DEADLINE_MS) {
      stopped = true
      return
    }
    const result = await processEntry(entry, outDir)
    results[entry.index] = result
    done++
    await log(`entry ${entry.file} ${result.status} ${result.method} shortlist=${JSON.stringify(result.shortlist || {})} tried=${result.tried || ''} dl=${stats.dlOk}/${stats.dl429}/${stats.dlOther} notes=${JSON.stringify(result.notes)} err=${JSON.stringify(stats.errors[stats.errors.length - 1] || '')}`)
    if (done % 15 === 0) await writeResults()
  })
  await writeResults()

  const finished = results.filter(Boolean)
  const summary = { total: entries.length, finished: finished.length, resumed, verified: 0, replace: 0, pending: 0, byMethod: {}, downloads: { ...stats, failures: undefined, errors: undefined }, failures: stats.failures, errors: stats.errors }
  for (const result of finished) {
    summary[result.status] = (summary[result.status] || 0) + 1
    const method = result.status === 'replace' ? `${result.method}→replace` : result.status === 'verified' ? `${result.method}→verified` : result.method
    summary.byMethod[method] = (summary.byMethod[method] || 0) + 1
  }
  await fsp.writeFile(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2))
  await log(`done ${JSON.stringify(summary)}`)
  console.log(JSON.stringify(summary, null, 2))
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}

module.exports = { areaResample32, grayRaster, localThumb, ncc, bestMatch, parseSource, stripHtml, licenseOf, cleanArtist, tiers, expectedAt, isBinomial, infraspecificReason, identityNotes, scoreCandidate }
