#!/usr/bin/env node
/**
 * §12 — `scripts/verify-media-credits.cjs`-এর জন্য কাজের তালিকা (pending.json) তৈরি করে।
 *
 * তালিকায় থাকে: public/seed-এর প্রতিটি “যাচাই বাকি” ছবির পথ, উৎস-পাতার লিংক, স্থানীয় মাপ,
 * ৩২×৩২ গ্রেস্কেল থাম্বনেইল (base64) এবং বিকল্প ছবি খোঁজার কুয়েরি (প্রজাতির বৈজ্ঞানিক নাম)।
 *
 * চালানো:  node scripts/credits-pending.cjs [credits-work/pending.json]
 * প্রয়োজন: ImageMagick (`identify`, `convert`)
 */
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

require('./register-typescript.cjs')
const { allMediaLicenses, MEDIA_LICENSES } = require('../data/seed/media-licenses.ts')
const { SPECIES } = require('../data/seed/index.ts')
const { localThumb } = require('./verify-media-credits.cjs')

const ROOT = path.join(__dirname, '..')
const outFile = path.resolve(process.argv[2] || path.join(ROOT, 'credits-work', 'pending.json'))

/** প্রজাতি নয় এমন রেকর্ডের (স্থান, সাহিত্য, গ্রামবাংলা) বিকল্প-ছবি কুয়েরি */
const CUSTOM_QUERY = {
  '/seed/village/children.jpg': 'children Bangladesh village',
  '/seed/village/haat.jpg': 'village market Bangladesh',
  '/seed/village/homestead.jpg': 'rural house Bangladesh',
  '/seed/village/nouka.jpg': 'country boat Bangladesh',
  '/seed/village/paddy-2.jpg': 'paddy field Bangladesh',
  '/seed/village/woman.jpg': 'rural woman Bangladesh',
  '/seed/village/sundarbans.jpg': 'Sundarbans',
  'jasimuddin-gram-nodi': 'village river Bangladesh',
  'jibanananda-bon-nodi': 'forest river Bangladesh',
  'nazrul-jhor-bajpakhi': 'storm clouds',
  'robindranath-pakhi': 'bird in flight',
  'sukanta-dhankhet': 'paddy field Bangladesh',
  'kobir-chokhe-bagh': 'Bengal tiger',
  'tanguar-haor': 'Tanguar Haor',
  'hakaluki-haor': 'Hakaluki Haor',
  'nijhum-dwip': 'Nijhum Island',
  'sent-martin': "Saint Martin's Island",
  'padma-nodi': 'Padma River',
  jamuna: 'Jamuna River',
  meghna: 'Meghna River',
  lawachhara: 'Lawachara National Park',
  'modhupur-shalbon': 'Madhupur National Park',
  'rangamati-kaptai': 'Kaptai Lake',
  ratargul: 'Ratargul Swamp Forest',
  sitakunda: 'Sitakunda',
  sundarban: 'Sundarbans',
  'glossy-ibis': 'Plegadis falcinellus',
}

function binomial(scientificName) {
  const tokens = String(scientificName || '')
    .normalize('NFKC')
    .split(/\s+/)
    .filter(Boolean)
  if (!tokens.length) return ''
  const genus = tokens[0].replace(/[^A-Za-z-]/g, '')
  const second = tokens[1] || ''
  if (!genus || /^(sp|spp|cf|aff)\.?$/i.test(second) || !/^[a-z]/.test(second)) return genus
  return `${genus} ${second.replace(/[^a-z-]/g, '')}`
}

async function main() {
  const pending = allMediaLicenses().filter((entry) => !entry.verified)
  const bySlug = new Map(SPECIES.map((species) => [species.slug, species]))
  const explicitKeys = new Set(MEDIA_LICENSES.map((entry) => `${entry.file}::${entry.slug}`))
  const files = pending.map((entry) => path.join(ROOT, 'public', entry.file))
  const dims = execFileSync('identify', ['-format', '%w %h\n', ...files], { maxBuffer: 1 << 26 })
    .toString()
    .trim()
    .split('\n')
    .map((line) => line.split(' ').map(Number))

  const out = []
  for (let i = 0; i < pending.length; i++) {
    const entry = pending[i]
    const species = bySlug.get(entry.slug)
    const [w, h] = dims[i]
    const bytes = fs.readFileSync(files[i])
    const query = CUSTOM_QUERY[entry.file] || CUSTOM_QUERY[entry.slug] || binomial(species?.scientificName)
    out.push({
      file: entry.file,
      slug: entry.slug,
      subject: entry.subject,
      source: entry.source || '',
      explicit: explicitKeys.has(`${entry.file}::${entry.slug}`),
      w,
      h,
      bytes: bytes.length,
      sha1: createHash('sha1').update(bytes).digest('hex'),
      thumb: (await localThumb(files[i])).toString('base64'),
      sci: species?.scientificName || '',
      nameEn: species?.nameEn || '',
      group: species?.group || '',
      query,
    })
  }

  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, JSON.stringify(out))
  const withoutQuery = out.filter((entry) => !entry.query)
  console.log(
    JSON.stringify({
      outFile: path.relative(ROOT, outFile),
      entries: out.length,
      explicit: out.filter((entry) => entry.explicit).length,
      withoutQuery: withoutQuery.map((entry) => entry.file),
      bytes: fs.statSync(outFile).size,
    }),
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
