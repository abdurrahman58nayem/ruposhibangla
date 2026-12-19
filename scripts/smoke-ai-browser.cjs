/**
 * Optional local-only browser smoke. Requires playwright-core and a Chromium executable.
 * Start a seed-backed server with AI_PROVIDER=local and DATABASE_URL= first.
 * Review and upload writes are intercepted; real chat requests still exercise the running server.
 * CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node scripts/smoke-ai-browser.cjs
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')

const base = process.env.AI_SMOKE_BASE_URL || 'http://127.0.0.1:3000'
const origin = new URL(base)
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname), 'Run only against a local test server, never production')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/2kAAAAASUVORK5CYII=', 'base64')
const isResponse = (pathname) => (r) => new URL(r.url()).pathname === pathname && r.request().method() === 'POST'
const normalize = (s) => s.normalize('NFC')

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      return url.origin === origin.origin || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort()
    })
    await page.goto(base + '/ai', { waitUntil: 'networkidle' })
    const input = page.getByRole('textbox', { name: 'আপনার প্রশ্ন' })
    const sendButton = page.getByRole('button', { name: 'পাঠান', exact: true })
    const file = page.locator('input[type=file]')
    let lastRequest
    page.on('request', (r) => { if (new URL(r.url()).pathname === '/api/ai') lastRequest = r.postDataJSON() })
    async function send(message) {
      await input.fill(message)
      const [res] = await Promise.all([
        page.waitForResponse(isResponse('/api/ai')),
        sendButton.click(),
      ])
      assert.equal(res.status(), 200)
      const data = await res.json()
      assert.equal(data.mode, 'local', 'Use AI_PROVIDER=local for this smoke test')
      return data
    }
    async function checkWidth(width) {
      await page.setViewportSize({ width, height: 844 })
      const dimensions = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
      assert.ok(dimensions.document <= dimensions.viewport, `Horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`)
    }
    for (const width of [320, 390, 768, 1024, 1280]) await checkWidth(width)

    let data = await send('দোয়েল সম্পর্কে বলুন')
    assert.equal(data.sources[0].href, '/prani/doyel')
    const [follow] = await Promise.all([
      page.waitForResponse(isResponse('/api/ai')),
      page.getByRole('button', { name: data.followUps[0], exact: true }).click(),
    ])
    data = await follow.json()
    assert.equal(data.intent, 'field')
    assert.equal(lastRequest.history.length, 2)
    assert.ok(lastRequest.history.every((h) => !h.content.includes('যেমন জিজ্ঞেস করতে পারেন')))

    data = await send('কোয়ান্টাম টেলিপোর্টেশন জাইরোস্কোপ')
    assert.equal(data.lowConfidence, true)
    let submitted
    let failReview = true
    await page.route('**/api/ai/questions', async (route) => {
      submitted = route.request().postDataJSON()
      await route.fulfill(failReview
        ? { status: 503, json: { error: 'পর্যালোচনার পরীক্ষা: আবার চেষ্টা করুন।' } }
        : { json: { ok: true, trackCode: 'browser-smoke-only' } })
    })
    const reviewButton = () => page.getByRole('button', { name: 'বিশেষজ্ঞের কাছে পাঠান' }).last()
    async function escalate() {
      const [response] = await Promise.all([
        page.waitForResponse(isResponse('/api/ai/questions')),
        reviewButton().click(),
      ])
      return response
    }
    assert.equal((await escalate()).status(), 503)
    await page.getByText('পর্যালোচনার পরীক্ষা: আবার চেষ্টা করুন।', { exact: true }).waitFor()
    failReview = false
    assert.equal((await escalate()).status(), 200)
    await page.getByRole('link', { name: 'উত্তর ট্র্যাক করুন' }).last().waitFor()
    assert.ok(submitted.question.includes('কোয়ান্টাম'))
    assert.ok(normalize(submitted.aiAnalysis).includes(normalize('অনুমান')))
    assert.ok(submitted.missingInfo)

    let uploadFails = false
    let uploads = 0
    await page.route('**/api/upload', (route) => {
      uploads++
      return route.fulfill(uploadFails
        ? { status: 503, json: { error: 'পরীক্ষার আপলোড ব্যর্থ' } }
        : { json: { url: '/uploads/browser-smoke.png' } })
    })
    await page.route('**/uploads/browser-smoke.png', (route) => route.fulfill({ contentType: 'image/png', body: png }))
    await file.setInputFiles({ name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
    await page.getByRole('alert').filter({ hasText: 'JPEG, PNG' }).waitFor()
    await file.setInputFiles({ name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) })
    await page.getByRole('alert').filter({ hasText: 'JPEG, PNG' }).waitFor()
    assert.equal(uploads, 0)

    await file.setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: png })
    data = await send('')
    assert.equal(data.intent, 'image')
    assert.equal(data.lowConfidence, true)
    assert.equal((await escalate()).status(), 200)
    assert.equal(submitted.imageUrl, '/uploads/browser-smoke.png')

    uploadFails = true
    await file.setInputFiles({ name: 'retry.png', mimeType: 'image/png', buffer: png })
    data = await send('')
    assert.equal(data.intent, 'image')
    await page.getByRole('alert').filter({ hasText: 'ছবি আপলোড' }).waitFor()
    assert.equal((await escalate()).status(), 200)
    assert.equal(submitted.imageUrl, '')
    assert.ok(lastRequest.history.length <= 6)
    assert.ok(lastRequest.history.every((h) => h.content.length <= 600))

    await page.route('**/api/ai', (route) => route.fulfill({ status: 429, json: { error: 'একটু পরে আবার চেষ্টা করুন।' } }))
    await input.fill('পরের প্রশ্ন')
    await sendButton.click()
    await page.getByText('একটু পরে আবার চেষ্টা করুন।', { exact: true }).waitFor()
    for (const width of [320, 390, 768, 1024, 1280]) await checkWidth(width)
    assert.deepEqual(errors, [])
    await checkWidth(390)
    await page.evaluate(() => scrollTo(0, 0))
    fs.mkdirSync(path.join(process.cwd(), '.arena'), { recursive: true })
    await page.screenshot({ path: path.join(process.cwd(), '.arena/ai-chat-mobile.png'), fullPage: true })
    console.log('PASS: real local chat + bounded follow-up history; review failure/retry; image selection/upload handoff and failure notice; visible 429; 320/390/768/1024/1280px layouts; no page errors. Upload/review writes were mocked; external images were not tested.')
  } finally {
    await browser.close()
  }
}
main().catch((err) => { console.error(err); process.exitCode = 1 })
