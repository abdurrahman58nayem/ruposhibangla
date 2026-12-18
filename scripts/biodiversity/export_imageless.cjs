#!/usr/bin/env node
// Species of the built checklist seed that still have no image, as input for the image
// fetchers (fetch_inat_images.py, fetch_commons_search.py). No network needed.
//
//   node scripts/biodiversity/export_imageless.cjs
//     -> biodiversity-work/in/imageless-plants-a.json
//     -> biodiversity-work/in/imageless-plants-b.json
//     -> biodiversity-work/in/imageless-insects-a.json
//     -> biodiversity-work/in/imageless-insects-b.json
//
// Each entry is {"key": <scientific name>, "name": <scientific name>, "synonyms": [<binomials>],
// "slug", "group", "family", "order", "nameBn", "nameEn", "habit"}; `key` is what the fetchers'
// output is keyed by, the other fields feed the illustration prompts.
// With --all it also writes illustration-input.json (the same entries plus the species that
// already have an illustration).
const path = require('node:path')
const fs = require('node:fs')

const root = path.join(__dirname, '..', '..')
require(path.join(root, 'scripts', 'register-typescript.cjs'))
const { SPECIES } = require(path.join(root, 'data', 'seed', 'index.ts'))

const BINOMIAL = /^([A-Z][a-z]+) ((?:×\s*)?[a-z][a-z-]*)(?=$|[\s.,(])/
function binomials (list) {
  const out = []
  for (const s of list || []) {
    const m = BINOMIAL.exec(String(s).trim())
    if (!m) continue
    const name = `${m[1]} ${m[2].replace('× ', '×')}`
    if (!out.includes(name)) out.push(name)
  }
  return out.slice(0, 8)
}

const ownIllustration = (s) => typeof s.image === 'string'
  && (s.image.startsWith('/illustrations/species/') || s.image.startsWith('/illustrations/species-realistic/'))
const entry = (s) => ({
    key: s.scientificName,
    name: s.scientificName,
    synonyms: binomials(s.synonyms),
    slug: s.slug,
    group: s.slug.startsWith('cv-') ? 'plants' : 'insects',
    family: (s.taxonomy && s.taxonomy.family) || '',
    order: (s.taxonomy && s.taxonomy.order) || '',
    nameBn: s.nameBn,
    nameEn: s.nameEn && s.nameEn !== s.scientificName ? s.nameEn : '',
    // growth form of a plant, as the summary states it ("বাংলাদেশের বৃক্ষ উদ্ভিদ")
    habit: (s.slug.startsWith('cv-') && /বাংলাদেশের (.+?) উদ্ভিদ/.exec(s.summary || '') || [])[1] || '',
})
// the fetchers look for photographs: species that already show an illustration are left out
const rows = SPECIES
  .filter((s) => (s.slug.startsWith('cv-') || s.slug.startsWith('ci-')) && !s.image)
  .map(entry)

const plants = rows.filter((r) => r.group === 'plants')
const insects = rows.filter((r) => r.group === 'insects')
// every list is kept short enough for one fetch job (two for each group)
const half = Math.ceil(plants.length / 2)
const ihalf = Math.ceil(insects.length / 2)
const lists = {
  'imageless-plants-a': plants.slice(0, half),
  'imageless-plants-b': plants.slice(half),
  'imageless-insects-a': insects.slice(0, ihalf),
  'imageless-insects-b': insects.slice(ihalf),
}
const dir = path.join(root, 'biodiversity-work', 'in')
fs.mkdirSync(dir, { recursive: true })
for (const [name, list] of Object.entries(lists)) {
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(list))
  console.log(name, list.length, 'species;', list.reduce((n, r) => n + r.synonyms.length, 0), 'synonyms')
}
// --all also writes the input of illustration_prompts.py: every species without a photograph,
// including those that already show an illustration (their prompts stay on record)
if (process.argv.includes('--all')) {
  const withoutPhoto = SPECIES.filter((s) => (s.slug.startsWith('cv-') || s.slug.startsWith('ci-')) && (!s.image || ownIllustration(s)))
  fs.writeFileSync(path.join(dir, 'illustration-input.json'), JSON.stringify(withoutPhoto.map(entry)))
  console.log('illustration-input', withoutPhoto.length, 'species;', withoutPhoto.filter(ownIllustration).length, 'already with an illustration')
}
