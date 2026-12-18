import type { Species } from '@/lib/types'
import { MARINE_FISH_BD } from './sources'

/**
 * চিত্রিত মাছ — ধাপ ১ (২০২৬-১২-১০)
 *
 * Habib & Islam (2021) Supplementary Table-I-এর সাতটি সরাসরি row (365, 399, 405, 408, 430, 433, 442),
 * যেগুলোর মুক্ত-লাইসেন্স (CC0 / CC BY / CC BY-SA) আধুনিক ছবি পাওয়া যায়নি। প্রতিটির ছবি প্রকল্পের নিজস্ব
 * প্রতিনিধিত্বমূলক চিত্রণ (`public/illustrations/species/<slug>.jpg`) — কোনো নমুনার প্রকৃত ছবি নয়;
 *
 * নির্বাচনের ভিত্তি (২০২৬-১২-১০ যাচাই):
 *  - docs/BIODIVERSITY-AUDIT.md-এ প্রতিটি row ছবির কারণেই বাদ (ঐতিহাসিক প্লেট / exact-taxon ছবি অপ্রাপ্য /
 *    অপর্যাপ্ত রেজোলিউশন / লাইসেন্স অনিষ্পন্ন);
 *  - iNaturalist-এ research-grade পর্যবেক্ষণ + CC0/BY/BY-SA ছবি: প্রতিটি প্রজাতিতে ০টি;
 *  - Marine Biodiversity Portal of Bangladesh-এর ছবিগুলো মুক্ত লাইসেন্সে নয়
 *    (CC BY-NC / প্রকাশনার স্বত্ব / লাইসেন্স অনুল্লেখিত) — কোনোটিই ব্যবহার করা হয়নি;
 *  - WoRMS-এ প্রতিটি নাম accepted।
 *
 * তথ্যের উৎস: Table-I (row, স্থানীয় নাম, habitat codes, IUCN) এবং পোর্টালের বৈশিষ্ট্য-বিবরণ (বাংলায় পুনর্লিখিত)।
 * পোর্টালের বর্গ WoRMS-এর চেয়ে আলাদা হলে description-এ তা উল্লেখ করা হয়েছে।
 */

type Candidate = {
  slug: string; nameBn: string; nameEn: string; scientificName: string
  /** পোর্টালে প্রদত্ত বাংলা স্থানীয় নাম */
  otherNames: string[]
  /** Table-I-এর local-name কলাম (লাতিন হরফে) */
  localName: string; habitatCodes: string; row: number
  conservation: 'LC' | 'NE'
  /** WoRMS-এর বর্গ ও গোত্র */
  order: string; family: string; aphiaId: number
  /** পোর্টালে লেখা বর্গ */
  portalOrder: string
  portalSlug: string
  portalHabitatBn: string; portalEnvironmentBn: string
  /** পোর্টালের বৈশিষ্ট্য-বিবরণ, বাংলায় পুনর্লিখিত */
  featuresBn: string
}

const CHECKLIST_ROW = (row: number) => ({ ...MARINE_FISH_BD, title: `Habib & Islam (2021) Supplementary Table-I — direct checklist match, row ${row}` })
const PORTAL = (c: Candidate) => ({
  title: `Marine Biodiversity Portal of Bangladesh — ${c.scientificName} (বৈশিষ্ট্য-বিবরণ ও বাংলা নাম; কোনো ছবি ব্যবহৃত হয়নি)`,
  url: `https://marinebiodiversity.org.bd/species/${c.portalSlug}/`,
  license: 'portal content — cited',
})
const HABITAT_LABEL: Record<string, string> = { M: 'marine', B: 'brackish water', F: 'freshwater', R: 'reef-associated', S: 'Sundarbans mangrove' }
const habitatText = (codes: string) => codes.split(',').map((code) => { const key = code.trim(); return `${key} = ${HABITAT_LABEL[key] ?? 'unmapped'}` }).join('; ')
const UNKNOWN_DETAIL = 'Habib & Islam (2021) Table-I does not provide this species-specific detail; it has not been inferred.'
const ILLUSTRATION_NOTE = 'এই রেকর্ডের ছবিটি প্রকল্পের নিজস্ব প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায় তৈরি) — কোনো নির্দিষ্ট নমুনার প্রকৃত ছবি নয়।'

const CANDIDATES: Candidate[] = [
  {
    slug: 'redtail-scad', nameBn: 'রেডটেইল স্ক্যাড মাছ', nameEn: 'Redtail scad', scientificName: 'Decapterus kurroides',
    otherNames: ['লালাম্বুরি'],
    localName: 'Lalamburi', habitatCodes: 'M, R, S', row: 365, conservation: 'LC',
    order: 'Carangiformes', family: 'Carangidae', aphiaId: 218428, portalOrder: 'Carangiformes', portalSlug: 'decapterus-kurroides',
    portalHabitatBn: 'সেন্টমার্টিন দ্বীপের প্রবাল প্রতিবেশ', portalEnvironmentBn: 'সামুদ্রিক (প্রবাল-সংশ্লিষ্ট মাছ)',
    featuresBn: 'দেহ লম্বা, চাপা ও সরু; পিঠ নীলচে-সবুজ, দুপাশ ও পেট রুপালি; লেজপাখনা উজ্জ্বল লাল; মাঝেমাঝে দেহের মাঝ বরাবর হলুদ ডোরা; কানকোয় ছোট কালো ছোপ। প্রথম পৃষ্ঠপাখনায় ৮টি কাঁটা, দ্বিতীয়টিতে ১টি কাঁটা ও ২৯টি রশ্মি; পায়ুপাখনায় ৩টি কাঁটা ও ২৪–২৬টি রশ্মি; বক্ষপাখনায় ২১টি রশ্মি। পার্শ্বরেখার সোজা অংশে ৩১–৩৮টি কাঁটাযুক্ত আঁশ (scute); দুটি পৃষ্ঠপাখনা আলাদা; উপরের চোয়ালে সূক্ষ্ম দাঁত।',
  },
  {
    slug: 'indian-deepwater-dragonet', nameBn: 'ইন্ডিয়ান ডিপওয়াটার ড্রাগনেট', nameEn: 'Indian deepwater dragonet', scientificName: 'Callionymus carebares',
    otherNames: ['মুর ড্রাগন বাইলা'],
    localName: 'Dragonet machh', habitatCodes: 'M', row: 399, conservation: 'NE',
    order: 'Callionymiformes', family: 'Callionymidae', aphiaId: 273169, portalOrder: 'Syngnathiformes', portalSlug: 'callionymus-carebares',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'মাথা ও দেহ চ্যাপ্টা; কানকোর ছিদ্র মাথার উপরে; শেষ পৃষ্ঠপাখনা-কাঁটার পেছনের পর্দা বড়। প্রাক্‌-কানকো কাঁটার উপরের কিনারায় দুটি বাঁকানো বিন্দু ও নিচে একটি মোটা, সামনের দিকে ঝোঁকা কাঁটা। বক্ষপাখনায় ১৯–২৩টি রশ্মি। মাথা ও দেহে মার্বেল-ধরনের বা বহুরঙা ছোপ; প্রথম পৃষ্ঠপাখনায় বড় কালো ছোপ; দ্বিতীয় পৃষ্ঠপাখনা, পায়ুপাখনা ও লেজপাখনা স্বচ্ছ এবং তাদের প্রান্তে চওড়া কালচে পট্টি; শ্রোণীপাখনার মাঝখানটি কালচে।',
  },
  {
    slug: 'sackfish', nameBn: 'স্যাকফিশ', nameEn: 'Sackfish', scientificName: 'Neoepinnula orientalis',
    otherNames: ['ঝুঁড়ি মাছ', 'থলে মাছ'],
    localName: 'Thole machh', habitatCodes: 'M', row: 405, conservation: 'NE',
    order: 'Scombriformes', family: 'Gempylidae', aphiaId: 159713, portalOrder: 'Scombriformes', portalSlug: 'neoepinnula-orientalis',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ মাঝারি গভীর ও চাপা; চোখের মাঝের দূরত্ব চোখের ব্যাসের চেয়ে বেশি। বক্ষপাখনায় ১৩–১৪টি (কখনো ১৫টি) রশ্মি; শ্রোণীপাখনা বড় ও সুগঠিত (১টি কাঁটা, ৫টি রশ্মি)। সমস্ত দেহ ছোট, সহজে খসে পড়া আঁশে ঢাকা; লেজপাখনা দ্বিখণ্ডিত; দুপাশে দুটি পার্শ্বরেখা, দুটিই কানকোর উপরের কোণের ওপর থেকে শুরু। রঙ সমানভাবে গাঢ় বাদামি; পাখনাগুলো ফ্যাকাসে, তবে প্রথম পৃষ্ঠপাখনা কালচে; মুখ ও কানকোর ভেতরের আস্তরণ কালো।',
  },
  {
    slug: 'ganges-hairtail', nameBn: 'গ্যাঞ্জেস হেয়ারটেইল', nameEn: 'Ganges hairtail', scientificName: 'Trichiurus gangeticus',
    otherNames: ['ছুরি'],
    localName: 'Churi', habitatCodes: 'M, B', row: 408, conservation: 'NE',
    order: 'Scombriformes', family: 'Trichiuridae', aphiaId: 274022, portalOrder: 'Scombriformes', portalSlug: 'trichiurus-gangeticus',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক ও ঈষৎলোনা',
    featuresBn: 'দেহ অত্যন্ত লম্বা, চাপা এবং শেষে সূচালো হয়ে শেষ হয়। পৃষ্ঠপাখনায় ৪টি কাঁটা ও ১১৬–১২৯টি নরম রশ্মি; পায়ুপাখনায় ৮৫টি নরম রশ্মি, যা ক্ষুদ্র কাঁটার মতো প্রায় চোখে পড়ে না। শ্রোণীপাখনা ও লেজপাখনা নেই। বক্ষপাখনার কাঁটার সামনের কিনারা করাতের মতো খাঁজকাটা। তাজা অবস্থায় দেহ উজ্জ্বল রুপালি-সাদা; পৃষ্ঠপাখনা ও পায়ুপাখনার পর্দা আধা-স্বচ্ছ।',
  },
  {
    slug: 'gaper', nameBn: 'গ্যাপার মাছ', nameEn: 'Gaper', scientificName: 'Champsodon capensis',
    otherNames: ['কুমির দাতি মাছ'],
    localName: 'Kumirdati machh', habitatCodes: 'M', row: 430, conservation: 'LC',
    order: 'Gerreiformes', family: 'Champsodontidae', aphiaId: 220337, portalOrder: 'Acropomatiformes', portalSlug: 'champsodon-capensisc',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক (তলদেশীয়)',
    featuresBn: 'মাথা বড়, দেহ সরু। উপরের চোয়ালের হাড় (maxilla) চোখের পেছনের কিনারা ছাড়িয়ে যায়; প্রাক্‌-চোয়ালে স্পষ্ট খাঁজ। থুতনিতে আঁশ নেই, সেখানে কালচে রঙ্গক কণা থাকে। মাথার উপরিভাগে হাড়ের খাঁজের মাঝে ৭–৮ জোড়া সমান্তরাল লম্বালম্বি সংবেদী প্যাপিলা থাকে, যা শুঁড় থেকে চোখের মাঝ পর্যন্ত বিস্তৃত। বুক সম্পূর্ণ আঁশে ঢাকা; বক্ষপাখনা ও শ্রোণীপাখনার গোড়ার মাঝে ত্রিভুজাকার আঁশের প্যাচ থাকে, যা পেছনে সরু রেখায় দুপাশ বরাবর চলে। পেটের সামনের অংশ থেকে পায়ু পর্যন্ত আঁশে ঢাকা। উপরের চোয়ালে দুই সারি ও নিচের চোয়ালে তিন সারি দাঁত।',
  },
  {
    slug: 'doublespot-grubfish', nameBn: 'ডাবলস্পট গ্রাবফিশ', nameEn: 'Doublespot grubfish', scientificName: 'Parapercis diplospilus',
    otherNames: ['বাইলা মাছ'],
    localName: 'Bailla machh', habitatCodes: 'M', row: 433, conservation: 'NE',
    order: 'Uranoscopiformes', family: 'Pinguipedidae', aphiaId: 276991, portalOrder: 'Labriformes', portalSlug: 'parapercis-diplospilus',
    portalHabitatBn: 'সেন্টমার্টিন দ্বীপের প্রবাল প্রতিবেশ', portalEnvironmentBn: 'সামুদ্রিক (প্রবাল-সংশ্লিষ্ট মাছ)',
    featuresBn: 'দেহের উপরের অংশে ৮টি গাঢ় V-আকৃতির ডোরা, যার নিচের অংশ বেশি গাঢ়। দেহের নিচের দিক বরাবর বড় গাঢ় বাদামি ছোপের একটি সারি। পিঠের আঁশের কিনারা গাঢ় বাদামি ও মাঝখানটি ফ্যাকাসে। লেজপাখনার গোড়ায় দুটি স্পষ্ট ডিম্বাকার কালো ছোপ; উপরেরটি কখনো চোখের মতো (চক্রাকার বলয়যুক্ত) দেখায়।',
  },
  {
    slug: 'tara-gajar', nameBn: 'তাঁরা গজার', nameEn: 'Stargazer', scientificName: 'Uranoscopus marmoratus',
    // পোর্টালের স্থানীয় নাম “তাঁরা গজার” (Table-I: Tara gajar); লাতিন হরফে নামটি অনুসন্ধানের সুবিধার্থে
    otherNames: ['Tara gajar'],
    localName: 'Tara gajar', habitatCodes: 'M', row: 442, conservation: 'NE',
    order: 'Uranoscopiformes', family: 'Uranoscopidae', aphiaId: 274042, portalOrder: 'Labriformes', portalSlug: 'uranoscopus-marmoratus',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ মোটাসোটা ও মাঝারি চাপা; মাথা বড় এবং উপর দিকে চ্যাপ্টা। মুখ বড়, তির্যক ও উপরের দিকে মুখ করা — স্টারগেজার মাছের বৈশিষ্ট্য। চোখ দুটি মাথার একদম উপরে, পরস্পর বেশ কাছে। চোখের পেছনে বৈদ্যুতিক অঙ্গ থাকে (আত্মরক্ষা বা শিকার অবশ করার কাজে ব্যবহৃত)। বালু বা কাদার তলদেশে মিশে থাকার উপযোগী মার্বেল-ধরনের বাদামি ও ক্রিম রঙের ছোপযুক্ত গঠন।',
  },
]

const makeRecord = (c: Candidate): Species => {
  const orderNote = c.portalOrder !== c.order
    ? ` শ্রেণিবিন্যাস: এখানে WoRMS-এর বর্গ (${c.order}) ব্যবহার করা হয়েছে; পোর্টালে বর্গ ${c.portalOrder} লেখা আছে।`
    : ''
  return {
    slug: c.slug, type: 'prani', group: 'machh', category: 'মাছ', nameBn: c.nameBn, nameEn: c.nameEn,
    scientificName: c.scientificName, otherNames: c.otherNames,
    taxonomy: { kingdom: 'Animalia', phylum: 'Chordata', class: 'Actinopterygii', order: c.order, family: c.family, genus: c.scientificName.split(' ')[0], species: c.scientificName },
    summary: `${c.nameEn} — Habib & Islam (2021) Supplementary Table-I row ${c.row}; Bangladesh marine-fish checklist entry; paper-reported global IUCN ${c.conservation}.`,
    description: `${c.nameBn} (${c.nameEn}; accepted name ${c.scientificName}) is listed in Habib & Islam's Bangladesh marine-fish checklist at row ${c.row}. Table-I scientific-name form: “${c.scientificName}”; local-name form: “${c.localName}”; habitat codes ${c.habitatCodes} (${habitatText(c.habitatCodes)}); paper-reported global IUCN category ${c.conservation}.${orderNote} পোর্টালের বৈশিষ্ট্য-বিবরণ (বাংলায় পুনর্লিখিত): ${c.featuresBn} ${ILLUSTRATION_NOTE} ${UNKNOWN_DETAIL}`,
    physical: c.featuresBn,
    identification: `পোর্টালের বিবরণে উল্লিখিত লক্ষণগুলো শনাক্তকরণে সহায়ক; নিশ্চিত শনাক্তকরণের জন্য বিশেষজ্ঞ-চাবি ব্যবহার করা উচিত — Table-I কোনো রোগনির্ণয়মূলক বিবরণ দেয় না। Use the accepted scientific name ${c.scientificName}.`,
    diet: UNKNOWN_DETAIL, behavior: UNKNOWN_DETAIL, reproduction: UNKNOWN_DETAIL,
    habitat: `Checklist habitat codes: ${c.habitatCodes} (${habitatText(c.habitatCodes)}). পোর্টাল: বাংলাদেশে ${c.portalHabitatBn}; পরিবেশ: ${c.portalEnvironmentBn}।`,
    distribution: `Bangladesh coastal/marine checklist entry; no broader range claim is made here. পোর্টাল: বাংলাদেশে ${c.portalHabitatBn}।`,
    whereToSee: `Recorded in the Bangladesh marine checklist at row ${c.row}; the row does not identify a more precise observation site.`,
    season: UNKNOWN_DETAIL, sizeOrHeight: 'Not provided in the checklist row; size not inferred.', ecologicalRole: UNKNOWN_DETAIL,
    origin: 'native', conservation: c.conservation,
    conservationBn: `Habib & Islam (2021), Supplementary Table-I row ${c.row}: বৈশ্বিক IUCN শ্রেণি ${c.conservation}। প্রবন্ধটি স্পষ্ট করে যে বাংলাদেশের সামুদ্রিক মাছের জাতীয় IUCN মূল্যায়ন তখনো হয়নি; এটি জাতীয় অবস্থার দাবি নয়।`,
    threats: UNKNOWN_DETAIL, conservationActions: 'Species-specific threats or management measures are not stated in this checklist row; none are inferred.',
    // প্রকল্পের নিজস্ব প্রতিনিধিত্বমূলক চিত্রণ — কোনো বাহ্যিক বা মুক্ত-লাইসেন্স দাবি করা ছবি নয় (ক্রেডিট: media-illustrations.ts)।
    colorTags: [], image: `/illustrations/species/${c.slug}.jpg`, dataStatus: 'partial',
    sources: [
      CHECKLIST_ROW(c.row),
      { title: `WoRMS accepted taxon: ${c.scientificName}`, url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${c.aphiaId}`, license: 'taxonomic reference' },
      PORTAL(c),
    ],
  }
}

export const ILLUSTRATED_FISH1: Species[] = CANDIDATES.map(makeRecord)
