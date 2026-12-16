#!/usr/bin/env node
/**
 * §12 — public/seed-এর “যাচাই বাকি” ছবিগুলোর উৎস, লেখক ও লাইসেন্স শনাক্ত করে।
 *
 * কীভাবে কাজ করে:
 *   1. `scripts/credits-pending.cjs` একটি কাজের তালিকা (pending.json) বানায় — প্রতিটি ছবির
 *      ৩২×৩২ গ্রেস্কেল থাম্বনেইল, মাপ, উৎস-পাতার লিংক ও প্রজাতির বৈজ্ঞানিক নামসহ।
 *   2. এই স্ক্রিপ্ট উইকিমিডিয়া কমন্স API দিয়ে উৎস-পাতার প্রার্থী ফাইলগুলোর ১২০px থাম্বনেইল
 *      এনে স্থানীয় ছবির সঙ্গে পিক্সেল-ম্যাচ (normalized cross-correlation) করে। মিললে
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
 */
const { spawn } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')

const UA =
  process.env.CREDITS_UA ||
  `RuposhiBanglaCreditAudit/1.0 (+https://github.com/abdurrahman58nayem/ruposhibangla) Node.js/${process.version}`
const API_BASE = process.env.CREDITS_API_BASE || ''
const UPLOAD_BASE = process.env.CREDITS_UPLOAD_BASE || ''
const DEADLINE_MS = Number(process.env.CREDITS_DEADLINE_MIN || 75) * 60_000
const startedAt = Date.now()

const RASTER = 96
const THUMB_WIDTH = 120
const FULL_THRESHOLD = 0.93
const CROP_THRESHOLD = 0.96
const FULL_MARGIN = 0.04
const CROP_MARGIN = 0.06
const CROP_SCALES = [1, 0.85, 0.7]
const THUMB_CONCURRENCY = 6
const ENTRY_CONCURRENCY = 2
const MAX_CATEGORY_FILES = 900
const MAX_PAGE_IMAGES = 900
const META_FIELDS = 'Artist|LicenseShortName|LicenseUrl|UsageTerms|AttributionRequired|Copyrighted|Credit|ObjectName|ImageDescription'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex')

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

/* ───────────────────────── network ───────────────────────── */

async function fetchJson(url, body, tries = 5) {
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
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`)
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status}`)
        error.fatal = true
        throw error
      }
      return await res.json()
    } catch (error) {
      lastError = error
      if (error.fatal || i === tries - 1) break
      await sleep(1000 * (i + 1))
    }
  }
  throw lastError
}

async function api(host, params) {
  const base = API_BASE || `https://${host}/w/api.php`
  const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  return fetchJson(base, body)
}

async function fetchBuf(url, tries = 4) {
  if (UPLOAD_BASE) url = UPLOAD_BASE + new URL(url).pathname
  let lastError
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*' }, signal: AbortSignal.timeout(45_000) })
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`)
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status}`)
        error.fatal = res.status === 400 || res.status === 403 || res.status === 404
        throw error
      }
      return Buffer.from(await res.arrayBuffer())
    } catch (error) {
      lastError = error
      if (error.fatal || i === tries - 1) break
      await sleep(1000 * (i + 1))
    }
  }
  throw lastError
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
  const lower = String(url || '').toLowerCase()
  if (/\.png($|\?)/.test(lower)) return 'png'
  if (/\.gif($|\?)/.test(lower)) return 'gif'
  if (/\.webp($|\?)/.test(lower)) return 'webp'
  if (/\.tiff?($|\?)/.test(lower)) return 'tiff'
  if (/\.jpe?g($|\?)/.test(lower)) return 'jpeg'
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
  for (const scale of CROP_SCALES) {
    let ch = Math.min(raster.h, Math.round(raster.h * scale))
    let cw = Math.min(raster.w, Math.round(ch * a))
    if (cw > raster.w) {
      cw = raster.w
      ch = Math.min(raster.h, Math.round(cw / a))
    }
    if (cw < 8 || ch < 8) continue
    if (Math.abs(cw / ch / a - 1) > 0.03) continue
    const steps = scale === 1 ? 12 : 4
    for (let iy = 0; iy <= steps; iy++) {
      for (let ix = 0; ix <= steps; ix++) {
        const x0 = Math.round(((raster.w - cw) * ix) / steps)
        const y0 = Math.round(((raster.h - ch) * iy) / steps)
        if (x0 === 0 && y0 === 0 && cw === raster.w && ch === raster.h) continue
        consider(x0, y0, cw, ch)
      }
    }
  }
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

async function categoryFiles(title, cap = MAX_CATEGORY_FILES) {
  const out = []
  let cont = {}
  while (out.length < cap) {
    const json = await api('commons.wikimedia.org', { action: 'query', list: 'categorymembers', cmtitle: title, cmtype: 'file', cmlimit: '500', ...cont })
    for (const member of json.query?.categorymembers || []) out.push(member.title)
    if (!json.continue) break
    cont = json.continue
  }
  return out.slice(0, cap)
}

async function pageImages(host, title, cap = MAX_PAGE_IMAGES) {
  const out = []
  let cont = {}
  while (out.length < cap) {
    const json = await api(host, { action: 'query', titles: title, prop: 'images', imlimit: '500', redirects: '1', ...cont })
    for (const page of json.query?.pages || []) for (const image of page.images || []) out.push(image.title)
    if (!json.continue) break
    cont = json.continue
  }
  return [...new Set(out.filter((t) => /^File:/i.test(t)))].slice(0, cap)
}

async function imageInfo(host, titles, { width = 0, meta = false } = {}) {
  const out = new Map()
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40)
    const params = {
      action: 'query',
      titles: batch.join('|'),
      prop: 'imageinfo',
      iiprop: `url|size|mime${meta ? '|sha1|extmetadata' : ''}`,
      redirects: '1',
    }
    if (width) params.iiurlwidth = String(width)
    if (meta) params.iiextmetadatafilter = META_FIELDS
    const json = await api(host, params)
    for (const page of json.query?.pages || []) {
      if (page.missing || !page.imageinfo?.length) continue
      const info = page.imageinfo[0]
      out.set(page.title, { title: page.title, ...info })
    }
  }
  return out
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

function licenseOf(ext) {
  const value = (key) => stripHtml(ext?.[key]?.value)
  const short = value('LicenseShortName')
  const usage = value('UsageTerms')
  const url = value('LicenseUrl')
  const credit = value('Credit')
  const artist = value('Artist') || (/^(own work|self-published)/i.test(credit) ? '' : credit)
  const name = short || usage
  const lower = name.toLowerCase()
  const nonFree = /\b(nc|nd|non-?commercial|no ?deriv|fair use|all rights reserved)\b/.test(lower) || /by-nc|by-nd/.test(url)
  const free =
    !nonFree &&
    /^(cc[ -]?by|cc0|cc-zero|public domain|pd\b|pd-|gfdl|attribution|free art|fal\b|no restrictions|copyrighted free use|cc[ -]?pddl)/.test(lower)
  const publicDomain = /^(cc0|cc-zero|public domain|pd\b|pd-|no restrictions|cc[ -]?pddl)/.test(lower) || /publicdomain\/zero/.test(url)
  const artistKnown = Boolean(artist) && !/^(unknown|unknown author|anonymous|অজানা)$/i.test(artist)
  return { name, url, artist: artist.slice(0, 200), artistKnown, free, publicDomain }
}

function creditDecision(lic) {
  if (!lic.free) return { ok: false, reason: `license not free or unknown: ${lic.name || '(none)'}` }
  if (!lic.artistKnown && !lic.publicDomain) return { ok: false, reason: 'author unknown for an attribution license' }
  return { ok: true, credit: lic.artistKnown ? lic.artist : 'অজানা লেখক (পাবলিক ডোমেইন)' }
}

/* ───────────────────────── matching ───────────────────────── */

async function matchEntry(entry, titles, host = 'commons.wikimedia.org') {
  const info = await imageInfo(host, titles, { width: THUMB_WIDTH })
  const scored = []
  await pool([...info.values()], THUMB_CONCURRENCY, async (ii) => {
    const url = ii.thumburl || ii.url
    const fmt = fmtOf(ii.thumbmime || ii.mime, url)
    if (!url || !fmt) return
    try {
      const buf = await fetchBuf(url)
      const raster = await grayRaster(buf, fmt)
      const match = bestMatch(entry, raster)
      scored.push({ title: ii.title, ncc: Number(match.ncc.toFixed(4)), full: match.full, crop: match.crop, w: ii.width, h: ii.height, mime: ii.mime })
    } catch {
      /* একটি প্রার্থীর থাম্বনেইল না এলে বাকি প্রার্থীদের ম্যাচিং চলে */
    }
  })
  scored.sort((a, b) => b.ncc - a.ncc || a.title.localeCompare(b.title))
  return scored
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

/* ───────────────────────── replacement ───────────────────────── */

const EXCLUDE_TITLE =
  /\b(map|maps|range|distribution|stamp|stamps|diagram|diagrams|drawing|drawings|illustration|illustrations|plate|plates|logo|logos|icon|icons|chart|charts|graph|graphs|flag|flags|coat|seal|signature|poster|posters|label|labels|scan|scans|page|pages|book|books|manuscript|document|text|postcard|banknote|coin|coins|statue|sculpture|painting|engraving|lithograph|sketch|silhouette|locator|blank|template|svg|taxobox|barnstar|award|ribbon|banner)\b/i

function scoreCandidate(entry, page, index) {
  const ii = page.imageinfo[0]
  const lic = licenseOf(ii.extmetadata)
  if (!creditDecision(lic).ok) return null
  if (!['image/jpeg', 'image/png'].includes(ii.mime)) return null
  if (!(ii.width >= 600 && ii.height >= 400)) return null
  const title = page.title.replace(/^File:/i, '')
  if (EXCLUDE_TITLE.test(title)) return null
  const query = (entry.query || '').toLowerCase()
  const lower = title.toLowerCase()
  if (/\bsp\.|\bspp\.|\bcf\.|\baff\./.test(lower) && query && !lower.includes(query)) return null
  const description = `${stripHtml(ii.extmetadata?.ObjectName?.value)} ${stripHtml(ii.extmetadata?.ImageDescription?.value)}`.toLowerCase()
  let score = Math.max(0, 3 - index / 10)
  if (query && lower.includes(query)) score += 4
  else if (query && lower.includes(query.split(' ')[0])) score += 1.5
  if (query && description.includes(query)) score += 1
  if (ii.mime === 'image/jpeg') score += 0.5
  if (lic.publicDomain) score += 0.2
  return { title: page.title, score: Number(score.toFixed(2)), index, lic, ii }
}

async function findReplacement(entry) {
  if (!entry.query) return []
  const queries = [`intitle:"${entry.query}"`, `${entry.query} filetype:bitmap`]
  const found = new Map()
  for (const query of queries) {
    let pages = []
    try {
      pages = await searchPages(query)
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
  return [...found.values()].sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 3)
}

/* ───────────────────────── per-entry pipeline ───────────────────────── */

async function verifyMatch(out, top, scored) {
  const titles = [top.title, ...(top.duplicates || [])]
  const info = await imageInfo('commons.wikimedia.org', titles, { meta: true })
  let chosen = null
  let chosenDecision = null
  for (const title of titles) {
    const ii = info.get(title)
    if (!ii) continue
    const decision = creditDecision(licenseOf(ii.extmetadata))
    if (!chosen) {
      chosen = { title, ii, lic: licenseOf(ii.extmetadata) }
      chosenDecision = decision
    }
    if (decision.ok) {
      chosen = { title, ii, lic: licenseOf(ii.extmetadata) }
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
  const runnerUp = scored.find((candidate) => candidate.title !== chosen.title)
  if (runnerUp && runnerUp.ncc >= FULL_THRESHOLD && top.ncc - runnerUp.ncc < FULL_MARGIN) {
    out.notes.push(`near-duplicate candidates: ${scored.filter((c) => c.title !== chosen.title).slice(0, 2).map((s) => `${s.title} (${s.ncc})`).join('; ')}`)
  }
  return true
}

function dedupeScored(scored) {
  const byTitle = new Map()
  for (const item of scored) {
    const previous = byTitle.get(item.title)
    if (!previous || item.ncc > previous.ncc) byTitle.set(item.title, item)
  }
  return [...byTitle.values()].sort((a, b) => b.ncc - a.ncc || a.title.localeCompare(b.title))
}

async function processEntry(entry, outDir) {
  const out = { file: entry.file, slug: entry.slug, subject: entry.subject, source: entry.source, status: 'pending', notes: [] }
  const src = parseSource(entry.source)
  let scored = []
  try {
    if (src.type === 'file') {
      out.method = 'file-page'
      scored = await matchEntry(entry, [src.title])
    } else if (src.type === 'category') {
      out.method = 'category'
      const titles = await categoryFiles(src.title)
      out.candidates = titles.length
      scored = await matchEntry(entry, titles)
    } else if (src.type === 'page') {
      out.method = 'gallery-page'
      const titles = await pageImages('commons.wikimedia.org', src.title)
      out.candidates = titles.length
      scored = await matchEntry(entry, titles)
    } else if (src.type === 'wikipedia') {
      out.method = 'wikipedia-page'
      const titles = await pageImages(src.host, src.title)
      out.candidates = titles.length
      scored = await matchEntry(entry, titles, src.host)
    } else {
      out.method = src.type
    }
    let top = decide(entry, scored)
    if (top && (await verifyMatch(out, top, scored))) return out
    out.notes = [...new Set(out.notes)]

    // উৎস-পাতায় না মিললে প্রজাতির নামে কমন্স সার্চের ফলাফলের সঙ্গে মেলানো
    if (entry.query) {
      const titles = new Set()
      for (const query of [`intitle:"${entry.query}"`, `${entry.query} filetype:bitmap`]) {
        try {
          for (const page of await searchPages(query)) titles.add(page.title)
        } catch {
          /* পরের কুয়েরিতে যায় */
        }
      }
      out.searchCandidates = titles.size
      if (titles.size) {
        scored = dedupeScored(scored.concat(await matchEntry(entry, [...titles])))
        top = decide(entry, scored)
        out.method = `${out.method}+search`
        if (top && (await verifyMatch(out, top, scored))) return out
      }
    }
    out.best = scored.slice(0, 3).map((s) => ({ title: s.title, ncc: s.ncc, full: s.full }))
    if (!top) out.notes.push(['empty', 'other'].includes(src.type) ? 'no Commons source recorded' : 'no pixel match above threshold')
  } catch (error) {
    out.notes.push(`error: ${error.message}`)
  }

  out.notes = [...new Set(out.notes)]
  try {
    const candidates = await findReplacement(entry)
    if (!candidates.length) {
      out.notes.push('no replacement candidate found')
      return out
    }
    const pick = candidates[0]
    const url = pick.ii.thumburl || pick.ii.url
    const buf = await fetchBuf(url)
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

async function main() {
  const [input, outDir = 'credits-work/out'] = process.argv.slice(2)
  if (!input) {
    console.error('usage: node scripts/verify-media-credits.cjs <pending.json> [outDir]')
    process.exit(2)
  }
  const pending = JSON.parse(await fsp.readFile(input, 'utf8'))
  await fsp.mkdir(path.join(outDir, 'repl'), { recursive: true })

  const order = { file: 0, category: 1, page: 2, wikipedia: 3, other: 4, empty: 5 }
  const entries = pending.map((entry, index) => ({ ...entry, index, thumb: Buffer.from(entry.thumb, 'base64') }))
  entries.sort((a, b) => order[parseSource(a.source).type] - order[parseSource(b.source).type] || a.index - b.index)

  const results = new Array(entries.length)
  let done = 0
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
  await pool(entries, ENTRY_CONCURRENCY, async (entry) => {
    if (stopped) return
    if (Date.now() - startedAt > DEADLINE_MS) {
      stopped = true
      return
    }
    results[entry.index] = await processEntry(entry, outDir)
    done++
    if (done % 20 === 0) {
      await writeResults()
      console.log(`[${done}/${entries.length}] ${entry.file}`)
    }
  })
  await writeResults()

  const finished = results.filter(Boolean)
  const summary = { total: entries.length, finished: finished.length, verified: 0, replace: 0, pending: 0, byMethod: {} }
  for (const result of finished) {
    summary[result.status] = (summary[result.status] || 0) + 1
    const method = result.status === 'replace' ? `${result.method}→replace` : result.status === 'verified' ? `${result.method}→verified` : result.method
    summary.byMethod[method] = (summary.byMethod[method] || 0) + 1
  }
  await fsp.writeFile(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
  const unresolved = finished.filter((r) => r.status === 'pending')
  if (unresolved.length) {
    console.log('unresolved:')
    for (const r of unresolved) console.log(`  ${r.file} — ${r.notes.join(' | ')}`)
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}

module.exports = { areaResample32, grayRaster, localThumb, ncc, parseSource, stripHtml, licenseOf }
