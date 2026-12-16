#!/usr/bin/env node
// Dump the slugs, scientific names and Bangla names of the current seed so the
// checklist generator can skip species that already exist.
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname, '..', '..')
require(path.join(root, 'scripts', 'register-typescript.cjs'))
const { SPECIES } = require(path.join(root, 'data', 'seed', 'index.ts'))
const out = SPECIES.map((s) => ({
  slug: s.slug, type: s.type, group: s.group, category: s.category, nameBn: s.nameBn, nameEn: s.nameEn,
  scientificName: s.scientificName, otherNames: s.otherNames || [], synonyms: s.synonyms || [], image: s.image || '', conservation: s.conservation, dataStatus: s.dataStatus,
}))
const dir = path.join(root, 'biodiversity-work', 'out', 'seed-index')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'seed-index.json'), JSON.stringify(out))
console.log('seed records', out.length)
