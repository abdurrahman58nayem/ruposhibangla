#!/usr/bin/env node
// উভচর ব্যাচ ৫ — Rayan & Islam (2026) ৯৬-চেকলিস্টের অবশিষ্ট ১৪টি প্রজাতির কনট্রাক্ট যাচাই।
//
// প্রতিটি রেকর্ডে যাচাই হয়: ৩১ ফিল্ড, UBHOCHOR গ্রুপ, Amphibia শ্রেণি, exact taxon
// dedupe, চেকলিস্ট-সূত্র, GBIF-ট্যাক্সন সূত্র, Commons ছবির ক্রেডিট রেজিস্ট্রি
// (লেখক + লাইসেন্স + verified), এবং বিতর্কিত-উপস্থিতি ফ্ল্যাগ।
const assert = require('node:assert/strict')
require('./register-typescript.cjs')
const { SPECIES } = require('../data/seed/index.ts')
const { MORE_AMPHIBIANS5, MORE_AMPHIBIANS5_MEDIA } = require('../data/seed/more-amphibians5.ts')
const { licenseFor } = require('../data/seed/media-licenses.ts')
const { AMPHIBIANS_BD } = require('../data/seed/sources.ts')

// slug → [family, genus, GBIF usageKey, বিতর্কিত-উপস্থিতি?]
const EXPECT = {
  'kalasgram-skittering-frog': ['Dicroglossidae', 'Euphlyctis', 8731654, false],
  'coastal-bullfrog': ['Dicroglossidae', 'Hoplobatrachus', 8556406, false],
  'indian-burrowing-frog': ['Dicroglossidae', 'Sphaerotheca', 5218240, false],
  'jerdons-tree-frog': ['Hylidae', 'Hyla', 2427569, true],
  'rakhine-litter-toad': ['Megophryidae', 'Leptobrachium', 10688033, true],
  'sylhet-litter-toad': ['Megophryidae', 'Leptobrachium', 288504293, false],
  'feas-tree-frog': ['Rhacophoridae', 'Zhangixalus', 10809418, true],
  'mukhlesurs-narrow-mouthed-frog': ['Microhylidae', 'Microhyla', 8028213, false],
  'mymensingh-narrow-mouthed-frog': ['Microhylidae', 'Microhyla', 7981031, false],
  'nilphamari-narrow-mouthed-frog': ['Microhylidae', 'Microhyla', 9052746, false],
  'nicobar-fountain-frog': ['Ranidae', 'Hylarana', 10782410, true],
  'marbled-sucker-frog': ['Ranidae', 'Amolops', 5217805, true],
  'andersons-bush-frog': ['Rhacophoridae', 'Raorchestes', 176671167, false],
  'barak-bush-frog': ['Rhacophoridae', 'Raorchestes', 314511952, true],
}
const EXPECTED_LICENSES = {
  'CC BY 4.0': 7, 'CC BY-SA 4.0': 4, 'CC BY-SA 3.0': 1, 'Public domain': 2,
}
const normalize = (value) => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('en')

assert.equal(MORE_AMPHIBIANS5.length, 14)
assert.equal(MORE_AMPHIBIANS5_MEDIA.length, 14)
assert.equal(Object.keys(EXPECT).length, 14)
assert.equal(new Set(MORE_AMPHIBIANS5.map((s) => s.slug)).size, 14)
assert.equal(new Set(MORE_AMPHIBIANS5.map((s) => normalize(s.scientificName))).size, 14)
assert.equal(new Set(MORE_AMPHIBIANS5.map((s) => normalize(s.nameBn))).size, 14)

for (const species of MORE_AMPHIBIANS5) {
  const [family, genus, gbifKey, debated] = EXPECT[species.slug]
  assert.ok(family && genus && gbifKey, `${species.slug}: unexpected slug`)
  assert.equal(Object.keys(species).length, 31, `${species.slug}: field count`)
  assert.equal(species.type, 'prani')
  assert.equal(species.group, 'ubhochor')
  assert.equal(species.category, 'উভচর')
  assert.equal(species.origin, 'native')
  assert.equal(species.dataStatus, 'partial')
  assert.equal(species.taxonomy?.class, 'Amphibia')
  assert.equal(species.taxonomy?.order, 'Anura')
  assert.deepEqual([species.taxonomy?.family, species.taxonomy?.genus], [family, genus], `${species.slug}: taxonomy`)
  assert.ok(['LC', 'NT', 'VU', 'EN', 'CR', 'DD', 'NE'].includes(species.conservation), `${species.slug}: IUCN code`)
  // কোনো জাতীয় IUCN-অবস্থার ভুয়া দাবি নয় — সবই বৈশ্বিক শ্রেণি
  assert.match(species.conservationBn, /বৈশ্বিক IUCN|IUCN Red List/, `${species.slug}: conservationBn must name the global class`)
  assert.doesNotMatch(species.conservationBn, /জাতীয়ভাবে (CR|EN|VU|NT)/, `${species.slug}: no invented national status`)
  // উৎস: চেকলিস্ট + GBIF ট্যাক্সন + Commons ফাইল-পাতা
  assert.ok(species.sources?.some((s) => s.url === AMPHIBIANS_BD.url), `${species.slug}: checklist source`)
  assert.ok(species.sources?.some((s) => s.url === `https://api.gbif.org/v1/species/${gbifKey}`), `${species.slug}: GBIF taxon source`)
  assert.ok(species.sources?.some((s) => /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(s.url)), `${species.slug}: Commons file source`)
  // বিতর্কিত-উপস্থিতি ফ্ল্যাগ — যেখানে প্রযোজ্য সেখানে অবশ্যই লেখা থাকবে
  if (debated) {
    assert.match(`${species.description} ${species.distribution} ${species.conservationBn}`, /[Cc]ontroversially|[Pp]resence [Uu]ncertain|বিতর্কিত|অনিশ্চিত/, `${species.slug}: dated presence flag`)
  }
  // ক্যাটালগে ঠিক একবার
  const matches = SPECIES.filter((row) => normalize(row.scientificName) === normalize(species.scientificName))
  assert.equal(matches.length, 1, `${species.slug}: catalog dedupe`)
  assert.equal(matches[0].slug, species.slug)
  // ছবি + ক্রেডিট
  assert.ok(species.image?.startsWith('https://upload.wikimedia.org/wikipedia/commons/'), `${species.slug}: Commons image URL`)
  const credit = licenseFor(species.image)
  assert.ok(credit, `${species.slug}: credit record`)
  assert.equal(credit.slug, species.slug)
  assert.equal(credit.verified, true, `${species.slug}: credit verified`)
  assert.ok(credit.credit && credit.credit.length > 2, `${species.slug}: author credit`)
  assert.ok(new RegExp(`^${credit.license.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`).test(credit.license))
  assert.match(credit.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, `${species.slug}: credit source`)
}

// লাইসেন্স-বণ্টন মিলতে হবে
const actual = {}
for (const media of MORE_AMPHIBIANS5_MEDIA) actual[media.license] = (actual[media.license] || 0) + 1
assert.deepEqual(actual, EXPECTED_LICENSES)

// মিডিয়া রেকর্ড: প্রতিটি ছবির আলাদা ফাইল, লেখক ও যাচাই
assert.equal(new Set(MORE_AMPHIBIANS5_MEDIA.map((m) => m.file)).size, 14, 'each species has its own file')
for (const media of MORE_AMPHIBIANS5_MEDIA) {
  assert.equal(media.kind, 'image')
  assert.equal(media.verified, true)
  assert.ok(media.credit, `${media.slug}: media credit`)
  assert.match(media.note, /exact|শিরোনাম|ক্যাটাগরি|ক্যাপশন/, `${media.slug}: identification note`)
}

// ক্যাটালগে উভচর এখন ৬৫ (৫১ + ১৪) — কোনো ছবিহীন ফাঁক নয়
const amphibians = SPECIES.filter((s) => s.group === 'ubhochor')
assert.equal(amphibians.length, 65, `amphibian catalog size: ${amphibians.length}`)
assert.equal(amphibians.filter((s) => !s.image).length, 0, 'every amphibian has an image')

console.log('✓ উভচর ব্যাচ ৫: ১৪টি রেকর্ড, ১৪টি ছবি, লাইসেন্স-বণ্টন ও ট্যাক্সন যাচাই সম্পন্ন')
