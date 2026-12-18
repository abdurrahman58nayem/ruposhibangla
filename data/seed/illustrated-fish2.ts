import type { Species } from '@/lib/types'
import { MARINE_FISH_BD } from './sources'

/**
 * চিত্রিত মাছ — ধাপ ২ (২০২৬-১২-১০): রিয়েলস্টিক চিত্রণ
 *
 * Habib & Islam (2021) Supplementary Table-I-এর দশটি সরাসরি row (387, 402, 403, 406, 422, 431, 435, 438, 440, 441),
 * যেগুলোর ব্যবহারযোগ্য মুক্ত-লাইসেন্স (CC0 / CC BY / CC BY-SA) আধুনিক আলোকচিত্র পাওয়া যায়নি। প্রতিটির ছবি প্রকল্পের নিজস্ব
 * **রিয়েলস্টিক চিত্রণ** (`public/illustrations/species-realistic/<slug>.jpg`, AI-সহায়তায় তৈরি) —
 * আসল আলোকচিত্রের মতো দেখতে হলেও এগুলো কোনো প্রকৃত আলোকচিত্র বা নির্দিষ্ট নমুনার ছবি নয়।
 * সাইটে তাই কার্ডে “AI-চিত্রণ · প্রকৃত ছবি নয়” ব্যাজ ও পাতায় স্পষ্ট নোট দেখানো হয়।
 *
 * নির্বাচনের ভিত্তি (২০২৬-১২-১০ যাচাই):
 *  - docs/BIODIVERSITY-AUDIT.md: ৪০২, ৪০৩, ৪০৬, ৪৩১, ৪৩৮, ৪৪০, ৪৪১ ছবির কারণেই বাদ (exact-taxon ছবি অপ্রাপ্য /
 *    ঐতিহাসিক প্লেট / অপর্যাপ্ত রেজোলিউশন); ৩৮৭-ও অপর্যাপ্ত রেজোলিউশনের কারণে বাদ; ৪২২ ও ৪৩৫-এর জন্য অডিটে
 *    কোনো কারণ লেখা নেই — এই ধাপে যাচাই করা হয়েছে;
 *  - iNaturalist (research-grade + CC0/BY/BY-SA ছবি): নয় প্রজাতিতেই ০টি; *Uraspis uraspis*-এ ৪টি ফলাফল এসেছে,
 *    কিন্তু চারটিই *U. helvola* হিসেবে শনাক্ত — exact taxon নয়;
 *  - Wikimedia Commons: ৪০২, ৪৩৮, ৪৪০ — কোনো ছবি নেই; ৪০৩, ৪০৬, ৪৩৫, ৪৪১ — শুধু ঐতিহাসিক প্লেট/ছাপচিত্র;
 *    ৪২২ — সরকারি-ডোমেইন অঙ্কন (FishBase-এর R. N. Cada-র আঁকা, আলোকচিত্র নয়) ও ঐতিহাসিক ছাপচিত্র;
 *    ৪৩১ — ১৪০×৯৩ px-এর ক্ষুদ্র ছবি (CC BY 3.0, ব্যবহারের অযোগ্য);
 *  - পোর্টাল / GBIF / Fishes of Australia / FishBase-এর ছবিগুলো মুক্ত লাইসেন্সে নয় (CC BY-NC /
 *    “Usage Conditions Apply” / প্রকাশনার স্বত্ব) — কোনোটিই ব্যবহার করা হয়নি;
 *  - WoRMS-এ প্রতিটি নাম accepted (বর্গ ও গোত্র WoRMS থেকে)।
 *
 * row 387 *Uraspis uraspis* সম্পর্কে বিশেষ নোট: Commons-এ “Uraspis uraspis 2.JPG” (Kare Kare, ৭৮৪×৪৫২, CC BY-SA 3.0)
 * ও “Uraspis uraspis.jpg” (৩২৪×১৩৭) আছে। বড়টি ক্যাটালগের গৃহীত আলোকচিত্রগুলোর (≈১,৩০০×৯০০) তুলনায় ছোট, মাছটি হাতে
 * ধরা ও লেজ কাটা, এবং এই পরিবেশে মূল ফাইলটি ডাউনলোড করা যায়নি (কেবল ২৫০ px-এর থাম্বনেইল দেখা গেছে)। তাই এখানে
 * AI-চিত্রণ রাখা হয়েছে; মূল ফাইলটি পাওয়া গেলে আসল আলোকচিত্রটি দিয়ে বদলে ফেলা উচিত (docs/BIODIVERSITY-AUDIT.md §49)।
 *
 * তথ্যের উৎস: Table-I (row, বৈজ্ঞানিক নামের রূপ, স্থানীয় নাম, habitat codes, IUCN) এবং পোর্টালের বৈশিষ্ট্য-বিবরণ
 * (বাংলায় পুনর্লিখিত); *Bembrops caudimacula*-র পোর্টালে কোনো পাতা নেই, তাই সেটির বৈশিষ্ট্য FishBase থেকে নেওয়া।
 * পোর্টালের বর্গ WoRMS-এর চেয়ে আলাদা হলে description-এ তা উল্লেখ করা হয়েছে।
 */

type Candidate = {
  slug: string; nameBn: string; nameEn: string; scientificName: string
  /** পোর্টালে প্রদত্ত বাংলা স্থানীয় নাম এবং Table-I-এর local-name কলাম (লাতিন হরফে) */
  otherNames: string[]
  /** Table-I-তে যেভাবে বৈজ্ঞানিক নামটি ছাপা হয়েছে (কর্তৃপক্ষসহ) */
  checklistName: string
  /** Table-I-তে যেভাবে ইংরেজি নামটি ছাপা হয়েছে */
  checklistNameEn: string
  /** Table-I-এর local-name কলাম (লাতিন হরফে) */
  localName: string; habitatCodes: string; row: number
  conservation: 'LC' | 'NE'
  /** WoRMS-এর বর্গ ও গোত্র */
  order: string; family: string; aphiaId: number
  /** পোর্টালে লেখা বর্গ (পোর্টালে পাতা না থাকলে undefined) */
  portalOrder?: string
  /** পোর্টালের পাতা না থাকলে undefined */
  portalSlug?: string
  /** পোর্টালের “Habitat & Distribution in Bangladesh” */
  portalHabitatBn?: string
  /** পোর্টালের “Environment” */
  portalEnvironmentBn?: string
  /** বৈশিষ্ট্য-বিবরণ (পোর্টাল, অথবা পোর্টালে পাতা না থাকলে FishBase), বাংলায় পুনর্লিখিত */
  featuresBn: string
  /** পোর্টালে পাতা না থাকলে FishBase-এর আবাসস্থল-তথ্য */
  fishbaseHabitatBn?: string
  /** পোর্টালে পাতা না থাকলে FishBase-এর বিস্তৃতি-তথ্য */
  fishbaseRangeBn?: string
  /** Table-I বা উৎসের কোনো সীমাবদ্ধতা/ভুল সম্পর্কে সংক্ষিপ্ত নোট */
  extraNote?: string
  /** চেকলিস্টের বাইরে উৎসে পাওয়া আকার */
  sizeBn?: string
  /** পোর্টালের IUCN বিভাগ চেকলিস্টের চেয়ে আলাদা হলে */
  iucnDiscrepancyBn?: string
}

const CHECKLIST_ROW = (row: number) => ({ ...MARINE_FISH_BD, title: `Habib & Islam (2021) Supplementary Table-I — direct checklist match, row ${row}` })
const PORTAL = (c: Candidate) => ({
  title: `Marine Biodiversity Portal of Bangladesh — ${c.scientificName} (বৈশিষ্ট্য-বিবরণ ও বাংলা নাম; কোনো ছবি ব্যবহৃত হয়নি)`,
  url: `https://marinebiodiversity.org.bd/species/${c.portalSlug}/`,
  license: 'portal content — cited',
})
const FISHBASE = (c: Candidate) => ({
  title: `FishBase — ${c.scientificName} (সংক্ষিপ্ত বিবরণ, আবাসস্থল ও সাধারণ নাম; কোনো ছবি ব্যবহৃত হয়নি)`,
  url: `https://www.fishbase.se/summary/${c.scientificName.replace(' ', '-')}.html`,
  license: 'FishBase content — cited',
})
const HABITAT_LABEL: Record<string, string> = { M: 'marine', B: 'brackish water', F: 'freshwater', R: 'reef-associated', S: 'Sundarbans mangrove' }
const habitatText = (codes: string) => codes.split(',').map((code) => { const key = code.trim(); return `${key} = ${HABITAT_LABEL[key] ?? 'unmapped'}` }).join('; ')
const UNKNOWN_DETAIL = 'Habib & Islam (2021) Table-I does not provide this species-specific detail; it has not been inferred.'
const ILLUSTRATION_NOTE = 'এই রেকর্ডের ছবিটি প্রকল্পের নিজস্ব রিয়েলস্টিক চিত্রণ (AI-সহায়তায় তৈরি) — আসল ছবির মতো দেখতে হলেও এটি কোনো প্রকৃত আলোকচিত্র বা নির্দিষ্ট নমুনার ছবি নয়।'

const CANDIDATES: Candidate[] = [
  {
    slug: 'whitemouth-jack', nameBn: 'সাদামুখ চাঁন্দা', nameEn: 'Whitemouth jack', scientificName: 'Uraspis uraspis',
    // “সাদামুখ চাঁন্দা” পোর্টালের বাংলা নাম; “Chanda” Table-I-এর স্থানীয় নাম
    otherNames: ['Sadamukh chanda', 'Chanda'],
    checklistName: 'Uraspis uraspis (Günther, 1860)', checklistNameEn: 'Whitemouth jack',
    localName: 'Chanda', habitatCodes: 'M', row: 387, conservation: 'LC',
    order: 'Carangiformes', family: 'Carangidae', aphiaId: 218448, portalOrder: 'Carangiformes', portalSlug: 'uraspis-uraspis',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'জিহ্বা এবং মুখের ছাদ ও তলদেশ সাদা বা ক্রিম-রঙের, মুখের বাকি অংশ নীল-কালো। পার্শ্বরেখার বাঁকানো অংশে ৬১–৮২টি আঁশ। দেহ ও মাথা পিঠের দিকে ধূসর থেকে কালো, পেটের দিকে ধূসর বা ফ্যাকাসে ধূসর। কিশোর মাছে এবং কখনো কখনো পূর্ণবয়স্ক মাছেও ছয়টি ধূসর বা নীল-কালো ডোরা থাকে। লেজপাখনা ফ্যাকাসে থেকে ধূসর, পেছনের কিনারা ধূসর।',
    extraNote: 'Wikimedia Commons-এ এই প্রজাতির আসল আলোকচিত্র আছে (“Uraspis uraspis 2.JPG”, Kare Kare, ৭৮৪×৪৫২, CC BY-SA 3.0), কিন্তু তা ক্যাটালগের গৃহীত আলোকচিত্রগুলোর তুলনায় ছোট, মাছটি হাতে ধরা ও লেজ কাটা, এবং এই পরিবেশে মূল ফাইলটি ডাউনলোড করা যায়নি — তাই এখানে প্রকল্পের AI-চিত্রণ ব্যবহার করা হয়েছে; মূল ফাইলটি পাওয়া গেলে আসল আলোকচিত্রটি দিয়ে বদলে ফেলা উচিত।',
  },
  {
    slug: 'profundus-dragonet', nameBn: 'প্রফান্ডাস ড্রাগনেট', nameEn: 'Dragonet', scientificName: 'Callionymus profundus',
    // পোর্টালে বাংলা নাম নেই (“Not Known”); “প্রফান্ডাস ড্রাগনেট” নামটি প্রজাতি-নাম থেকে প্রকল্পের দেওয়া
    otherNames: ['Dragonet machh'],
    checklistName: 'Callionymus profundus Fricke & Golani, 2013', checklistNameEn: 'Dragonet',
    localName: 'Dragonet machh', habitatCodes: 'M', row: 402, conservation: 'NE',
    order: 'Callionymiformes', family: 'Callionymidae', aphiaId: 1007186, portalOrder: 'Syngnathiformes', portalSlug: 'callionymus-profundus',
    portalHabitatBn: 'সেন্টমার্টিন দ্বীপের আশপাশ', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ লম্বা ও চ্যাপ্টা, মাথা নিচু এবং চোখ বড়; চোখের মাঝের দূরত্ব খুব কম। প্রথম পৃষ্ঠপাখনা দ্বিতীয়টির চেয়ে সামান্য উঁচু, এতে সূতার মতো লম্বা রশ্মি নেই এবং পর্দাগুলো মাঝারি কাটা। দ্বিতীয় পৃষ্ঠপাখনার শেষপ্রান্ত সোজা, রশ্মিগুলো অশাখিত; শেষ রশ্মিটির গোড়া দ্বিখণ্ডিত এবং পেছনের শাখাটি সামান্য লম্বা। মাথা ও দেহ বেইজ রঙের, পেটের দিক সাদা; বুকে গাঢ় ধূসর রঙ্গক থাকে; পিঠে অনিয়মিতভাবে সাজানো গাঢ় ধূসর, সাদা ও কমলা ছোপ থাকে। তুণ্ডে গাঢ় ধূসর রঙ্গক-ছোপ এবং চোখের উপরের দিকেও গাঢ় ধূসর ছোপ থাকে; কানকোয় ছোট গাঢ় ধূসর, সাদা ও কমলা ছোপ দেখা যায়।',
  },
  {
    slug: 'arrow-dragonet', nameBn: 'অ্যারো ড্রাগনেট', nameEn: 'Arrow dragonet', scientificName: 'Callionymus sagitta',
    otherNames: ['ছোট ড্রাগন বাইলা', 'Dragonet machh'],
    checklistName: 'Callionymus sagitta Pallas, 1770', checklistNameEn: 'Arrow dragonet',
    localName: 'Dragonet machh', habitatCodes: 'M, B', row: 403, conservation: 'LC',
    order: 'Callionymiformes', family: 'Callionymidae', aphiaId: 219775, portalOrder: 'Syngnathiformes', portalSlug: 'callionymus-sagitta',
    portalHabitatBn: 'সুন্দরবন ম্যানগ্রোভ এলাকা', portalEnvironmentBn: 'সামুদ্রিক ও ঈষৎলোনা',
    featuresBn: 'দেহ লম্বা ও মাঝারি চ্যাপ্টা। কানকোয় আলগা চামড়ার ভাঁজ নেই। উপরের চোয়াল প্রসারণযোগ্য, এর পেছনের প্রান্ত চোখের সামনের কিনারা পর্যন্ত পৌঁছায় না। প্রাক্‌-কানকো কাঁটার মূল অগ্রভাগ সামান্য উপরে বাঁকানো এবং উপরের কিনারায় পাঁচটি সামান্য পেছনে-বাঁকানো অগ্রভাগ আছে। কানকো ও উপ-কানকো কাঁটাহীন; প্রথম পৃষ্ঠপাখনার প্রথম কাঁটা সূতার মতো লম্বা নয়। প্রথম পৃষ্ঠপাখনা নমনীয় কাঁটায় গঠিত এবং দ্বিতীয় পৃষ্ঠপাখনার প্রথম রশ্মি প্রথম পৃষ্ঠপাখনার প্রথম কাঁটার চেয়ে বড়। প্রথম পৃষ্ঠপাখনায় ৪টি কাঁটা, দ্বিতীয় পৃষ্ঠপাখনায় ৯টি রশ্মি, বক্ষপাখনায় ১৬টি নরম রশ্মি, শ্রোণীপাখনায় ৫টি ও পায়ুপাখনায় ৮টি নরম রশ্মি। লেজপাখনার রশ্মি বেশিরভাগ শাখিত, শেষপ্রান্ত উত্তল এবং লম্বা নয়। পার্শ্বরেখা সরল। মাথা ও দেহ বালু-হলুদ রঙের, অসংখ্য ছোট সাদা ছোপে ঢাকা; প্রথম পৃষ্ঠপাখনা সম্পূর্ণ কালো; পেটের দিক সাদাটে।',
  },
  {
    slug: 'smallhead-hairtail', nameBn: 'ছোটমাথা ছুরি', nameEn: 'Smallhead hairtail', scientificName: 'Eupleurogrammus muticus',
    otherNames: ['ছুরি', 'বড় ছুরি', 'Churi'],
    checklistName: 'Eupleurogrammus muticus (Gray, 1831)', checklistNameEn: 'Smallhead hairtail',
    localName: 'Churi', habitatCodes: 'M, B, S', row: 406, conservation: 'NE',
    order: 'Scombriformes', family: 'Trichiuridae', aphiaId: 280752, portalOrder: 'Scombriformes', portalSlug: 'eupleurogrammus-muticus',
    portalHabitatBn: 'সুন্দরবন ম্যানগ্রোভ এলাকা', portalEnvironmentBn: 'সামুদ্রিক ও ঈষৎলোনা',
    featuresBn: 'দেহ অত্যন্ত লম্বা, চাপা এবং শেষে সূচালো হয়ে শেষ হয়। পৃষ্ঠপাখনায় ১৪৫টি রশ্মি, দ্বিতীয় পৃষ্ঠপাখনা নেই; বক্ষপাখনায় ১২টি রশ্মি। পায়ুপাখনা ত্বকের নিচে লুকানো ক্ষুদ্র কাঁটায় পরিণত; লেজপাখনা নেই; শ্রোণীপাখনা আছে কিন্তু আঁশের মতো ক্ষুদ্র। কানকোর পেছনের কিনারা গোল। পার্শ্বরেখা দেহের মাঝ বরাবর প্রায় সোজা, কখনো পেটের দিকে সামান্য কাছে। আঁশ অতি ক্ষুদ্র। দেহের রঙ ইস্পাত-নীল, ধাতব দ্যুতিযুক্ত; মৃত্যুর পর রুপালি-ধূসর হয়ে যায়।',
  },
  {
    slug: 'streaked-seerfish', nameBn: 'স্ট্রিকড সিয়ারফিশ', nameEn: 'Streaked seerfish', scientificName: 'Scomberomorus lineolatus',
    // পোর্টালে বাংলা নাম নেই (“Not Known”); “স্ট্রিকড সিয়ারফিশ” নামটি পোর্টালের ইংরেজি নাম থেকে প্রকল্পের দেওয়া;
    // “Maitta” Table-I-এর স্থানীয় নাম (লাতিন বানানই রাখা হয়েছে): বাংলা লিপ্যন্তর “মাইট্টা” বাদ, কারণ
    // একই বানান “বোম মাইট্টা” (Kawakawa, Euthynnus affinis)-র প্রচলিত নামের অংশ — সার্চ ও এআই উত্তরে বিভ্রান্তি হতো
    otherNames: ['Maitta'],
    checklistName: 'Scomberomorus lineolatus (Cuvier, 1829)', checklistNameEn: 'Seer fish',
    localName: 'Maitta', habitatCodes: 'M, S', row: 422, conservation: 'LC',
    order: 'Scombriformes', family: 'Scombridae', aphiaId: 273814, portalOrder: 'Scombriformes', portalSlug: 'scomberomorus-lineolatus',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ লম্বা ও অত্যন্ত চাপা। পার্শ্বরেখা দ্বিতীয় পৃষ্ঠপাখনার পেছনের ক্ষুদ্র পাখনার (finlet) ঠিক নিচ পর্যন্ত প্রায় সোজা থাকে, তারপর লেজের বোঁটার কিলের দিকে সামান্য নিচে বাঁকে। পিঠ নীল-ধূসর, দুপাশ রুপালি-সাদা। দেহের উপরের অংশে অনিয়মিত, আনুভূমিক, সরু কালো রেখার নকশা থাকে, যা নিচের দিকে কখনো ছোপে ভেঙে যেতে পারে।',
    extraNote: 'Table-I-তে ইংরেজি নাম “Seer fish”; পোর্টালে “Streaked seerfish” — এখানে পোর্টালের রূপটি ব্যবহার করা হয়েছে।',
  },
  {
    slug: 'whitespot-sandsmelt', nameBn: 'সাদাফোঁটা বাইলা মাছ', nameEn: 'Whitespot sandsmelt', scientificName: 'Parapercis alboguttata',
    otherNames: ['Bailla machh'],
    checklistName: 'Parapercis alboguttata (Günther, 1872)', checklistNameEn: 'Whitespot sandsmelt',
    localName: 'Bailla machh', habitatCodes: 'M', row: 431, conservation: 'LC',
    order: 'Uranoscopiformes', family: 'Pinguipedidae', aphiaId: 219153, portalOrder: 'Labriformes', portalSlug: 'parapercis-alboguttata',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ চোঙের মতো গোলাকার; নিচের চোয়ালের সামনের অংশে তিন জোড়া কুকুর-দাঁত। তৃতীয় পৃষ্ঠপাখনা-কাঁটা সবচেয়ে লম্বা; কাঁটাযুক্ত পৃষ্ঠপাখনা পর্দার সাহায্যে প্রথম নরম রশ্মির কাছে গোড়ার দিকে যুক্ত থাকে। বক্ষপাখনায় ১৭–১৯টি রশ্মি, পার্শ্বরেখায় ৫৮–৬২টি আঁশ; তালুতে দাঁত নেই। দেহ পিঠের দিকে হালকা লাল, পেটের দিকে সাদা; দেহে লম্বালম্বি সারিতে অস্পষ্ট হালকা লাল ছোপ থাকে, যা লেজপাখনার গোড়ায় দুটি স্পষ্ট গাঢ় লাল ছোপে শেষ হয়। তুণ্ড হালকা নীল, তাতে তির্যক হলুদ রেখা আছে।',
    iucnDiscrepancyBn: 'পোর্টালে অবশ্য IUCN বিভাগ “Not Evaluated” দেখানো আছে — দুটি উৎসে পার্থক্য রয়েছে।',
  },
  {
    slug: 'tailspot-duckbill', nameBn: 'চেপ্টা বাইলা', nameEn: 'Tailspot duckbill', scientificName: 'Bembrops caudimacula',
    // পোর্টালে পাতা নেই; “চেপ্টা বাইলা” নামটি Table-I-এর স্থানীয় নাম “Chepta bailla”-র বাংলা রূপ
    otherNames: ['Chepta bailla'],
    checklistName: 'Bembrops caudimacula Steindachner, 1876', checklistNameEn: 'Green humphead parrotfish',
    localName: 'Chepta bailla', habitatCodes: 'M', row: 435, conservation: 'NE',
    order: 'Perciformes', family: 'Bembropidae', aphiaId: 219141,
    featuresBn: 'দেহ লম্বা। প্রথম পৃষ্ঠপাখনায় ৬টি কাঁটা, দ্বিতীয় পৃষ্ঠপাখনায় ১৪–১৫টি নরম রশ্মি, পায়ুপাখনায় ১৬টি নরম রশ্মি। প্রথম পৃষ্ঠপাখনার সামনের অংশ গাঢ়। সাধারণত পার্শ্বরেখা ও পায়ুপাখনার শুরুর মাঝে ৬ সারি আঁশ থাকে। প্রজাতির নামটি এসেছে লাতিন cauda (লেজ) ও macula (ছোপ) থেকে — লেজপাখনার গাঢ় ছোপটি বোঝাতে।',
    fishbaseHabitatBn: 'FishBase: সামুদ্রিক, গভীর সমুদ্রের তলদেশবাসী (bathydemersal); ১৮৬–৫০০ মিটার গভীরতা।',
    fishbaseRangeBn: 'FishBase-এর বিস্তৃতি: ইন্দো-পশ্চিম প্রশান্ত মহাসাগর (জাপান ও কোরিয়া থেকে বোর্নিও ও উত্তর-পূর্ব অস্ট্রেলিয়া, পশ্চিমে আন্দামান সাগর, ভারত মহাসাগর ও অ্যাডেন উপসাগর) এবং পূর্ব আটলান্টিকে গিনি উপসাগর; FishBase-এ বাংলাদেশের উল্লেখ নেই — বাংলাদেশের তথ্যটি কেবল Table-I row 435 থেকে।',
    extraNote: 'Table-I-তে এই row-এর ইংরেজি নাম “Green humphead parrotfish” লেখা আছে, যা row 453-এর Bolbometopon muricatum-এর নাম — সম্ভবত কপি-ভুল; এখানে FishBase-এর সাধারণ নাম “Tailspot duckbill” ব্যবহার করা হয়েছে। Table-I-তে গোত্র Percophidae, WoRMS-এ Bembropidae। পোর্টালে এই প্রজাতির কোনো পাতা নেই।',
    sizeBn: 'সর্বোচ্চ দৈর্ঘ্য ২৪.১ সেমি (FishBase); চেকলিস্টের row-তে আকার দেওয়া নেই।',
  },
  {
    slug: 'two-spined-yellowtail-stargazer', nameBn: 'সোনালী তারামুখী', nameEn: 'Two-spined yellow-tail stargazer', scientificName: 'Uranoscopus cognatus',
    otherNames: ['তাঁরা গজার', 'হলুদলেজা তারাচোখ', 'Tara gajar'],
    checklistName: 'Uranoscopus cognatus Cantor, 1849', checklistNameEn: 'Two Spined Yellowtail Stargazer',
    localName: 'Tara gajar', habitatCodes: 'M, S', row: 438, conservation: 'NE',
    order: 'Uranoscopiformes', family: 'Uranoscopidae', aphiaId: 274034, portalOrder: 'Labriformes', portalSlug: 'uranoscopus-cognatus',
    portalHabitatBn: 'সুন্দরবন ম্যানগ্রোভ এলাকা', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'কানকোর উপরের কিনারা পেছনের দিকে নেমে যায়। সুপ্রাক্লেইথ্রামে উপরের দিকে মাত্র একটি কাঁটা। দুটি নাসিকা-কপাটই লম্বা ও নলাকার। দুটি বেসিপ্টেরিজিয়াল প্রসেস আছে এবং চোখে একটি ছোট কালো স্পর্শক (cirrus) থাকে। নিচের চোয়ালের ভেতরের শ্বাস-কপাটে সুতার মতো ফ্যাকাসে সংযোজন থাকে। রঙের দিক থেকে দেহের উপরের অংশ বাদামি, তাতে গাঢ় বাদামির সূক্ষ্ম ছোপ ও বিন্দু রয়েছে; বক্ষপাখনা ও লেজপাখনা কমলা বা হলুদাভ-বাদামি।',
  },
  {
    slug: 'fuscomaculatus-stargazer', nameBn: 'ফুসকোম্যাকুলেটাস স্টারগেজার', nameEn: 'Stargazer', scientificName: 'Uranoscopus fuscomaculatus',
    // “সাগর বাইলা” পোর্টালের বাংলা নাম (Table-I: Sagor bailla); প্রধান নামটি প্রজাতি-নাম থেকে প্রকল্পের দেওয়া,
    // কারণ “সাগর বাইল্লা” ইতিমধ্যে Uranoscopus dollfusi-র রেকর্ডে ব্যবহৃত
    otherNames: ['সাগর বাইলা', 'Sagor bailla'],
    checklistName: 'Uranoscopus fuscomaculatus Kner, 1868', checklistNameEn: 'Stargazer',
    localName: 'Sagor bailla', habitatCodes: 'M', row: 440, conservation: 'NE',
    order: 'Uranoscopiformes', family: 'Uranoscopidae', aphiaId: 274038, portalOrder: 'Labriformes', portalSlug: 'uranoscopus-fuscomaculatus',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ লম্বা এবং পিঠ-পেট বরাবর চ্যাপ্টা — বালু বা কাদায় লুকিয়ে থাকার উপযোগী। মাথা বড়, চওড়া ও উপরের দিকে মুখ করা; চোখ মাথার উপরে। মুখ বড়, প্রায় খাড়া, ঠোঁট ঝালরযুক্ত; ক্লেইথ্রাম ও কানকোয় বিষাক্ত কাঁটা আছে। ত্বকে আঁশ নেই বা প্রায় নেই, প্রায়ই শ্লেষ্মায় ঢাকা। দেহ বাদামি, তাতে গাঢ় ছোপ বা কালচে বিন্দু রয়েছে। Uranoscopus গণের কিছু প্রজাতিতে চোখের পেছনে বৈদ্যুতিক অঙ্গ থাকে, যা U. fuscomaculatus-এও সম্ভবত কার্যকর।',
  },
  {
    slug: 'guttatus-stargazer', nameBn: 'ফোটন মাছ', nameEn: 'Stargazer', scientificName: 'Uranoscopus guttatus',
    otherNames: ['তাঁরা গজার', 'Tara gajar'],
    checklistName: 'Uranoscopus guttatus Cuvier, 1829', checklistNameEn: "Dollfus' Stargrazer",
    localName: 'Tara gajar', habitatCodes: 'M, S', row: 441, conservation: 'NE',
    order: 'Uranoscopiformes', family: 'Uranoscopidae', aphiaId: 274039, portalOrder: 'Labriformes', portalSlug: 'uranoscopus-guttatus',
    portalHabitatBn: 'বাংলাদেশের উপকূলীয় অঞ্চল', portalEnvironmentBn: 'সামুদ্রিক',
    featuresBn: 'দেহ লম্বা, পেছনের দিকে কিছুটা চাপা; মাথা বড় ও উপর দিকে চ্যাপ্টা। চোখ মাথার উপরে। মুখ বড় ও উপরের দিকে মুখ করা, নিচের চোয়াল প্রসারণযোগ্য। কানকোর পেছনে একটি বিষাক্ত কাঁটা আছে। কিছু প্রজাতিতে — যার মধ্যে U. guttatus-ও আছে — চোখের পেছনে বৈদ্যুতিক অঙ্গ থাকে। সাধারণত ধূসর থেকে বাদামি রঙের, গাঢ় বা ফ্যাকাসে ছোপযুক্ত — বালু বা কাদার তলদেশে মিশে থাকার উপযোগী ছদ্মবেশী নকশা।',
    extraNote: 'Table-I-তে এই row-এর ইংরেজি নাম “Dollfus\' Stargrazer” লেখা আছে, যা row 439-এর Uranoscopus dollfusi-র নাম — সম্ভবত কপি-ভুল; পোর্টালের নাম “Stargrazer”, এখানে বানান সংশোধন করে “Stargazer” ব্যবহার করা হয়েছে।',
  },
]

const makeRecord = (c: Candidate): Species => {
  const orderNote = c.portalOrder && c.portalOrder !== c.order
    ? ` শ্রেণিবিন্যাস: এখানে WoRMS-এর বর্গ (${c.order}) ব্যবহার করা হয়েছে; পোর্টালে বর্গ ${c.portalOrder} লেখা আছে।`
    : ''
  const featureSource = c.portalSlug ? 'পোর্টালের বৈশিষ্ট্য-বিবরণ (বাংলায় পুনর্লিখিত)' : 'FishBase-এর সংক্ষিপ্ত বিবরণ (বাংলায় পুনর্লিখিত)'
  const portalHabitat = c.portalSlug ? ` পোর্টাল: বাংলাদেশে ${c.portalHabitatBn}; পরিবেশ: ${c.portalEnvironmentBn}।` : ' পোর্টালে এই প্রজাতির কোনো পাতা নেই।'
  const portalDistribution = c.portalSlug ? ` পোর্টাল: বাংলাদেশে ${c.portalHabitatBn}।` : ''
  return {
    slug: c.slug, type: 'prani', group: 'machh', category: 'মাছ', nameBn: c.nameBn, nameEn: c.nameEn,
    scientificName: c.scientificName, otherNames: c.otherNames,
    taxonomy: { kingdom: 'Animalia', phylum: 'Chordata', class: 'Actinopterygii', order: c.order, family: c.family, genus: c.scientificName.split(' ')[0], species: c.scientificName },
    summary: `${c.nameEn} — Habib & Islam (2021) Supplementary Table-I row ${c.row}; Bangladesh marine-fish checklist entry; paper-reported global IUCN ${c.conservation}.`,
    description: `${c.nameBn} (${c.nameEn}; accepted name ${c.scientificName}) is listed in Habib & Islam's Bangladesh marine-fish checklist at row ${c.row}. Table-I scientific-name form: “${c.checklistName}”; English-name form: “${c.checklistNameEn}”; local-name form: “${c.localName}”; habitat codes ${c.habitatCodes} (${habitatText(c.habitatCodes)}); paper-reported global IUCN category ${c.conservation}.${orderNote} ${featureSource}: ${c.featuresBn}${c.extraNote ? ` ${c.extraNote}` : ''} ${ILLUSTRATION_NOTE} ${UNKNOWN_DETAIL}`,
    physical: c.featuresBn,
    identification: `উৎসের বিবরণে উল্লিখিত লক্ষণগুলো শনাক্তকরণে সহায়ক; নিশ্চিত শনাক্তকরণের জন্য বিশেষজ্ঞ-চাবি ব্যবহার করা উচিত — Table-I কোনো রোগনির্ণয়মূলক বিবরণ দেয় না। Use the accepted scientific name ${c.scientificName}.`,
    diet: UNKNOWN_DETAIL, behavior: UNKNOWN_DETAIL, reproduction: UNKNOWN_DETAIL,
    habitat: `Checklist habitat codes: ${c.habitatCodes} (${habitatText(c.habitatCodes)}).${portalHabitat}${c.fishbaseHabitatBn ? ` ${c.fishbaseHabitatBn}` : ''}`,
    distribution: `Bangladesh coastal/marine checklist entry; no broader range claim is made here.${portalDistribution}${c.fishbaseRangeBn ? ` ${c.fishbaseRangeBn}` : ''}`,
    whereToSee: `Recorded in the Bangladesh marine checklist at row ${c.row}; the row does not identify a more precise observation site.`,
    season: UNKNOWN_DETAIL, sizeOrHeight: c.sizeBn || 'Not provided in the checklist row; size not inferred.', ecologicalRole: UNKNOWN_DETAIL,
    origin: 'native', conservation: c.conservation,
    conservationBn: `Habib & Islam (2021), Supplementary Table-I row ${c.row}: বৈশ্বিক IUCN শ্রেণি ${c.conservation}। প্রবন্ধটি স্পষ্ট করে যে বাংলাদেশের সামুদ্রিক মাছের জাতীয় IUCN মূল্যায়ন তখনো হয়নি; এটি জাতীয় অবস্থার দাবি নয়।${c.iucnDiscrepancyBn ? ` ${c.iucnDiscrepancyBn}` : ''}`,
    threats: UNKNOWN_DETAIL, conservationActions: 'Species-specific threats or management measures are not stated in this checklist row; none are inferred.',
    // প্রকল্পের নিজস্ব রিয়েলস্টিক চিত্রণ — প্রকৃত আলোকচিত্র নয় (ক্রেডিট: media-illustrations.ts)।
    colorTags: [], image: `/illustrations/species-realistic/${c.slug}.jpg`, dataStatus: 'partial',
    sources: [
      CHECKLIST_ROW(c.row),
      { title: `WoRMS accepted taxon: ${c.scientificName}`, url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${c.aphiaId}`, license: 'taxonomic reference' },
      ...(c.portalSlug ? [PORTAL(c)] : [FISHBASE(c)]),
    ],
  }
}

export const ILLUSTRATED_FISH2: Species[] = CANDIDATES.map(makeRecord)
