#!/usr/bin/env node
// Batch 29: Siganidae 5 + Nemipteridae 1 + Acanthuridae 2 + Gerreidae 1 + Mullidae 1 +
// Sillaginidae 1 + Ephippidae 1 + Psettodidae 1 + Paralichthyidae 1 + Soleidae 1 +
// Chirocentridae 1 = 15 — বাংলাদেশ-উপস্থিতি, WoRMS taxonomy, GBIF key, IUCN শ্রেণি,
// Commons credit/license/dimension এবং MD5 upload path যাচাই।
//
// ব্যাচ ২৭–২৮-এর মতোই Table-I row-নম্বর দাবি করা হয় না (কারণসহ ডেটা ফাইলে ব্যাখ্যা আছে)।
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
require('./register-typescript.cjs')
const { SPECIES } = require('../data/seed/index.ts')
const { MORE_FISH29, MORE_FISH29_MEDIA } = require('../data/seed/more-fish29.ts')
const { allMediaLicenses, licenseFor } = require('../data/seed/media-licenses.ts')
const { MARINE_FISH_BD } = require('../data/seed/sources.ts')

const priorSeeds = []
for (let n = 1; n <= 28; n++) {
  const file = n === 1 ? 'more-fish' : `more-fish${n}`
  const batch = require(`../data/seed/${file}.ts`)
  priorSeeds.push(...batch[n === 1 ? 'MORE_FISH' : `MORE_FISH${n}`])
}

// slug: [order, family, AphiaID, GBIF key, IUCN, portal slug]
const EXPECT = {
  'white-spotted-spinefoot': ['Eupercaria incertae sedis1', 'Siganidae', 219687, 2390233, 'LC', 'siganus-canaliculatus'],
  'streaked-spinefoot': ['Eupercaria incertae sedis1', 'Siganidae', 273914, 2390192, 'LC', 'siganus-javus'],
  'mottled-spinefoot': ['Eupercaria incertae sedis1', 'Siganidae', 273912, 2390191, 'LC', 'siganus-fuscescens'],
  'brown-spotted-spinefoot': ['Eupercaria incertae sedis1', 'Siganidae', 219692, 2390297, 'LC', 'siganus-stellatus'],
  'vermiculated-spinefoot': ['Eupercaria incertae sedis1', 'Siganidae', 273927, 2390251, 'LC', 'siganus-vermiculatus'],
  'smooth-dwarf-monocle-bream': ['Spariformes', 'Nemipteridae', 214689, 2380155, 'LC', 'parascolopsis-aspinosa'],
  'indian-halibut': ['Pleuronectiformes', 'Psettodidae', 219788, 2409818, 'DD', 'psettodes-erumei'],
  'dorab-wolf-herring': ['Clupeiformes', 'Chirocentridae', 212257, 2413687, 'LC', 'chirocentrus-dorab'],
  'common-silver-biddy': ['Gerreiformes', 'Gerreidae', 218535, 2369396, 'LC', 'gerres-oyena'],
  'elongate-surgeonfish': ['Acanthuriformes', 'Acanthuridae', 219651, 5209204, 'LC', 'acanthurus-mata'],
  'lined-surgeonfish': ['Acanthuriformes', 'Acanthuridae', 159582, 5209244, 'LC', 'acanthurus-lineatus'],
  'indian-goatfish': ['Mulliformes', 'Mullidae', 218658, 2396727, 'LC', 'parupeneus-indicus'],
  'northern-whiting': ['Moroniformes', 'Sillaginidae', 127046, 2391929, 'LC', 'sillago-sihama'],
  orbfish: ['Ephippiformes', 'Ephippidae', 280693, 5211220, 'NE', 'ephippus-orbis'],
  'largetooth-flounder': ['Pleuronectiformes', 'Paralichthyidae', 220051, 2408813, 'LC', 'pseudorhombus-arsius'],
  'oriental-sole': ['Pleuronectiformes', 'Soleidae', 279967, 5962313, 'LC', 'brachirus-orientalis'],
}
const EXPECTED_LICENSES = {
  'CC BY-SA 4.0': 7, 'CC BY-SA 3.0': 2, 'CC BY 4.0': 1, 'CC BY 3.0': 3, 'CC BY 2.0': 3,
}
const VENOMOUS = ['Siganus canaliculatus', 'Siganus javus', 'Siganus fuscescens', 'Siganus stellatus', 'Siganus vermiculatus']
const normalize = (value) => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('en')

assert.equal(MORE_FISH29.length, 16)
assert.equal(MORE_FISH29_MEDIA.length, 16)
assert.equal(Object.keys(EXPECT).length, 16)
assert.equal(new Set(MORE_FISH29.map((s) => normalize(s.scientificName))).size, 16)
assert.equal(new Set(MORE_FISH29.map((s) => normalize(s.nameBn))).size, 16)
assert.equal(new Set(MORE_FISH29.map((s) => s.slug)).size, 16)
assert.equal(new Set(MORE_FISH29.map((s) => s.image)).size, 16)

for (const species of MORE_FISH29) {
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
  assert.match(species.conservationBn, /জাতীয় অবস্থার দাবি নয়|অনুমান করা হয়নি/)
  assert.ok(species.otherNames?.length, `${species.slug}: Bangla local names`)
  assert.ok(/[\u0980-\u09FF]/.test(species.nameBn), `${species.slug}: Bangla name`)
  assert.ok(species.summary.includes(species.scientificName))
  assert.ok(species.sources?.some((s) => s.url === MARINE_FISH_BD.url), `${species.slug}: checklist source`)
  const worms = species.sources?.find((s) => s.title === `WoRMS accepted taxon: ${species.scientificName}`)
  assert.ok(worms, `${species.slug}: WoRMS source`)
  assert.equal(worms.url, `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${aphiaId}`)
  assert.ok(species.sources?.some((s) => s.url === `https://www.gbif.org/species/${gbifKey}`), `${species.slug}: GBIF taxon source`)
  if (iucn === 'NE') {
    // মূল্যায়ন নেই ⇒ IUCN-এর কোনো প্রজাতি-পাতা নেই; GBIF-ই একমাত্র কর্তৃত্ব, তাই সেটিই যাচাই হয়
    assert.equal(species.sources?.some((s) => s.url.startsWith('https://www.iucnredlist.org/')), false, `${species.slug}: no fake IUCN page`)
  } else {
    assert.ok(species.sources?.some((s) => /^https:\/\/www\.iucnredlist\.org\/species\/\d+\/\d+$/.test(s.url)), `${species.slug}: IUCN species URL`)
  }
  assert.ok(species.sources?.some((s) => s.url === `https://marinebiodiversity.org.bd/species/${portalSlug}/`), `${species.slug}: portal source`)
  assert.ok(!species.sources?.some((s) => /IUCN Bangladesh|national status/i.test(s.title)))
  // বিষ-কাঁটা সতর্কতা শুধু Siganidae-তে
  if (VENOMOUS.includes(species.scientificName)) {
    assert.match(species.behavior, /বিষ-গ্রন্থি/, `${species.slug}: venom warning`)
  } else {
    assert.ok(!/বিষ-গ্রন্থি/.test(species.behavior), `${species.slug}: no spurious venom warning`)
  }
  // NE শ্রেণিতে অনুমান না করার ঘোষণা
  if (species.conservation === 'NE') {
    assert.match(species.conservationBn, /অনুমান করা হয়নি/)
  }

  const matches = SPECIES.filter((r) => normalize(r.scientificName) === normalize(species.scientificName))
  assert.equal(matches.length, 1, `${species.slug}: catalog dedupe`)
  assert.equal(matches[0].slug, species.slug)
  assert.ok(!priorSeeds.some((old) => normalize(old.scientificName) === normalize(species.scientificName)), `${species.slug}: duplicate of prior batch`)

  const media = licenseFor(species.image)
  assert.ok(media, `${species.slug}: license register entry`)
  assert.equal(media.slug, species.slug)
  assert.equal(media.file, species.image)
  assert.equal(media.verified, true)
  assert.ok(media.credit)
  assert.ok(media.license)
  assert.match(media.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
  assert.match(media.note, /Commons file page reviewed;/)
  const filename = decodeURIComponent(media.source.split('File:')[1])
  const digest = createHash('md5').update(filename.replace(/ /g, '_')).digest('hex')
  const path = new URL(media.file).pathname.split('/').filter(Boolean)
  assert.equal(path[2], digest[0], `${species.slug}: MD5 dir 1`)
  assert.equal(path[3], digest.slice(0, 2), `${species.slug}: MD5 dir 2`)
  assert.match(media.note, /\d[\d,]*×\d[\d,]*/)
}

const imageSet = new Set(MORE_FISH29.map((s) => s.image))
const credits = allMediaLicenses().filter((e) => imageSet.has(e.file) && e.kind === 'image')
assert.equal(credits.length, 16)
assert.equal(new Set(credits.map((e) => e.file)).size, 16)
const licenseCounts = credits.reduce((c, e) => ({ ...c, [e.license]: (c[e.license] || 0) + 1 }), {})
for (const [license, count] of Object.entries(EXPECTED_LICENSES)) {
  assert.equal(licenseCounts[license] || 0, count, `${license}: count`)
}

const families = MORE_FISH29.reduce((c, s) => ({ ...c, [s.taxonomy.family]: (c[s.taxonomy.family] || 0) + 1 }), {})
const byConservation = MORE_FISH29.reduce((c, s) => ({ ...c, [s.conservation]: (c[s.conservation] || 0) + 1 }), {})

console.log(JSON.stringify({
  batch: 29,
  newRecords: MORE_FISH29.length,
  families,
  byConservation,
  taxonomyVerified: 16,
  gbifTaxonKeys: 16,
  verifiedImageCredits: 16,
  commonsMd5Paths: 16,
  imageDimensionsRecorded: 16,
  venomWarnings: VENOMOUS.length,
  verifiedLicenses: licenseCounts,
  portalBackedPresence: MORE_FISH29.filter((s) => s.sources.some((x) => x.url.includes('marinebiodiversity.org.bd'))).length,
  tableIRowClaim: 'none — Supplementary Table-I PDF was not readable as text in this environment; the Bangladesh portal serial is NOT the Table-I row (verified against Chrysiptera unimaculata: portal #367 vs Table-I 549).',
}, null, 2))
