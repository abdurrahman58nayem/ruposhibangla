#!/usr/bin/env node
/**
 * তালিকা-১ (বিস্তারিত) ও তালিকা-২ (সংক্ষিপ্ত) ফাঁক-বিশ্লেষণ।
 *
 *   node scripts/biodiversity/write_gap_lists.cjs            # docs/GAP-LIST-1.md ও docs/GAP-LIST-2.md লেখে
 *   node scripts/biodiversity/write_gap_lists.cjs --review   # শুধু মিলগুলো দেখায় (ফাইল লেখে না)
 *
 * তালিকা-১-এর প্রার্থীরা `biodiversity-work/in/list1.cjs` থেকে এবং তালিকা-২-এর নামগুলো
 * `biodiversity-work/in/list2-check.cjs` থেকে নেওয়া হয়; সাইটের বর্তমান অবস্থা `data/seed` থেকে।
 */
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..', '..')
require(path.join(root, 'scripts/register-typescript.cjs'))
const { SPECIES } = require(path.join(root, 'data/seed/index.ts'))

const review = process.argv.includes('--review')

// ------------------------------------------------------------------ ইনপুট
const list1Src = fs.readFileSync(path.join(root, 'biodiversity-work/in/list1.cjs'), 'utf8')
const C = new Function(`return ${list1Src.match(/const C = (\{[\s\S]*?\n\});/)[1]}`)()
const list2Src = fs.readFileSync(path.join(root, 'biodiversity-work/in/list2-check.cjs'), 'utf8')
const L2_NAMES = [...list2Src.match(/const checks = \{([\s\S]*?)\n\};/)[1].matchAll(/'([^']+)':/g)].map((m) => m[1])

// তালিকা-২-এর প্রতিটি নামের বৈজ্ঞানিক নাম ও ধরন (নামের ক্রম অপরিবর্তিত)
const L2_INFO = {
  'ঝিঙি/ঝিঙা': ['Luffa acutangula', 'plant'],
  'সুরমা': ['', 'place'], 'পশুর': ['', 'place'], 'নাফ': ['', 'place'], 'কক্সবাজার': ['', 'place'], 'চিম্বুক': ['', 'place'],
  'লটকন': ['Baccaurea motleyana', 'plant'],
  'সফেদা/ছবেদা': ['Manilkara zapota', 'plant'],
  'ডালিম/আনার': ['Punica granatum', 'plant'],
  'কামরাঙা': ['Averrhoa carambola', 'plant'],
  'ফালসা': ['Grewia asiatica', 'plant'],
  'মটর': ['Pisum sativum', 'plant'],
  'মাষকলাই': ['Vigna mungo', 'plant'],
  'সরগম': ['Sorghum bicolor', 'plant'],
  'বাজরা': ['Pennisetum glaucum', 'plant'],
  'রেড়ি': ['Ricinus communis', 'plant'],
  'তিসি': ['Linum usitatissimum', 'plant'],
  'সয়াবিন': ['Glycine max', 'plant'],
  'কাসাভা': ['Manihot esculenta', 'plant'],
  'রাবার': ['Hevea brasiliensis', 'plant'],
  'কাজু': ['Anacardium occidentale', 'plant'],
  'করমচা': ['Carissa carandas', 'plant'],
  'গোলাপজাম': ['Syzygium jambos', 'plant'],
  'করবী': ['Nerium oleander', 'plant'],
  'হাসনাহেনা': ['Cestrum nocturnum', 'plant'],
  'কাঠগোলাপ': ['Plumeria rubra', 'plant'],
  'গ্লাডিওলাস': ['Gladiolus', 'plant'],
  'কসমস': ['Cosmos bipinnatus', 'plant'],
  'জিনিয়া': ['Zinnia elegans', 'plant'],
  'পিটুনিয়া': ['Petunia', 'plant'],
  'মাধবীলতা': ['Hiptage benghalensis', 'plant'],
  'ঘৃতকুমারী': ['Aloe vera', 'plant'],
  'পাথরকুচি': ['Kalanchoe pinnata', 'plant'],
  'ভাং': ['Cannabis sativa', 'plant'],
  'তামাক': ['Nicotiana tabacum', 'plant'],
  'বিষকাঁটালি': ['Croton bonplandianum', 'plant'],
  'কালোবিষ': ['Gloriosa superba', 'plant'],
  'লেমনগ্রাস': ['Cymbopogon citratus', 'plant'],
  'গর্জন': ['Dipterocarpus turbinatus', 'plant'],
  'শিশু': ['Dalbergia sissoo', 'plant'],
  'কড়ই': ['Albizia procera', 'plant'],
  'চাপালিশ': ['Artocarpus chaplasha', 'plant'],
  'চাম্বল': ['Artocarpus chama', 'plant'],
  'তমাল': ['Diospyros peregrina', 'plant'],
  'করচ': ['Pongamia pinnata', 'plant'],
  'বরুণ': ['Crateva religiosa', 'plant'],
  'রেইনট্রি': ['Samanea saman', 'plant'],
  'ইউক্যালিপ্টাস': ['Eucalyptus camaldulensis', 'plant'],
  'আসন': ['Terminalia elliptica', 'plant'],
  'রাধাচূড়া': ['Peltophorum pterocarpum', 'plant'],
  'নাগেশ্বর': ['Mesua ferrea', 'plant'],
  'নেপিয়ার': ['Cenchrus purpureus', 'plant'],
  'অনজু': ['Barbonymus gonionotus', 'fish'],
  'নামনদেনী': ['Pseudambassis ranga', 'fish'],
  'কাকিলে': ['Acanthocobitis botia', 'fish'],
  'তারা বাইন': ['Macrognathus aculeatus', 'fish'],
  'রায়েক': ['Barilius bola', 'fish'],
  'লাক্ষা': ['Laccifer lacca', 'insect'],
  'মুগা': ['Antheraea assamensis', 'insect'],
  'এরি রেশম': ['Samia ricini', 'insect'],
  'পঙ্গপাল': ['Locusta migratoria', 'insect'],
  'রাজকাঁকড়া': ['Tachypleus gigas', 'invertebrate'],
  'নদীর কাঁকড়া': ['Varuna litterata', 'invertebrate'],
  'বালু কাঁকড়া': ['Ocypode', 'invertebrate'],
  'ভানামি': ['Litopenaeus vannamei', 'invertebrate'],
  'বড় শামুক': ['Achatina fulica', 'invertebrate'],
  'ওস্টার': ['Crassostrea', 'invertebrate'],
  'জেলিফিশ': ['Aurelia aurita', 'invertebrate'],
  'অক্টোপাস': ['Octopus', 'invertebrate'],
  'মিলিপিড': ['Julus', 'invertebrate'],
}
for (const n of L2_NAMES) if (!L2_INFO[n]) throw new Error(`list 2: no entry for ${n}`)
for (const n of Object.keys(L2_INFO)) if (!L2_NAMES.includes(n)) throw new Error(`list 2: unknown entry ${n}`)

// তালিকা-১-এর বিশেষ ক্ষেত্র: যেখানে স্বয়ংক্রিয় মিল যথেষ্ট নয়
const L1_OVERRIDE = {
  'মাল্টা': { slug: 'kamala', note: 'সাইটে “কমলা” (Citrus reticulata) রেকর্ডে আছে — সিভিপিবি-তে Citrus sinensis এরই সমার্থক; “মাল্টা” নামটি ওই রেকর্ডের বিকল্প নামে (“মাল্টা জাতীয় কমলা”) যুক্ত।' },
  'বিষকাঁটালি': { slug: 'cv-croton-bonplandianus', note: 'প্রজাতিটি সাইটে “বন তুলসী” (Croton bonplandianus) নামে আছে। “বিষকাঁটালি” নামটি বাংলাদেশে Persicaria-র প্রজাতির জন্য প্রচলিত, তাই ওই নামে নতুন রেকর্ড করা হয়নি (সাইটে Persicaria-র ২৭টি প্রজাতির কয়েকটিতে নামটি আছে)।' },
  'কালোবিষ': { slug: 'cv-gloriosa-superba', note: 'প্রজাতিটি সাইটে “উলট চন্ডাল” (Gloriosa superba) নামে আছে। “কালোবিষ” নামে Andrographis paniculata-ও পরিচিত (সাইটে “কালমেঘ”), তাই নামটি কোনো রেকর্ডে ব্যবহার করা হয়নি।' },
  'মাজরা পোকা': { slug: 'dhaner-majra-poka', note: 'তালিকায় Blatta (আরশোলার গণ) — সম্ভবত ভুল বৈজ্ঞানিক নাম; সাইটে ধানের মাজরা পোকা (Scirpophaga incertulas) আছে।' },
  'বিল': { slug: 'bil', note: '“বিল” কোনো নির্দিষ্ট স্থান নয়, সমভূমির একটি সাধারণ জলাভূমি-ধরন; সাইটে “বিল” নামে সেই ধারণার একটি পরিচিতিমূলক রেকর্ড আছে।' },
  'খোয়াইছড়া': { slug: 'khowai-nodi', note: 'সাইটে “খোয়াই নদী” রেকর্ডে “খোয়াইছড়া” বিকল্প নাম হিসেবে যুক্ত।' },
}
// ------------------------------------------------------------------ সূচি
const nfc = (s) => (s || '').normalize('NFC').trim()
const norm = (s) => nfc(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const normBn = (s) => nfc(s).replace(/[()[\]{}.,;:'"“”‘’।॥\-–—_\s‌‍]+/g, '')
// চেকলিস্ট আমদানি (cv-/ci- স্লাগ) এবং তালিকা-১ আমদানি (manifest.json-এর স্লাগ)
const isChecklistNew = (s) => s.slug.startsWith('cv-') || s.slug.startsWith('ci-')
const LIST1_NEW_SLUGS = new Set(
  JSON.parse(fs.readFileSync(path.join(root, 'biodiversity-work/in/list-img/manifest.json'), 'utf8')).map((r) => r.slug),
)
const isNew = (s) => isChecklistNew(s) || LIST1_NEW_SLUGS.has(s.slug)
const bySlug = new Map(SPECIES.map((s) => [s.slug, s]))
const bySci = new Map(), bySyn = new Map(), byGenus = new Map(), byName = new Map(), byOther = new Map()
for (const s of SPECIES) {
  const sci = norm(s.scientificName)
  if (sci) {
    if (!bySci.has(sci)) bySci.set(sci, s)
    const g = sci.split(' ')[0]
    if (!byGenus.has(g)) byGenus.set(g, [])
    byGenus.get(g).push(s)
  }
  for (const v of s.synonyms || []) {
    const n = norm(v)
    if (n && !bySyn.has(n)) bySyn.set(n, s)
  }
  const b = normBn(s.nameBn)
  if (b && !byName.has(b)) byName.set(b, s)
  for (const v of s.otherNames || []) {
    const n = normBn(v)
    if (n && !byOther.has(n)) byOther.set(n, s)
  }
}
const tokens = (s) => nfc(s).split(/[\s\-–—()[\]{}.,;:'"“”‘’।॥]+/).map(normBn).filter(Boolean)
const placeRecs = SPECIES.filter((s) => s.group === 'nadi' || s.group === 'pahar')
const litRecs = SPECIES.filter((s) => s.group === 'sahitto')
const LIT_PRESENT = {
  'রবীন্দ্রনাথ ঠাকুর': 'রবীন্দ্রনাথের পাখি',
  'কাজী নজরুল ইসলাম': 'নজরুলের ঝড় ও বাজপাখি',
  'জীবনানন্দ দাশ': 'জীবনানন্দের বন ও নদী',
  'সুকান্ত ভট্টাচার্য': 'সুকান্তের ধানখেত ও ছাতা',
  'বিদ্রোহী': 'বিদ্রোহী',
  'বনলতা সেন': 'বনলতা সেন',
  'ধানসিঁড়ি': 'ধানসিঁড়ি',
  'কপোতাক্ষ': 'কপোতাক্ষ',
  'ঝরা পালা': 'ঝরা পালক',
  'গীতাঞ্জলি': 'গীতাঞ্জলি',
  'রেখাচিত্র': 'রেখাচিত্র',
  'ভাটিয়ালি': 'ভাটিয়ালি',
  'সারি': 'সারি',
  'বাউল': 'বাউল',
  'পালাগান': 'পালাগান',
  'ময়মনসিংহ গীতিকা': 'ময়মনসিংহ গীতিকা',
  'পুঁথি': 'পুঁথি',
  'রামায়ণ': 'রামায়ণ',
  'মহাভারত': 'মহাভারত',
  'মনসামঙ্গল': 'মনসামঙ্গল',
  'চণ্ডীমঙ্গল': 'চণ্ডীমঙ্গল',
  'অন্নদামঙ্গল': 'অন্নদামঙ্গল',
  'বিষাদসিন্ধু': 'বিষাদসিন্ধু',
  'অগ্নিবীণা': 'অগ্নিবীণা',
  'সোনার তরী': 'সোনার তরী',
  'ধূসর পাণ্ডুলিপি': 'ধূসর পাণ্ডুলিপি',
  'নৌকা': 'নৌকাযাত্রা',
  'আবার আসিব ফিরে': 'আবার আসিব ফিরে',
  'বাংলার মুখ আমি দেখিয়াছি': 'বাংলার মুখ আমি দেখিয়াছি',
  'আঠারো বছর বয়স': 'আঠারো বছর বয়স',
  'নির্ঝরের স্বপ্নভঙ্গ': 'নির্ঝরের স্বপ্নভঙ্গ',
  'আল মাহমুদ': 'আল মাহমুদ',
  'শামসুর রাহমান': 'শামসুর রাহমান',
  'হুমায়ূন আহমেদ': 'হুমায়ূন আহমেদ',
  'সত্যজিৎ রায়': 'সত্যজিৎ রায়',
  'বিভূতিভূষণ বন্দ্যোপাধ্যায়': 'বিভূতিভূষণ বন্দ্যোপাধ্যায়',
  'শরৎচন্দ্র': 'শরৎচন্দ্র',
  'বঙ্কিমচন্দ্র': 'বঙ্কিমচন্দ্র',
  'মাইকেল মধুসূদন': 'মাইকেল মধুসূদন',
  'ফররুখ আহমদ': 'ফররুখ আহমদ',
  'শহীদ কাদরী': 'শহীদ কাদরী',
  'নির্মলেন্দু গুণ': 'নির্মলেন্দু গুণ',
  'আসাদ চৌধুরী': 'আসাদ চৌধুরী',
  'আলাউদ্দিন আল আজাদ': 'আলাউদ্দিন আল আজাদ',
  'সৈয়দ শামসুল হক': 'সৈয়দ শামসুল হক',
  'হাসান আরিফ': 'হাসান আরিফ',
}

function findSpecies(bn, sciName) {
  const s = norm(sciName)
  if (s && bySci.has(s)) return { status: 'exact', rec: bySci.get(s) }
  if (s && bySyn.has(s)) return { status: 'synonym', rec: bySyn.get(s) }
  if (s && !s.includes(' ') && byGenus.has(s)) return { status: 'genus', rec: byGenus.get(s)[0], count: byGenus.get(s).length }
  for (const part of nfc(bn).split('/').map(normBn).filter(Boolean)) {
    if (byName.has(part)) return { status: 'name', rec: byName.get(part) }
    if (byOther.has(part)) return { status: 'otherName', rec: byOther.get(part) }
  }
  return { status: 'missing', rec: null }
}

function findPlace(bn) {
  const want = tokens(bn)
  if (!want.length) return null
  for (const rec of placeRecs) {
    const have = tokens([rec.nameBn, ...(rec.otherNames || [])].join(' '))
    for (let i = 0; i < have.length; i++) {
      let joined = ''
      for (let j = i; j < have.length && joined.length < want.join('').length; j++) {
        joined += have[j]
        if (joined === want.join('')) return rec
      }
    }
  }
  return null
}

const label = (r) => `${r.nameBn}${r.scientificName ? ` (${r.scientificName})` : ''}`
const bnNum = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])

// ------------------------------------------------------------------ তালিকা-১
const PLACE_CATS = new Set(['নদী-জলাভূমি-দ্বীপ', 'পাহাড় ও বনাঞ্চল'])
const L1 = {}
for (const [cat, list] of Object.entries(C)) {
  L1[cat] = list.map(([bn, sci]) => {
    const kind = PLACE_CATS.has(cat) ? 'place' : cat === 'সাহিত্য' ? 'literature' : 'species'
    let row = { bn, sci: sci || '', kind, status: 'missing', rec: null, note: '' }
    if (kind === 'place') {
      const rec = findPlace(bn)
      if (rec) row = { ...row, status: 'place', rec }
    } else if (kind === 'literature') {
      const title = LIT_PRESENT[bn]
      const rec = title ? litRecs.find((r) => nfc(r.nameBn) === title) : null
      if (title && !rec) throw new Error(`literature: no record for ${bn}`)
      if (rec) row = { ...row, status: 'literature', rec }
    } else {
      const f = findSpecies(bn, sci)
      row = { ...row, status: f.status, rec: f.rec, genusCount: f.count || 0 }
      if (f.rec) {
        const sameName = normBn(f.rec.nameBn) === normBn(bn)
        const sameSci = norm(f.rec.scientificName) === norm(sci)
        row.sameName = sameName
        row.sameSci = sameSci
      }
    }
    const o = L1_OVERRIDE[bn]
    if (o) {
      if (o.status === 'missing') row = { ...row, status: 'missing', rec: null }
      else if (o.slug) row = { ...row, status: 'override', rec: bySlug.get(o.slug) || null, sameName: false, sameSci: false }
      if (!row.rec && o.slug) throw new Error(`override: no record ${o.slug} for ${bn}`)
      row.note = o.note
    }
    if (kind === 'species') {
      // the same Bangla name on another record (a different species, or a genus-level record)
      const same = byName.get(normBn(bn))
      if (same && same !== row.rec) {
        const note = `একই বাংলা নামে সাইটে আরও আছে: ${label(same)}${isNew(same) ? ' (নতুন)' : ''}`
        row.note = row.note ? `${row.note} ${note}` : note
      }
    }
    row.added = !!(row.rec && isNew(row.rec))
    return row
  })
}

// ------------------------------------------------------------------ তালিকা-২
const L2 = L2_NAMES.map((bn) => {
  const [sci, kind] = L2_INFO[bn]
  if (kind === 'place') {
    const rec = findPlace(bn)
    return { bn, sci, kind, status: rec ? 'place' : 'missing', rec, added: !!(rec && isNew(rec)) }
  }
  const f = findSpecies(bn, sci)
  const row = { bn, sci, kind, status: f.status, rec: f.rec, genusCount: f.count || 0, added: !!(f.rec && isNew(f.rec)) }
  if (f.rec) {
    row.sameName = normBn(f.rec.nameBn) === normBn(bn.split('/')[0])
    row.sameSci = norm(f.rec.scientificName) === norm(sci)
  }
  const o = L1_OVERRIDE[bn]
  if (o && o.slug) {
    row.status = 'override'
    row.rec = bySlug.get(o.slug)
    row.added = isNew(row.rec)
    row.sameName = false
    row.sameSci = false
    row.note = o.note
  }
  return row
})

if (review) {
  for (const [cat, rows] of Object.entries(L1)) {
    console.log(`\n## ${cat} (${rows.length})`)
    for (const r of rows) {
      if (r.status === 'missing' || (r.rec && r.kind === 'species' && !r.sameName) || r.note) {
        console.log(`  [${r.status}] ${r.bn}${r.sci ? ` (${r.sci})` : ''} -> ${r.rec ? label(r.rec) + (r.added ? ' +' : '') : '—'}${r.note ? ' :: ' + r.note : ''}`)
      }
    }
  }
  console.log('\n## list 2')
  for (const r of L2) if (r.status === 'missing' || !r.sameName) console.log(`  [${r.status}] ${r.bn} (${r.sci}) -> ${r.rec ? label(r.rec) + (r.added ? ' +' : '') : '—'}`)
  process.exit(0)
}

// ------------------------------------------------------------------ নথি
const reportPath = path.join(root, 'biodiversity-work/out/checklist/report.json')
const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : null
const newRecs = SPECIES.filter(isChecklistNew)
const newPlants = newRecs.filter((s) => s.type === 'udbhid')
const newInsects = newRecs.filter((s) => s.group === 'kitpotongo')
const noImage = newRecs.filter((s) => !s.image)
const conflicts = newRecs.filter((s) => s.conflictingInfo)
const count = (rows, pred) => rows.filter(pred).length
const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0)

const catOrder = Object.keys(L1)
const speciesCats = catOrder.filter((c) => !PLACE_CATS.has(c) && c !== 'সাহিত্য')
const inScopeCats = ['কীটপতঙ্গ (সাধারণ)', 'প্রজাপতি', 'ফল ও ফসল', 'শাকসবজি ও মসলা', 'বন ও কাঠের গাছ', 'ফুল ও ওষুধি']
const outScopeCats = ['মিঠাপানির/মোহনার মাছ', 'উভচর', 'অন্যান্য অমেরুদণ্ডী']
const missingIn = (cats) => cats.flatMap((c) => L1[c].filter((r) => r.status === 'missing'))
const presentIn = (cats) => cats.flatMap((c) => L1[c].filter((r) => r.status !== 'missing'))
const bullet = (r) => `- ${r.bn}${r.sci ? ` (${r.sci})` : ''}${r.note ? ` — ${r.note}` : ''}`

let md = `# তালিকা-১: ফাঁক-বিশ্লেষণ (বিস্তারিত)

তালিকা-১-এর ${bnNum(sum(catOrder.map((c) => L1[c]), 'length') || catOrder.reduce((a, c) => a + L1[c].length, 0))}টি প্রার্থী (${bnNum(catOrder.length)}টি বিভাগ) উদ্ভিদ ও কীটপতঙ্গ আমদানি এবং তালিকা-১-এর নিজস্ব সংযোজনের পর সাইটে কোথায় দাঁড়িয়ে আছে — কোনটি যোগ হয়েছে, কোনটি হয়নি এবং কেন। প্রতিটি সিদ্ধান্ত স্বয়ংক্রিয়ভাবে যাচাই করা হয়েছে (বৈজ্ঞানিক নাম, সমার্থক নাম, বাংলা নাম ও বিকল্প নাম মিলিয়ে); যেখানে স্বয়ংক্রিয় মিল যথেষ্ট নয়, সেখানে কারণ লেখা আছে।

## সংক্ষিপ্ত ফলাফল

| বিভাগ | প্রার্থী | সাইটে আছে | এই আমদানিতে যোগ | নেই |
|---|---:|---:|---:|---:|
`
for (const c of catOrder) {
  const rows = L1[c]
  md += `| ${c} | ${bnNum(rows.length)} | ${bnNum(rows.filter((r) => r.status !== 'missing').length)} | ${bnNum(count(rows, (r) => r.added))} | ${bnNum(rows.filter((r) => r.status === 'missing').length)} |\n`
}
const allRows = catOrder.flatMap((c) => L1[c])
md += `| **মোট** | **${bnNum(allRows.length)}** | **${bnNum(count(allRows, (r) => r.status !== 'missing'))}** | **${bnNum(count(allRows, (r) => r.added))}** | **${bnNum(count(allRows, (r) => r.status === 'missing'))}** |

## ১. উদ্ভিদ ও কীটপতঙ্গ — যা যোগ হয়নি

`
const missingScope = missingIn(inScopeCats)
if (!missingScope.length) md += 'কীটপতঙ্গ ও উদ্ভিদ বিভাগের কোনো প্রার্থী বাকি নেই।\n'
for (const r of missingScope) md += bullet(r) + '\n'
const insectRows = L1['কীটপতঙ্গ (সাধারণ)'].concat(L1['প্রজাপতি'])
const insectMissing = insectRows.filter((r) => r.status === 'missing')
md += `
তালিকা-১-এর কীটপতঙ্গ ও প্রজাপতি বিভাগের ${bnNum(insectRows.length)}টি প্রার্থীর মধ্যে ${bnNum(insectRows.length - insectMissing.length)}টি এখন সাইটে আছে${insectMissing.length ? `; বাকি ${bnNum(insectMissing.length)}টি (${insectMissing.map((r) => r.bn).join(', ')}) উপরে বলা কারণে যোগ হয়নি` : ''}। যে ছয়টি কীটপতঙ্গ বাল্ক তথ্যসূত্রে পাওয়া যায়নি (ভিমরুল, লাক্ষা পোকা, এরি রেশম পোকা, পঙ্গপাল, কমন ব্যান্ডেড পিকক, ক্লাব বিক), সেগুলো ব্যবহারকারীর তালিকার ভিত্তিতে যোগ করা হয়েছে; GBIF বা iNaturalist-এ বাংলাদেশ থেকে এদের কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি — রেকর্ডেই তা লেখা আছে।

## ২. নামের পার্থক্য (প্রজাতি সাইটে আছে, নাম ভিন্ন)

| তালিকার নাম | সাইটে যে নামে আছে | মন্তব্য |
|---|---|---|
`
const renamed = presentIn(speciesCats).filter((r) => r.rec && !r.sameName)
for (const r of renamed) {
  const how = r.status === 'synonym' ? 'সমার্থক বৈজ্ঞানিক নাম' : r.status === 'genus' ? `একই গণের ${bnNum(r.genusCount)}টি প্রজাতি` : r.status === 'override' ? 'যাচাই করে মেলানো' : r.status === 'name' || r.status === 'otherName' ? 'বাংলা নাম মিলেছে, বৈজ্ঞানিক নাম ভিন্ন' : 'বৈজ্ঞানিক নাম মিলেছে'
  md += `| ${r.bn}${r.sci ? ` (${r.sci})` : ''} | ${label(r.rec)}${r.added ? ' — নতুন' : ''} | ${how}${r.note ? `; ${r.note}` : ''} |\n`
}
md += `
“নতুন” চিহ্নিত রেকর্ডগুলো উদ্ভিদ ও কীটপতঙ্গ আমদানিতে অথবা তালিকা-১-এর নিজস্ব সংযোজনে যোগ হয়েছে। একই বাংলা নামে ভিন্ন প্রজাতি সাইটে থাকলে সেটি মন্তব্যে উল্লেখ করা হয়েছে।

## ৩. মাছ, উভচর, অন্যান্য অমেরুদণ্ডী

`
const missingOut = missingIn(outScopeCats)
if (missingOut.length) {
  md += 'নিচের প্রার্থীরা সাইটে নেই:\n\n'
  for (const r of missingOut) md += `- ${r.bn}${r.sci ? ` (${r.sci})` : ''}\n`
} else {
  md += 'এই বিভাগগুলোর সব প্রার্থী এখন সাইটে আছে।\n'
}
md += `
এই বিভাগের প্রার্থী: ${presentIn(outScopeCats).map((r) => `${r.bn}${r.added ? ' (নতুন)' : ''}`).join(' · ')}।

## ৪. স্থান (নদী-জলাভূমি-দ্বীপ, পাহাড় ও বনাঞ্চল)

`
const placeRows = L1['নদী-জলাভূমি-দ্বীপ'].concat(L1['পাহাড় ও বনাঞ্চল'])
const placeMissing = placeRows.filter((r) => r.status === 'missing')
md += `সাইটে স্থানের রেকর্ড আছে ${bnNum(placeRecs.length)}টি। তালিকা-১-এর ${bnNum(placeRows.length)}টি স্থানের মধ্যে ${bnNum(placeRows.length - placeMissing.length)}টি সাইটে আছে, ${bnNum(placeMissing.length)}টি নেই।\n`
if (placeMissing.length) {
  md += `\n**নদী-জলাভূমি-দ্বীপ (${bnNum(count(L1['নদী-জলাভূমি-দ্বীপ'], (r) => r.status === 'missing'))}টি):** ${L1['নদী-জলাভূমি-দ্বীপ'].filter((r) => r.status === 'missing').map((r) => r.bn).join(' · ')}\n`
  md += `\n**পাহাড় ও বনাঞ্চল (${bnNum(count(L1['পাহাড় ও বনাঞ্চল'], (r) => r.status === 'missing'))}টি):** ${L1['পাহাড় ও বনাঞ্চল'].filter((r) => r.status === 'missing').map((r) => r.bn).join(' · ')}\n`
}
md += `
সাইটে আছে: ${placeRows.filter((r) => r.status !== 'missing').map((r) => `${r.bn} (“${r.rec.nameBn}”)${r.added ? ' — নতুন' : ''}`).join(' · ')}।

## ৫. সাহিত্য

`
const litRows = L1['সাহিত্য']
const litMissing = litRows.filter((r) => r.status === 'missing')
md += `সাইটে সাহিত্য-বিষয়ক রেকর্ড আছে ${bnNum(litRecs.length)}টি। তালিকা-১-এর ${bnNum(litRows.length)}টি নামের মধ্যে ${bnNum(litRows.length - litMissing.length)}টি আছে (${litRows.filter((r) => r.status !== 'missing').map((r) => `${r.bn} → “${r.rec.nameBn}”${r.added ? ' — নতুন' : ''}`).join(' · ')})`
md += litMissing.length
  ? `; বাকি ${bnNum(litMissing.length)}টি নেই:\n\n${litMissing.map((r) => r.bn).join(' · ')}।\n`
  : '। কোনো নাম বাকি নেই।\n'
md += `

## ৬. উদ্ভিদ ও কীটপতঙ্গ আমদানির সীমাবদ্ধতা

`
const p = report ? report.plants : {}
const i = report ? report.insects : {}
const nameSrc = (o) => Object.entries(o || {}).map(([k, v]) => `${k} ${bnNum(v)}`).join(', ')
md += `- **সংখ্যা:** নতুন উদ্ভিদ ${bnNum(newPlants.length)}টি, নতুন কীটপতঙ্গ ${bnNum(newInsects.length)}টি (মোট ${bnNum(newRecs.length)}টি রেকর্ড)। সিভিপিবি-র প্রজাতি-স্তরের সারি ${bnNum(p.rows || 0)}টি, যার মধ্যে ${bnNum(p.merged_into_seed || 0)}টি সাইটে আগেই ছিল। কীটপতঙ্গের ক্ষেত্রে GBIF ও iNaturalist-এর ${bnNum(i.union || 0)}টি নামের মধ্যে ${bnNum(i.included || 0)}টি অন্তর্ভুক্ত, ${bnNum(i.excluded || 0)}টি প্রমাণের নিয়মে বাদ (GBIF-এ বাংলাদেশ থেকে অন্তত ২টি রেকর্ড, অথবা iNaturalist-এ গবেষণা-মানের পর্যবেক্ষণ, অথবা প্রজাপতি)।
- **লক্ষ্যমাত্রার তুলনায়:** সংবহনী উদ্ভিদ ৪,৬২৯টি ধরা হয়েছিল; সিভিপিবি-র তালিকায় প্রজাতি-স্তরের সারি পাওয়া গেছে ${bnNum(p.rows || 0)}টি — বাকি ${bnNum(4629 - (p.rows || 0))}টি কোন তথ্যসূত্র থেকে এসেছে তা যাচাই করা হয়নি। কীটপতঙ্গ ২,৪৯৩টি ধরা হয়েছিল; যোগ হয়েছে ${bnNum(newInsects.length)}টি — বাকি ${bnNum(2493 - newInsects.length)}টি বাংলাদেশ থেকে যথেষ্ট রেকর্ড না থাকায় বাদ (তালিকা-৩-এর বিষয়; ব্যবহারকারীর অনুমতি ছাড়া কোনো রেকর্ড মোছা হয়নি)।
- **ছবি:** নতুন রেকর্ডের ${bnNum(newRecs.length - noImage.length)}টিতে মুক্ত-লাইসেন্সের ছবি আছে (Wikimedia Commons ${bnNum((p.with_image || 0) + (i.with_image || 0))}টি, GBIF ${bnNum((p.gbif_image || 0) + (i.gbif_image || 0))}টি); ${bnNum(noImage.length)}টিতে নেই — এগুলো \`data/seed/image-gaps.ts\`-এ কারণসহ তালিকাভুক্ত।
- **বাংলা নাম:** উদ্ভিদ — ${nameSrc(p.name_source)}; কীটপতঙ্গ — ${nameSrc(i.name_source)}। ধ্বনি-অনুবাদ করা নামগুলো প্রচলিত নাম কি না, তা যাচাই করা হয়নি।
- **বিবরণ:** প্রতিটি রেকর্ডে সব তথ্যক্ষেত্র পূর্ণ; কিন্তু প্রজাতিভিত্তিক বিস্তারিত বিবরণ (শনাক্তকরণ, আচরণ, প্রজনন, আবাস) বেশিরভাগ ক্ষেত্রে গোত্র বা বর্গের সাধারণ তথ্য এবং “এখনো সংযোজিত হয়নি” বাক্য দিয়ে পূরণ করা — উইকিপিডিয়ার ভূমিকাংশ যুক্ত থাকলে তা “যাচাইকৃত নয়” বা “অনূদিত নয়” চিহ্নসহ দেওয়া।
- **শ্রেণিবিন্যাস-সংঘাত:** ${bnNum(conflicts.length)}টি রেকর্ডে উইকিপিডিয়ার বিবরণে অন্য গোত্র উল্লেখ আছে (যেমন Erebidae বনাম Noctuidae); রেকর্ডে তা “উল্লেখ্য” হিসেবে দেখানো হয়েছে।
- **তথ্যের অবস্থা:** সব নতুন রেকর্ড \`partial\` — কোনোটিই যাচাইকৃত নয়।
`
fs.writeFileSync(path.join(root, 'docs/GAP-LIST-1.md'), md)

const kindTitle = { plant: 'উদ্ভিদ', insect: 'কীটপতঙ্গ', fish: 'মাছ', invertebrate: 'অন্যান্য অমেরুদণ্ডী', place: 'স্থান' }
const l2Present = L2.filter((r) => r.status !== 'missing')
let md2 = `# তালিকা-২: ফাঁক-বিশ্লেষণ (সংক্ষিপ্ত)

তালিকা-২-এর ${bnNum(L2.length)}টি নামের মধ্যে ${bnNum(l2Present.length)}টি সাইটে আছে (এর মধ্যে ${bnNum(count(L2, (r) => r.added))}টি এই আমদানিতে যোগ হয়েছে), ${bnNum(L2.length - l2Present.length)}টি নেই। বিস্তারিত ব্যাখ্যা \`docs/GAP-LIST-1.md\`-এ।

`
for (const kind of ['plant', 'insect', 'fish', 'invertebrate', 'place']) {
  const rows = L2.filter((r) => r.kind === kind)
  if (!rows.length) continue
  md2 += `## ${kindTitle[kind]} (${bnNum(rows.length)}টি)\n\n| নাম | অবস্থা |\n|---|---|\n`
  for (const r of rows) {
    let cell
    if (r.status === 'missing') {
      cell = kind === 'place' ? 'নেই — স্থান; সাইটে এই নামে কোনো রেকর্ড নেই'
        : kind === 'fish' || kind === 'invertebrate' ? `নেই — এই আমদানির বাইরে (${kindTitle[kind]})`
          : 'নেই'
    } else if (r.status === 'genus') {
      cell = `আছে — একই গণের ${bnNum(r.genusCount)}টি প্রজাতি, যেমন ${label(r.rec)}${r.added ? ' (নতুন)' : ''}`
    } else {
      cell = `আছে — ${label(r.rec)}${r.added ? ' (নতুন)' : ''}`
      if (r.rec && kind !== 'place' && !r.sameName) cell += r.status === 'override' ? `; নাম ভিন্ন` : `; তালিকার নামের বদলে এই নামে`
      if (r.status === 'synonym' && !r.sameSci) cell += ' (সমার্থক বৈজ্ঞানিক নাম)'
    }
    md2 += `| ${r.bn}${r.sci ? ` (${r.sci})` : ''} | ${cell} |\n`
  }
  md2 += '\n'
}
fs.writeFileSync(path.join(root, 'docs/GAP-LIST-2.md'), md2)
console.log('wrote docs/GAP-LIST-1.md and docs/GAP-LIST-2.md')
console.log(JSON.stringify({
  list1: { total: allRows.length, present: count(allRows, (r) => r.status !== 'missing'), added: count(allRows, (r) => r.added), missing: count(allRows, (r) => r.status === 'missing') },
  list2: { total: L2.length, present: l2Present.length, added: count(L2, (r) => r.added), missing: L2.length - l2Present.length },
  newRecords: newRecs.length, noImage: noImage.length, conflicts: conflicts.length,
}))
