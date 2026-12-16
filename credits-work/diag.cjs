// Temporary diagnostic for the credits verification job: thumbnail throttling + dimension hypothesis.
// Writes credits-work/diag.json (committed by the workflow so the sandbox can read it).
const fs = require('node:fs')
const path = require('node:path')

const UA = process.env.CREDITS_UA || `RuposhiBanglaCreditAudit/1.0 (+https://github.com/abdurrahman58nayem/ruposhibangla) Node.js/${process.version}`
const BROWSER_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const out = { ua: UA, startedAt: new Date().toISOString(), tests: [], dims: [], errors: [] }

async function get(url, headers = {}) {
  const started = Date.now()
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(30_000) })
    const buf = Buffer.from(await res.arrayBuffer())
    return {
      url,
      status: res.status,
      ms: Date.now() - started,
      bytes: buf.length,
      type: res.headers.get('content-type'),
      retryAfter: res.headers.get('retry-after'),
      xcache: res.headers.get('x-cache'),
      server: res.headers.get('server'),
      finalUrl: res.url,
      head: res.status === 200 ? undefined : buf.subarray(0, 240).toString('utf8'),
    }
  } catch (error) {
    return { url, error: error.message, ms: Date.now() - started }
  }
}

async function api(params) {
  const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  const res = await fetch('https://commons.wikimedia.org/w/api.php', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Api-User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(30_000),
  })
  return res.json()
}

async function info(titles, params = {}) {
  const json = await api({ action: 'query', titles: titles.join('|'), prop: 'imageinfo', iiprop: 'url|size|mime', redirects: '1', ...params })
  return (json.query?.pages || []).map((page) => ({ title: page.title, missing: !!page.missing, ...(page.imageinfo?.[0] || {}) }))
}

async function main() {
  const pending = JSON.parse(fs.readFileSync(path.join(__dirname, 'pending.json'), 'utf8'))
  const fileEntries = pending.filter((entry) => /commons\.wikimedia\.org\/wiki\/File:/i.test(entry.source)).slice(0, 12)

  // 1) dimension hypothesis: does the Commons thumb at the local long side have the local dimensions?
  for (const entry of fileEntries) {
    try {
      const title = decodeURIComponent(entry.source.split('/wiki/')[1]).replace(/_/g, ' ')
      const landscape = entry.w >= entry.h
      const params = landscape ? { iiurlwidth: String(entry.w) } : { iiurlheight: String(entry.h) }
      const [page] = await info([title], params)
      out.dims.push({
        file: entry.file,
        local: `${entry.w}x${entry.h}`,
        title: page.title,
        missing: page.missing,
        original: `${page.width}x${page.height}`,
        thumb: `${page.thumbwidth}x${page.thumbheight}`,
        exact: page.thumbwidth === entry.w && page.thumbheight === entry.h,
        near: Math.abs(page.thumbwidth - entry.w) <= 1 && Math.abs(page.thumbheight - entry.h) <= 2,
        thumburl: page.thumburl,
        thumbmime: page.thumbmime,
        mime: page.mime,
      })
    } catch (error) {
      out.errors.push(`dims ${entry.file}: ${error.message}`)
    }
  }

  // 2) thumbnail throttling
  const sample = out.dims.find((d) => d.thumburl) || {}
  const base = sample.thumburl
  if (base) {
    const [p120] = await info([sample.title], { iiurlwidth: '120' })
    const [p960] = await info([sample.title], { iiurlwidth: '960' })
    const [p500] = await info([sample.title], { iiurlwidth: '500' })
    out.tests.push({ name: 'api-120', result: { thumburl: p120.thumburl, thumbmime: p120.thumbmime, thumb: `${p120.thumbwidth}x${p120.thumbheight}` } })
    out.tests.push({ name: 'api-960', result: { thumburl: p960.thumburl, thumb: `${p960.thumbwidth}x${p960.thumbheight}` } })
    out.tests.push({ name: 'api-500', result: { thumburl: p500.thumburl, thumb: `${p500.thumbwidth}x${p500.thumbheight}` } })
    out.tests.push({ name: 'get-120-first', result: await get(p120.thumburl) })
    await sleep(1500)
    out.tests.push({ name: 'get-120-after-1.5s', result: await get(p120.thumburl) })
    await sleep(3000)
    out.tests.push({ name: 'get-120-after-3s', result: await get(p120.thumburl) })
    out.tests.push({ name: 'get-960', result: await get(p960.thumburl) })
    await sleep(1000)
    out.tests.push({ name: 'get-original', result: await get(p120.url) })
    const swapped = p120.thumburl.replace('https://thumb.wikimedia.org', 'https://upload.wikimedia.org')
    if (swapped !== p120.thumburl) {
      await sleep(1000)
      out.tests.push({ name: 'get-120-upload-host', result: await get(swapped) })
    }
    await sleep(1000)
    out.tests.push({ name: 'get-120-browser-ua', result: await get(p120.thumburl, { 'User-Agent': BROWSER_UA, Accept: 'image/avif,image/webp,image/*,*/*;q=0.8' }) })
    const burst = await Promise.all(Array.from({ length: 8 }, () => get(p120.thumburl)))
    out.tests.push({ name: 'burst-8x-120', result: burst.map((r) => `${r.status || r.error}:${r.bytes || 0}`) })
    await sleep(5000)
    out.tests.push({ name: 'get-120-after-burst-5s', result: await get(p120.thumburl) })
    await sleep(10000)
    out.tests.push({ name: 'get-120-after-15s', result: await get(p120.thumburl) })
  }
  out.finishedAt = new Date().toISOString()
  fs.writeFileSync(path.join(__dirname, 'diag.json'), JSON.stringify(out, null, 2))
}

main().catch((error) => {
  out.errors.push(`fatal: ${error.message}`)
  fs.writeFileSync(path.join(__dirname, 'diag.json'), JSON.stringify(out, null, 2))
  process.exit(1)
})
