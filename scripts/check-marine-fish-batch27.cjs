#!/usr/bin/env node
// Batch 27: Priacanthidae + Haemulidae + Lutjanidae — বাংলাদেশ-উপস্থিতি, WoRMS taxonomy,
// Commons credit/license/image dimensions এবং MD5 upload path যাচাই।
//
// এই ব্যাচে Table-I row-নম্বর দাবি করা হয়নি (কারণসহ ডেটা ফাইলে ব্যাখ্যা করা আছে)।
// তাই এখানে row assertion নেই; বদলে portal-সহ source, taxon dedupe, license ও MD5 path যাচাই হয়।
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
require('./register-typescript.cjs')
const { SPECIES } = require('../data/seed/index.ts')
const { MORE_FISH27, MORE_FISH27_MEDIA } = require('../data/seed/more-fish27.ts')
const { allMediaLicenses, licenseFor } = require('../data/seed/media-licenses.ts')
const { MARINE_FISH_BD } = require('../data/seed/sources.ts')

const priorSeeds = []
for (let n = 1; n <= 26; n++) {
  const file = n === 1 ? 'more-fish' : `more-fish${n}`
  const batch = require(`../data/seed/${file}.ts`)
  priorSeeds.push(...batch[n === 1 ? 'MORE_FISH' : `MORE_FISH${n}`])
}

const EXPECT = {
  'glasseye-snapper': ['Priacanthiformes', 'Priacanthidae', 127004, null],
  'moontail-bullseye': ['Priacanthiformes', 'Priacanthidae', 218360, 'priacanthus-hamrur'],
  'red-bigeye': ['Priacanthiformes', 'Priacanthidae', 273765, 'priacanthus-macracanthus'],
  'painted-sweetlips': ['Eupercaria incertae sedis', 'Haemulidae', 218536, 'diagramma-pictum'],
  'oriental-sweetlips': ['Eupercaria incertae sedis', 'Haemulidae', 218545, 'plectorhinchus-vittatus'],
  'silver-grunt': ['Eupercaria incertae sedis', 'Haemulidae', 218570, 'pomadasys-argenteus'],
  'javelin-grunter': ['Eupercaria incertae sedis', 'Haemulidae', 218566, 'pomadasys-kaakan'],
  'mangrove-red-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218498, 'lutjanus-argentimaculatus'],
  'twospot-red-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218479, 'lutjanus-bohar'],
  'blackspot-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218489, 'lutjanus-ehrenbergii'],
  'dory-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218490, 'lutjanus-fulviflamma'],
  'blacktail-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218475, 'lutjanus-fulvus'],
  'humpback-red-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218480, 'lutjanus-gibbus'],
  'indian-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 835109, 'lutjanus-indicus'],
  'bigeye-snapper': ['Eupercaria incertae sedis', 'Lutjanidae', 218495, 'lutjanus-lutjanus'],
}
const EXPECTED_LICENSES = {
  'CC BY-SA 4.0': 10, 'CC BY-SA 3.0': 0, 'CC BY 2.0': 1, 'CC BY 3.0': 0, 'CC BY 4.0': 1, 'CC BY-SA 2.0': 1, 'Public domain': 1, CC0: 1,
}
const normalize = (value) => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('en')

assert.equal(MORE_FISH27.length, 15)
assert.equal(MORE_FISH27_MEDIA.length, 15)
assert.equal(Object.keys(EXPECT).length, 15)
assert.equal(new Set(MORE_FISH27.map((s) => normalize(s.scientificName))).size, 15)
assert.equal(new Set(MORE_FISH27.map((s) => normalize(s.nameBn))).size, 15)
assert.equal(new Set(MORE_FISH27.map((s) => s.slug)).size, 15)

for (const species of MORE_FISH27) {
  const [order, family, aphiaId, portalSlug] = EXPECT[species.slug]
  assert.ok(order && family && aphiaId, `${species.slug}: unexpected slug`)
  assert.equal(Object.keys(species).length, 31, `${species.slug}: field count`)
  assert.equal(species.type, 'prani')
  assert.equal(species.group, 'machh')
  assert.equal(species.origin, 'native')
  assert.equal(species.dataStatus, 'partial')
  assert.equal(species.taxonomy?.class, 'Actinopterygii')
  assert.deepEqual([species.taxonomy?.order, species.taxonomy?.family], [order, family], `${species.slug}: taxonomy`)
  assert.ok(['LC', 'NT', 'VU', 'EN', 'CR', 'DD', 'NE'].includes(species.conservation), `${species.slug}: IUCN code`)
  assert.match(species.conservationBn, /জাতীয় অবস্থার দাবি নয়/)
  // উৎস: checklist + commons + worms + IUCN + (portal থাকলে portal)
  assert.ok(species.sources?.some((s) => s.url === MARINE_FISH_BD.url), `${species.slug}: checklist source`)
  const worms = species.sources?.find((s) => s.title === `WoRMS accepted taxon: ${species.scientificName}`)
  assert.ok(worms, `${species.slug}: WoRMS source`)
  assert.equal(worms.url, `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${aphiaId}`)
  assert.ok(species.sources?.some((s) => /^https:\/\/www\.iucnredlist\.org\/species\//.test(s.url)), `${species.slug}: IUCN species URL`)
  if (portalSlug) {
    assert.ok(species.sources?.some((s) => s.url === `https://marinebiodiversity.org.bd/species/${portalSlug}/`), `${species.slug}: portal source`)
  }
  // কোনো জাতীয় IUCN দাবি নয়
  assert.ok(!species.sources?.some((s) => /IUCN Bangladesh|national status/i.test(s.title)))

  // ক্যাটালগে ঠিক একবার থাকতে হবে
  const matches = SPECIES.filter((r) => normalize(r.scientificName) === normalize(species.scientificName))
  assert.equal(matches.length, 1, `${species.slug}: catalog dedupe`)
  assert.equal(matches[0].slug, species.slug)
  // আগের ২৬ ব্যাচে নতুন ট্যাক্সন
  assert.ok(!priorSeeds.some((old) => normalize(old.scientificName) === normalize(species.scientificName)), `${species.slug}: duplicate of prior batch`)

  // মিডিয়া-ব্যবস্থাপনা
  const media = licenseFor(species.image)
  assert.ok(media, `${species.slug}: license register entry`)
  assert.equal(media.slug, species.slug)
  assert.equal(media.file, species.image)
  assert.equal(media.verified, true)
  assert.ok(media.credit)
  assert.match(media.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
  assert.match(media.note, /Commons file page reviewed;/)
  // Commons MD5 upload path
  const filename = decodeURIComponent(media.source.split('File:')[1])
  const digest = createHash('md5').update(filename.replace(/ /g, '_')).digest('hex')
  const path = new URL(media.file).pathname.split('/').filter(Boolean)
  assert.equal(path[2], digest[0], `${species.slug}: MD5 dir 1`)
  assert.equal(path[3], digest.slice(0, 2), `${species.slug}: MD5 dir 2`)
  // ছবির মাপ রেকর্ড করা আছে
  assert.match(media.note, /\d[\d,]*×\d[\d,]*/)
}

const imageSet = new Set(MORE_FISH27.map((s) => s.image))
const credits = allMediaLicenses().filter((e) => imageSet.has(e.file) && e.kind === 'image')
assert.equal(credits.length, 15)
assert.equal(new Set(credits.map((e) => e.file)).size, 15)
const licenseCounts = credits.reduce((c, e) => ({ ...c, [e.license]: (c[e.license] || 0) + 1 }), {})
for (const [license, count] of Object.entries(EXPECTED_LICENSES)) {
  assert.equal(licenseCounts[license] || 0, count, `${license}: count`)
}

console.log(JSON.stringify({
  batch: 27,
  newRecords: MORE_FISH27.length,
  families: { Priacanthidae: 3, Haemulidae: 4, Lutjanidae: 8 },
  taxonomyVerified: 15,
  verifiedImageCredits: 15,
  commonsMd5Paths: 15,
  imageDimensionsRecorded: 15,
  globalConservationAllLC: MORE_FISH27.every((s) => s.conservation === 'LC'),
  verifiedLicenses: licenseCounts,
  portalBackedPresence: MORE_FISH27.filter((s) => s.sources.some((x) => x.url.includes('marinebiodiversity.org.bd'))).length,
  tableIRowClaim: 'none — Supplementary Table-I PDF was not readable as text in this environment; the Bangladesh portal serial is NOT the Table-I row (verified against Chrysiptera unimaculata: portal #367 vs Table-I 549).',
}, null, 2))
