#!/usr/bin/env node
// উভচর ব্যাচ ৫ — কমন্সে প্রজাতি-নির্দিষ্ট ছবি আছে কি না, ব্যাচে স্ক্রিন করা।
const species = [
  'Pedostibes kempi', 'Euphlyctis adolfi', 'Euphlyctis kalasgramensis', 'Fejervarya frithii',
  'Fejervarya orissaensis', 'Fejervarya brama', 'Fejervarya cancrivora', 'Hoplobatrachus litoralis',
  'Ingerana occidentis', 'Limnonectes khasianus', 'Minervarya asmati', 'Minervarya dhaka',
  'Phrynoderma hexadactylum', 'Sphaerotheca breviceps', 'Hyla annectans', 'Leptobrachium rakhinense',
  'Leptobrachium sylheticum', 'Xenophrys parva', 'Xenophrys robusta', 'Kalophrynus orangensis',
  'Microhyla mukhlesuri', 'Microhyla mymensinghensis', 'Microhyla nilphamariensis', 'Uperodon assamensis',
  'Amolops yunnaniensis', 'Amolops indoburmanensis', 'Amolops marmoratus', 'Hylarana garoensis',
  'Hylarana humeralis', 'Hylarana khare', 'Hylarana lacrima', 'Hylarana nicobariensis',
  'Chirixalus simus', 'Chiromantis cherrapunjae', 'Chiromantis hansenae', 'Polypedates taeniatus',
  'Raorchestes andersoni', 'Raorchestes barakensis', 'Raorchestes boulengeri', 'Raorchestes garo',
  'Raorchestes kempieae', 'Raorchestes mawsynramensis', 'Raorchestes annandalii', 'Raorchestes longchuanensis',
  'Theloderma baibungense', 'Zhangixalus feae', 'Chikila fulleri', 'Ichthyophis garoensis',
]
const allowed = /^(CC BY(-SA)? \d\.\d|CC0|Public domain|CC BY(-SA)? \d\.\d (de|fr|2\.5|3\.0|4\.0))$/i
const q = (t) => `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrsearch=${encodeURIComponent('intitle:"' + t + '"')}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl`
const strip = (v) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
const good = (p) => p.title && /\.(jpe?g|png)$/i.test(p.title) && p.imageinfo?.[0]?.width >= 800 &&
  allowed.test(strip(p.imageinfo[0].extmetadata?.LicenseShortName?.value))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
const out = []
for (const name of species) {
  let pages = []
  try {
    const res = await fetch(q(name), { headers: { 'User-Agent': 'ruposhibangla-batch-audit/1.0' } })
    pages = (await res.json())?.query?.pages ?? []
  } catch (e) { pages = [] }
  const hits = pages.filter(good)
  out.push({ name, total: pages.length, eligible: hits.length,
    pick: hits[0] ? { file: hits[0].title.replace(/^File:/, ''), w: hits[0].imageinfo[0].width, h: hits[0].imageinfo[0].height,
      credit: strip(hits[0].imageinfo[0].extmetadata?.Artist?.value), license: strip(hits[0].imageinfo[0].extmetadata?.LicenseShortName?.value),
      licenseUrl: strip(hits[0].imageinfo[0].extmetadata?.LicenseUrl?.value) } : null })
  await sleep(400)
}
console.log(JSON.stringify(out, null, 1))
}
main()
