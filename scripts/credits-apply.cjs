#!/usr/bin/env node
/**
 * §12 — `scripts/verify-media-credits.cjs`-এর ফলাফল সিড ফাইলে বসায়।
 *
 *   verified → স্থানীয় ছবি অক্ষত রেখে SEED_IMAGES/MEDIA_LICENSES সারিতে লেখক, উৎস-পাতা,
 *              লাইসেন্স ও licenseUrl বসায় এবং verified: true করে।
 *   replace  → public/seed-এর ছবিটি ডাউনলোড করা যাচাইকৃত কমন্স ছবি দিয়ে বদলে (JPEG, ≤১৪০০px)
 *              একইভাবে ক্রেডিট বসায়।
 *   pending  → কিছু বদলায় না।
 *
 * চালানো:  node scripts/credits-apply.cjs [--result credits-work/out/result.json] [--repl credits-work/out]
 *                                         [--data data/seed] [--public public] [--report credits-work/apply-report.json] [--dry-run]
 * পূর্বশর্ত: `node scripts/credits-pending.cjs` দিয়ে `credits-work/pending.json` (যাচাই বাকি থাকা ছবির তালিকা) তৈরি করতে হবে
 * প্রয়োজন: ImageMagick (`convert`)
 */
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const resultFile = path.resolve(opt('--result', path.join(ROOT, 'credits-work/out/result.json')))
const replDir = path.resolve(opt('--repl', path.join(ROOT, 'credits-work/out')))
const dataDir = path.resolve(opt('--data', path.join(ROOT, 'data/seed')))
const publicDir = path.resolve(opt('--public', path.join(ROOT, 'public')))
const reportFile = path.resolve(opt('--report', path.join(ROOT, 'credits-work/apply-report.json')))
const dryRun = args.includes('--dry-run')

const imagesFile = path.join(dataDir, 'media-images.ts')
const licensesFile = path.join(dataDir, 'media-licenses.ts')
const ts = (value) => `'${String(value ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')}'`
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex')

/** লাইসেন্স-লিংকের রূপ একরকম করা (রেজিস্টারের বাকি সারির মতো) */
function licenseUrlFor(license, url) {
  const name = String(license || '')
  let value = String(url || '').trim()
  if (/^https?:\/\/(www\.)?(creativecommons\.org|gnu\.org)\//i.test(value)) {
    value = value
      .replace(/^http:\/\//i, 'https://')
      .replace(/^https:\/\/www\./i, 'https://')
      .replace(/\/deed\.[a-z-]+$/i, '')
    if (value === 'https://creativecommons.org/publicdomain/zero/1.0') value += '/'
  }
  if (value) return value
  if (/^public domain/i.test(name)) return 'https://en.wikipedia.org/wiki/Public_domain'
  if (/^copyrighted free use/i.test(name)) return 'https://commons.wikimedia.org/wiki/Template:Copyrighted_free_use'
  return ''
}

/** ফাইল-পথ ও “এখনো যাচাই বাকি” শর্ত দিয়ে একটি সারির ব্লক খুঁজে বের করে */
function findBlock(text, file, requireVerifiedFalse) {
  const needle = `    file: ${ts(file)},\n`
  let from = 0
  while (from < text.length) {
    const start = text.indexOf(needle, from)
    if (start < 0) return null
    const end = text.indexOf('\n  },', start)
    if (end < 0) return null
    const block = text.slice(start, end)
    if (!requireVerifiedFalse || /^\s+verified: false,$/m.test(block)) return { start, end, block }
    from = end
  }
  return null
}

function setField(block, field, lines) {
  const re = new RegExp(`^    ${field}: .*$`, 'm')
  if (!re.test(block)) return null
  return block.replace(re, lines.join('\n'))
}

function patchBlock(text, file, changes) {
  const found = findBlock(text, file, true)
  if (!found) return { text, ok: false, reason: 'row not found' }
  let block = found.block
  for (const [field, lines] of Object.entries(changes)) {
    const next = setField(block, field, lines)
    if (next === null) return { text, ok: false, reason: `field ${field} not found` }
    block = next
  }
  return { text: text.slice(0, found.start) + block + text.slice(found.end), ok: true }
}

const NOTE_VERIFIED = 'উইকিমিডিয়া কমন্স API (extmetadata) দিয়ে লেখক ও লাইসেন্স যাচাইকৃত; স্থানীয় ছবিটি মূল ফাইলের পিক্সেল-ম্যাচ।'
const NOTE_CROP = 'উইকিমিডিয়া কমন্স API (extmetadata) দিয়ে লেখক ও লাইসেন্স যাচাইকৃত; স্থানীয় ছবিটি মূল ফাইলের ক্রপ-ম্যাচ।'
const NOTE_REPLACED = 'মূল ছবির উৎস শনাক্ত করা যায়নি বা মুক্ত লাইসেন্স নিশ্চিত হয়নি — ২০২৬-১২-১৬-এ যাচাইকৃত কমন্স ছবি দিয়ে প্রতিস্থাপিত।'
// যাচাইকৃত ছবির উৎস-ফাইলের শিরোনামে ভিন্ন প্রজাতি/উপ-প্রজাতির নাম থাকলে ক্রেডিট ঠিক থাকে, কিন্তু প্রজাতি যাচাই করা দরকার
const IDENTITY_NOTE = {
  species: (name) => `ফাইলের শিরোনামে ভিন্ন প্রজাতির নাম: ${name} — ছবির প্রজাতি যাচাই করা দরকার`,
  infraspecific: (name) => `ফাইলের শিরোনামে উপ-প্রজাতি/প্রকরণ: ${name} — ছবির প্রজাতি যাচাই করা দরকার`,
}

function main() {
  const result = JSON.parse(fs.readFileSync(resultFile, 'utf8'))
  const pending = JSON.parse(fs.readFileSync(path.join(ROOT, 'credits-work/pending.json'), 'utf8'))
  const pendingByFile = new Map(pending.map((entry) => [entry.file, entry]))
  let imagesText = fs.readFileSync(imagesFile, 'utf8')
  let licensesText = fs.readFileSync(licensesFile, 'utf8')

  const report = { verified: [], replaced: [], pending: [], identity: [], errors: [] }
  for (const entry of result.entries) {
    const meta = pendingByFile.get(entry.file)
    if (!meta) {
      report.errors.push({ file: entry.file, reason: 'not in pending.json' })
      continue
    }
    if (entry.status === 'pending') {
      report.pending.push({ file: entry.file, notes: entry.notes })
      continue
    }
    const info = entry.status === 'verified' ? entry.match : entry.repl
    if (!info?.source || !info?.license || !info?.artist) {
      report.errors.push({ file: entry.file, reason: 'incomplete credit data' })
      continue
    }
    const licenseUrl = licenseUrlFor(info.license, info.licenseUrl)
    const licenseLines = [`    license: ${ts(info.license)},`]
    if (licenseUrl) licenseLines.push(`    licenseUrl: ${ts(licenseUrl)},`)
    const note = entry.status === 'replace' ? NOTE_REPLACED : info.full === false ? NOTE_CROP : NOTE_VERIFIED
    const extra = entry.notes.filter((n) => /same picture|near-duplicate/.test(n))
    const identity = entry.status === 'verified' ? (entry.identity || []).map((item) => IDENTITY_NOTE[item.kind](item.name)) : []
    const noteText = `${note}${extra.length ? ` (${extra.join(' | ')})` : ''}${identity.length ? ` — ${identity.join('; ')}` : ''}`

    if (entry.status === 'replace') {
      const source = path.join(replDir, entry.repl.file)
      const target = path.join(publicDir, entry.file)
      if (!fs.existsSync(source)) {
        report.errors.push({ file: entry.file, reason: `replacement image missing: ${source}` })
        continue
      }
      if (!dryRun) execFileSync('convert', [source, '-strip', '-resize', '1400x1400>', '-quality', '85', target])
      report.replaced.push({
        file: entry.file,
        slug: entry.slug,
        subject: entry.subject,
        oldSource: entry.source || '(none)',
        oldSha1: meta.sha1,
        newTitle: info.title,
        newSource: info.source,
        artist: info.artist,
        license: info.license,
        licenseUrl,
        notes: entry.notes,
        alternates: entry.repl.alternates || [],
      })
    } else {
      report.verified.push({ file: entry.file, slug: entry.slug, title: info.title, source: info.source, artist: info.artist, license: info.license, ncc: info.ncc, full: info.full })
    }
    if (identity.length) report.identity.push({ file: entry.file, slug: entry.slug, subject: entry.subject, title: info.title, identity: entry.identity })

    const imageChanges = {
      source: [`    source: ${ts(info.source)},`],
      license: [...licenseLines, `    credit: ${ts(info.artist)},`],
      verified: ['    verified: true,'],
      note: [`    note: ${ts(noteText)},`],
    }
    if (entry.status === 'replace') {
      imageChanges.site = ["    site: 'উইকিমিডিয়া কমন্স',"]
      // প্রতিস্থাপন-ছবির শিরোনামে প্রজাতির নাম থাকলে 'medium', না থাকলে 'low' (গ্যালারিতে অতিরিক্ত ছবি হিসেবে বসবে না)
      const query = (meta.query || '').toLowerCase()
      const title = String(info.title || '').toLowerCase()
      imageChanges.confidence = [`    confidence: ${query && title.includes(query) ? "'medium'" : "'low'"},`]
    } else if (identity.length) {
      imageChanges.confidence = ["    confidence: 'low',"]
    }
    if (findBlock(imagesText, entry.file, true)) {
      const patchedImages = patchBlock(imagesText, entry.file, imageChanges)
      if (!patchedImages.ok) report.errors.push({ file: entry.file, where: 'media-images.ts', reason: patchedImages.reason })
      else imagesText = patchedImages.text
    } else if (!meta.explicit) {
      report.errors.push({ file: entry.file, where: 'media-images.ts', reason: 'row not found' })
    }

    if (meta.explicit) {
      const licenseChanges = {
        credit: [`    credit: ${ts(info.artist)},`],
        source: [`    source: ${ts(info.source)},`],
        license: licenseLines,
        verified: ['    verified: true,'],
        note: [`    note: ${ts(noteText)},`],
      }
      const patchedLicenses = patchBlock(licensesText, entry.file, licenseChanges)
      if (!patchedLicenses.ok) report.errors.push({ file: entry.file, where: 'media-licenses.ts', reason: patchedLicenses.reason })
      else licensesText = patchedLicenses.text
    }
  }

  if (!dryRun) {
    fs.writeFileSync(imagesFile, imagesText)
    fs.writeFileSync(licensesFile, licensesText)
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2))
  }
  const licenseCounts = {}
  for (const item of [...report.verified, ...report.replaced]) licenseCounts[item.license] = (licenseCounts[item.license] || 0) + 1
  console.log(
    JSON.stringify(
      {
        dryRun,
        verified: report.verified.length,
        replaced: report.replaced.length,
        pending: report.pending.length,
        identity: report.identity.length,
        errors: report.errors.length,
        licenseCounts,
        firstErrors: report.errors.slice(0, 5),
        firstPending: report.pending.slice(0, 5),
      },
      null,
      2,
    ),
  )
}

main()
