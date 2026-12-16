#!/usr/bin/env node
/**
 * Offline contract check for every Wikimedia Commons file URL the site can render.
 *
 * Why this exists (2026): Wikimedia moved thumbnails to `thumb.wikimedia.org`
 * and now serves thumbnails only at the standard width ladder
 * (20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840 px). Any other width
 * is rejected, and a wrong path prefix or a differently normalised (NFC/NFD)
 * file name returns 404 — silently, because the image just does not appear.
 *
 * Two passes, no network:
 *   1. static  — every literal `upload.wikimedia.org` / `thumb.wikimedia.org`
 *      URL in `data/seed` and `lib` (template literals with `${…}` are skipped)
 *   2. runtime — the seed is loaded through `register-typescript.cjs` and every
 *      URL of `SPECIES`, `SEED_IMAGES` and `SEED_VIDEOS` is checked, which
 *      covers URLs that are assembled from data at runtime
 *
 * For each URL it verifies:
 *   - path shape `/wikipedia/commons/[thumb/]<h1>/<h1h2>/<name>[/<W>px-<name>]`
 *   - `<h1>/<h1h2>` equals the first three hex digits of md5(<name>) — this
 *     catches typos, renamed files and NFC/NFD mismatches in one test
 *   - thumbnail widths are on the standard ladder and the thumb file name
 *     matches the source file name
 *   - the host is on the image-optimizer allow-list (`lib/image-hosts.mjs`)
 *
 * Existence of the files themselves is not checked here (that needs the
 * Commons API); see docs/BIODIVERSITY-AUDIT.md for the last online pass.
 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
const STEPS = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840]
const URL_RE = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\//

function sourceFiles() {
  const out = []
  for (const dir of ['data/seed', 'lib']) {
    for (const name of fs.readdirSync(path.join(root, dir)).sort()) {
      if (/\.(ts|tsx|mjs|cjs|js)$/.test(name)) out.push(path.join(dir, name))
    }
  }
  return out
}

/** Strip punctuation that belongs to the surrounding code, not to the URL. */
function trimUrl(raw) {
  let url = raw
  for (;;) {
    const last = url[url.length - 1]
    if (last === '.' || last === ',' || last === ';' || last === "'") url = url.slice(0, -1)
    else if (last === ')' && url.split(')').length > url.split('(').length) url = url.slice(0, -1)
    else return url
  }
}

function checkUrl(url) {
  const problems = []
  let u
  try {
    u = new URL(url)
  } catch {
    return ['not a valid URL']
  }
  if (u.search) problems.push('has a query string')
  const seg = u.pathname.split('/').filter(Boolean)
  const isThumb = seg[2] === 'thumb'
  if (seg[0] !== 'wikipedia' || seg[1] !== 'commons') problems.push(`unexpected project path /${seg[0]}/${seg[1]}`)
  const name = isThumb ? seg[5] : seg[4]
  if (!name) return [...problems, 'missing file name']
  if (seg.length !== (isThumb ? 7 : 5)) problems.push(`unexpected path depth (${seg.length} segments)`)

  let decoded
  try {
    decoded = decodeURIComponent(name)
  } catch {
    return [...problems, 'file name is not valid percent-encoding']
  }
  // NFC and NFD file names both exist in the wild; only the md5 test below decides
  // which form the hash directory was built from.
  const md5 = crypto.createHash('md5').update(decoded).digest('hex')
  const h1 = isThumb ? seg[3] : seg[2]
  const h2 = isThumb ? seg[4] : seg[3]
  if (h1 !== md5[0] || h2 !== md5.slice(0, 2)) {
    problems.push(`path prefix ${h1}/${h2} does not match md5(${JSON.stringify(decoded)}) = ${md5.slice(0, 2)} (wrong file, or NFC/NFD mismatch)`)
  }

  if (isThumb) {
    const last = seg[6] || ''
    const m = /^(?:lossy-)?(?:page\d+-)?(\d+)px-(.+)$/.exec(last)
    if (!m) {
      problems.push(`thumbnail segment "${last}" is not <width>px-<name>`)
    } else {
      const width = Number(m[1])
      if (!STEPS.includes(width)) problems.push(`thumbnail width ${width}px is not a standard step (${STEPS.join(', ')})`)
      if (m[2] !== name && m[2] !== `${name}.jpg`) problems.push(`thumbnail file "${m[2]}" does not match source "${name}"`)
    }
  }
  return problems
}

/** Pass 1 — literal URLs in the source files. */
function collectStatic() {
  const seen = new Map()
  for (const rel of sourceFiles()) {
    // `\'` (apostrophe escaped inside a single-quoted string) is the same
    // character as `%27` in a URL.
    const text = fs.readFileSync(path.join(root, rel), 'utf8').replace(/\\'/g, '%27')
    const re = /https:\/\/(?:upload|thumb)\.wikimedia\.org\/[^\s"`<>\\\]\}]+/g
    let m
    while ((m = re.exec(text))) {
      const url = trimUrl(m[0])
      if (url.includes('${')) continue // template literal, not a concrete URL
      const line = text.slice(0, m.index).split('\n').length
      if (!seen.has(url)) seen.set(url, [])
      seen.get(url).push(`${rel}:${line}`)
    }
  }
  return seen
}

/** Pass 2 — URLs of the loaded seed, including the ones built from data. */
function collectRuntime() {
  const seen = new Map()
  const add = (url, where) => {
    if (typeof url !== 'string' || !URL_RE.test(url)) return
    if (!seen.has(url)) seen.set(url, [])
    seen.get(url).push(where)
  }
  require('./register-typescript.cjs')
  const { SPECIES } = require('../data/seed/index.ts')
  const { SEED_IMAGES } = require('../data/seed/media-images.ts')
  const { SEED_VIDEOS } = require('../data/seed/media-videos.ts')
  for (const s of SPECIES) {
    add(s.image, `runtime species ${s.slug} image`)
    for (const g of s.gallery || []) add(g, `runtime species ${s.slug} gallery`)
    for (const m of s.media || []) {
      for (const k of ['url', 'directMediaUrl', 'thumbUrl']) add(m[k], `runtime species ${s.slug} media.${k}`)
    }
  }
  for (const m of SEED_IMAGES || []) add(m.file, 'runtime SEED_IMAGES')
  for (const list of Object.values(SEED_VIDEOS || {})) {
    for (const v of list) for (const k of ['url', 'directMediaUrl', 'thumbUrl']) add(v[k], 'runtime SEED_VIDEOS')
  }
  return seen
}

async function main() {
  const { canOptimizeImage } = await import(path.join(root, 'lib/image-hosts.mjs'))
  const staticUrls = collectStatic()
  const runtimeUrls = collectRuntime()
  const all = new Map(staticUrls)
  for (const [url, where] of runtimeUrls) all.set(url, [...(all.get(url) || []), ...where])

  const problems = []
  let thumbs = 0
  let runtimeOnly = 0
  const hosts = new Set()
  for (const [url, where] of all) {
    hosts.add(new URL(url).hostname)
    if (url.includes('/thumb/')) thumbs++
    if (!staticUrls.has(url)) runtimeOnly++
    for (const p of checkUrl(url)) problems.push(`${where[0]}: ${p}\n    ${url}`)
    if (!canOptimizeImage(url)) problems.push(`${where[0]}: host is not on the image-optimizer allow-list\n    ${url}`)
  }

  console.log(
    `Commons URLs: ${all.size} unique (${thumbs} thumbnails, ${all.size - thumbs} originals; ${runtimeOnly} only built at runtime) on ${[...hosts].sort().join(', ')}`,
  )
  if (problems.length) {
    console.error(`✗ ${problems.length} problem(s):`)
    for (const p of problems.slice(0, 25)) console.error('  - ' + p)
    if (problems.length > 25) console.error(`  … and ${problems.length - 25} more`)
    process.exitCode = 1
    return
  }
  console.log('✓ all Commons URLs have consistent md5 paths, standard thumbnail widths and allowed hosts')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
