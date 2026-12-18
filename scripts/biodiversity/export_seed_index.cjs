#!/usr/bin/env node
// Dump the slugs, scientific names and Bangla names of the current seed so the
// checklist generator can skip species that already exist.
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname, '..', '..')
require(path.join(root, 'scripts', 'register-typescript.cjs'))
const { SPECIES } = require(path.join(root, 'data', 'seed', 'index.ts'))
const { CHECKLIST_MERGES } = require(path.join(root, 'data', 'seed', 'checklist-merges.ts'))
const merges = new Map(CHECKLIST_MERGES.map((m) => [m.slug, m]))
// The generated checklist records (cv-/ci-) are not part of the seed: they are rebuilt from the
// sources. The names a previous build merged into a seed record are taken off again, so that the
// next build writes the same merges instead of losing them.
const out = SPECIES.filter((s) => !s.slug.startsWith('cv-') && !s.slug.startsWith('ci-')).map((s) => {
  const m = merges.get(s.slug)
  const otherNames = m ? (s.otherNames || []).filter((n) => !(m.otherNames || []).includes(n)) : s.otherNames || []
  const image = m && m.image && s.image === m.image ? '' : s.image || ''
  return {
    slug: s.slug, type: s.type, group: s.group, category: s.category, nameBn: s.nameBn, nameEn: s.nameEn,
    scientificName: s.scientificName, otherNames, synonyms: s.synonyms || [], image, conservation: s.conservation, dataStatus: s.dataStatus,
  }
})
const dir = path.join(root, 'biodiversity-work', 'out', 'seed-index')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'seed-index.json'), JSON.stringify(out))
console.log('seed records', out.length)
