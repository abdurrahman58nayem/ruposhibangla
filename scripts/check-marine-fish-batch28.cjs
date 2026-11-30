#!/usr/bin/env node
// Batch 28: Lethrinidae (7) + Nemipteridae (7) — বাংলাদেশ-উপস্থিতি, WoRMS taxonomy,
// GBIF ট্যাক্সন-কী, IUCN শ্রেণি, Commons credit/license/image dimensions এবং MD5 upload path যাচাই।
//
// ব্যাচ ২৭-এর মতোই এই ব্যাচে Table-I row-নম্বর দাবি করা হয় না (কারণসহ ডেটা ফাইলে ব্যাখ্যা আছে)।
// তাই row assertion নেই; বদলে portal-সহ source, taxon dedupe, license ও MD5 path যাচাই হয়।
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
require('./register-typescript.cjs')
const { SPECIES } = require('../data/seed/index.ts')
const { MORE_FISH28, MORE_FISH28_MEDIA } = require('../data/seed/more-fish28.ts')
const { allMediaLicenses, licenseFor } = require('../data/seed/media-licenses.ts')
const { MARINE_FISH_BD } = require('../data/seed/sources.ts')

const priorSeeds = []
for (let n = 1; n <= 27; n++) {
  const file = n === 1 ? 'more-fish' : `more-fish${n}`
  const batch = require(`../data/seed/${file}.ts`)
  priorSeeds.push(...batch[n === 1 ? 'MORE_FISH' : `MORE_FISH${n}`])
}

const EXPECT = {
  'ornate-emperor': ['Spariformes', 'Lethrinidae', 278636, 2374922, 'LC', 'lethrinus-ornatus'],
  'longface-emperor': ['Spariformes', 'Lethrinidae', 212069, 2374850, 'LC', 'lethrinus-olivaceus'],
  'smalltooth-emperor': ['Spariformes', 'Lethrinidae', 212071, 2374870, 'LC', 'lethrinus-microdon'],
  'spangled-emperor': ['Spariformes', 'Lethrinidae', 212081, 2374885, 'LC', 'lethrinus-nebulosus'],
  'pink-ear-emperor': ['Spariformes', 'Lethrinidae', 212061, 2374823, 'LC', 'lethrinus-lentjan'],
  'orange-spotted-emperor': ['Spariformes', 'Lethrinidae', 212066, 2374914, 'LC', 'lethrinus-erythracanthus'],
  'yellowtail-emperor': ['Spariformes', 'Lethrinidae', 212082, 2374867, 'LC', 'lethrinus-crocineus'],
  'randalls-threadfin-bream': ['Spariformes', 'Nemipteridae', 218518, 2379964, 'LC', 'nemipterus-randalli'],
  'notched-threadfin-bream': ['Spariformes', 'Nemipteridae', 218520, 2379994, 'LC', 'nemipterus-peronii'],
  'japanese-threadfin-bream': ['Spariformes', 'Nemipteridae', 218515, 2380041, 'LC', 'nemipterus-japonicus'],
  'fork-tailed-threadfin-bream': ['Spariformes', 'Nemipteridae', 278122, 2380012, 'LC', 'nemipterus-furcosus'],
  'delagoa-threadfin-bream': ['Spariformes', 'Nemipteridae', 218517, 2380036, 'LC', 'nemipterus-bipunctatus'],
  'thumbprint-monocle-bream': ['Spariformes', 'Nemipteridae', 712733, 5962162, 'LC', 'scolopsis-bimaculata'],
  'whitecheek-monocle-bream': ['Spariformes', 'Nemipteridae', 209217, 2380093, 'LC', 'scolopsis-vosmeri'],
}
const EXPECTED_LICENSES = {
  'CC BY-SA 4.0': 6, 'CC BY-SA 3.0': 2, 'CC BY 4.0': 2, 'CC BY 3.0': 1, 'CC BY 2.0': 1, 'Public domain': 1, 'Copyrighted free use': 1,
}
const EXCLUDED = ['Nemipterus gracilis', 'Nemipterus isacanthus', 'Nemipterus nematophorus']
const normalize = (value) => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('en')

assert.equal(MORE_FISH28.length, 14)
assert.equal(MORE_FISH28_MEDIA.length, 14)
assert.equal(Object.keys(EXPECT).length, 14)
assert.equal(new Set(MORE_FISH28.map((s) => normalize(s.scientificName))).size, 14)
assert.equal(new Set(MORE_FISH28.map((s) => normalize(s.nameBn))).size, 14)
assert.equal(new Set(MORE_FISH28.map((s) => s.slug)).size, 14)
assert.equal(new Set(MORE_FISH28.map((s) => s.image)).size, 14)

for (const species of MORE_FISH28) {
  const [order, family, aphiaId, gbifKey, iucn, portalSlug] = EXPECT[species.slug] || []
  assert.ok(order && family && aphiaId && gbifKey, `${species.slug}: unexpected slug`)
  assert.equal(Object.keys(species).length, 31, `${species.slug}: field count`)
  assert.equal(species.type, 'prani')
  assert.equal(species.group, 'machh')
  assert.equal(species.category, 'মাছ')
  assert.equal(species.origin, 'native')
  assert.equal(species.dataStatus, 'partial')
  assert.equal(species.taxonomy?.class, 'Actinopterygii')
  assert.deepEqual([species.taxonomy?.order, species.taxonomy?.family], [order, family], `${species.slug}: taxonomy`)
  assert.equal(species.taxonomy?.species, species.scientificName)
  assert.equal(species.taxonomy?.genus, species.scientificName.split(' ')[0])
  assert.equal(species.conservation, iucn, `${species.slug}: IUCN code`)
  assert.match(species.conservationBn, /জাতীয় অবস্থার দাবি নয়/)
  assert.ok(species.otherNames?.length, `${species.slug}: Bangla local names`)
  assert.ok(species.nameBn && /[\u0980-\u09FF]/.test(species.nameBn), `${species.slug}: Bangla name`)
  assert.ok(species.summary.includes(species.scientificName))
  // উৎস: checklist + portal + commons + WoRMS + GBIF + IUCN
  assert.ok(species.sources?.some((s) => s.url === MARINE_FISH_BD.url), `${species.slug}: checklist source`)
  const worms = species.sources?.find((s) => s.title === `WoRMS accepted taxon: ${species.scientificName}`)
  assert.ok(worms, `${species.slug}: WoRMS source`)
  assert.equal(worms.url, `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${aphiaId}`)
  assert.ok(species.sources?.some((s) => s.url === `https://www.gbif.org/species/${gbifKey}`), `${species.slug}: GBIF taxon source`)
  assert.ok(species.sources?.some((s) => /^https:\/\/www\.iucnredlist\.org\/species\/\d+\/\d+$/.test(s.url)), `${species.slug}: IUCN species URL (with assessment id)`)
  assert.ok(species.sources?.some((s) => s.url === `https://marinebiodiversity.org.bd/species/${portalSlug}/`), `${species.slug}: portal source`)
  // কোনো জাতীয় IUCN দাবি নয়
  assert.ok(!species.sources?.some((s) => /IUCN Bangladesh|national status/i.test(s.title)))

  // ক্যাটালগে ঠিক একবার থাকতে হবে
  const matches = SPECIES.filter((r) => normalize(r.scientificName) === normalize(species.scientificName))
  assert.equal(matches.length, 1, `${species.slug}: catalog dedupe`)
  assert.equal(matches[0].slug, species.slug)
  // আগের ২৭ ব্যাচে নতুন ট্যাক্সন
  assert.ok(!priorSeeds.some((old) => normalize(old.scientificName) === normalize(species.scientificName)), `${species.slug}: duplicate of prior batch`)

  // মিডিয়া-ব্যবস্থাপনা
  const media = licenseFor(species.image)
  assert.ok(media, `${species.slug}: license register entry`)
  assert.equal(media.slug, species.slug)
  assert.equal(media.file, species.image)
  assert.equal(media.verified, true)
  assert.ok(media.credit)
  assert.ok(media.license)
  assert.match(media.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
  assert.match(media.note, /Commons file page reviewed;/)
  // Commons MD5 upload path
  const filename = decodeURIComponent(media.source.split('File:')[1])
  const digest = createHash('md5').update(filename.replace(/ /g, '_')).digest('hex')
  const path = new URL(media.file).pathname.split('/').filter(Boolean)
  assert.equal(path[2], digest[0], `${species.slug}: MD5 dir 1`)
  assert.equal(path[3], digest.slice(0, 2), `${species.slug}: MD5 dir 2`)
  // ছবির মাপ রেকর্ড করা আছে এবং প্রস্থ ≥ ৮০০ px নয় — ছোট ছবির ক্ষেত্রে note-এ কারণ
  assert.match(media.note, /\d[\d,]*×\d[\d,]*/)
}

// বাদ পড়া প্রজাতি ক্যাটালগে নেই (নিশ্চিত করা)
for (const name of EXCLUDED) {
  assert.ok(!SPECIES.some((s) => normalize(s.scientificName) === normalize(name)), `${name}: should stay out of catalog`)
}

const imageSet = new Set(MORE_FISH28.map((s) => s.image))
const credits = allMediaLicenses().filter((e) => imageSet.has(e.file) && e.kind === 'image')
assert.equal(credits.length, 14)
assert.equal(new Set(credits.map((e) => e.file)).size, 14)
const licenseCounts = credits.reduce((c, e) => ({ ...c, [e.license]: (c[e.license] || 0) + 1 }), {})
for (const [license, count] of Object.entries(EXPECTED_LICENSES)) {
  assert.equal(licenseCounts[license] || 0, count, `${license}: count`)
}

console.log(JSON.stringify({
  batch: 28,
  newRecords: MORE_FISH28.length,
  families: { Lethrinidae: 7, Nemipteridae: 7 },
  taxonomyVerified: 14,
  gbifTaxonKeys: 14,
  verifiedImageCredits: 14,
  commonsMd5Paths: 14,
  imageDimensionsRecorded: 14,
  globalConservationAllLC: MORE_FISH28.every((s) => s.conservation === 'LC'),
  verifiedLicenses: licenseCounts,
  portalBackedPresence: MORE_FISH28.filter((s) => s.sources.some((x) => x.url.includes('marinebiodiversity.org.bd'))).length,
  excludedForMissingImage: EXCLUDED,
  tableIRowClaim: 'none — Supplementary Table-I PDF was not readable as text in this environment; the Bangladesh portal serial is NOT the Table-I row (verified against Chrysiptera unimaculata: portal #367 vs Table-I 549).',
}, null, 2))
