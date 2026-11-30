import type { Species } from '@/lib/types'
import { MARINE_FISH_BD } from './sources'

/**
 * Marine-fish batch 29 — Siganidae (5) + Nemipteridae (1) + Acanthuridae (2) +
 * Gerreidae (1) + Mullidae (1) + Sillaginidae (1) + Ephippidae (1) +
 * Pleuronectiformes (2) + Clupeiformes (1) = 15 records.
 *
 * বাংলাদেশ-উপস্থিতি-প্রমাণ: Habib & Islam (2021) সামুদ্রিক-মাছ চেকলিস্ট
 * (সাধারণ সূত্র) + Marine Biodiversity Portal of Bangladesh-এর প্রজাতি-পাতা
 * (১৫টির প্রত্যেকটিরই পোর্টাল-পাতা আছে — বাংলা স্থানীয় নাম ও দেশে বিস্তৃতি সেখান থেকে)।
 * Table-I row-নম্বর দাবি করা হয়নি (আগের ব্যাচগুলোর মতো একই কারণ)।
 *
 * ট্যাক্সন: WoRMS (FishBase ২০২৬) অনুসারে অর্ডার ও পরিবার — Siganidae-র ক্ষেত্রে
 * `Eupercaria incertae sedis1`, Sillaginidae-র ক্ষেত্রে `Moroniformes`; বাকিরা
 * নিজ নিজ অর্ডারে। প্রতিটির AphiaID + GBIF usageKey; IUCN শ্রেণি GBIF
 * `species/{key}/iucnRedListCategory` ও IUCN assessment DOI — দুই উৎসে মিলিয়ে।
 */

type Candidate = {
  slug: string; nameBn: string; nameEn: string; scientificName: string
  localName: string; localNamesBangla: string[]; habitatText: string; environment: string
  portalSlug: string; wikipedia?: string
  conservation: 'LC' | 'NE' | 'DD' | 'NT' | 'VU' | 'EN' | 'CR'
  order: string; family: string; aphiaId: number; gbifKey: number
  venomy?: boolean
  commonsFile: string; uploadPath: string; credit: string
  license: string; licenseUrl?: string; width: number; height: number; note: string
  description: string; identification: string; sizeOrHeight: string
  iucnUrl: string
}

const COMMONS = (file: string) => ({ title: 'Wikimedia Commons file page', url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`, license: 'Wikimedia Commons' })
const PORTAL = (slug: string) => ({ title: 'Marine Biodiversity Portal of Bangladesh — প্রজাতি-পাতা (বাংলাদেশে বিস্তৃতি ও স্থানীয় নাম)', url: `https://marinebiodiversity.org.bd/species/${slug}/`, license: 'প্রকাশিত সূত্র' })
const WIKI = (name: string) => ({ title: `Wikipedia — ${name}`, url: `https://en.wikipedia.org/wiki/${name.replace(/ /g, '_')}`, license: 'CC BY-SA' })
const GBIF_TAXON = (key: number) => ({ title: 'GBIF Backbone Taxonomy — গৃহীত ট্যাক্সন (IUCN শ্রেণি-সহ)', url: `https://www.gbif.org/species/${key}`, license: 'CC BY 4.0' })
const UNKNOWN_DETAIL = 'এই নির্দিষ্ট তথ্যটি ব্যবহৃত সূত্রে প্রজাতি-ভিত্তিকভাবে দেওয়া নেই; অনুমান করা হয়নি।'
const VENOM_NOTE = 'সতর্কতা: এই পরিবারের প্রজাতিদের পৃষ্ঠ/শ্রোণী পাখনার কাঁটায় বিষ-গ্রন্থি থাকে — জীবিত মাছ হাতে ধরার সময় গুরুতর ব্যথা ও ফোলা হতে পারে।'

const CANDIDATES: Candidate[] = [
  {
    slug: 'white-spotted-spinefoot', nameBn: 'সাদা ফোঁটা বিশকাটালি', nameEn: 'White-spotted spinefoot', scientificName: 'Siganus canaliculatus',
    localName: 'Shada phot bishkatali / Swet khorgosh / Bishkatali / Mousumi mach', localNamesBangla: ['সাদাফোঁট বিশকাটালি', 'শ্বেত খরগোশ', 'বিশকাটালি', 'মৌসুমি মাছ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, সমুদ্রঘাসের বিছানা ও সুন্দরবন-সংলগ্ন মোহনা', environment: 'Marine, Brackish (reef and seagrass associated)',
    portalSlug: 'siganus-canaliculatus', conservation: 'LC', order: 'Eupercaria incertae sedis1', family: 'Siganidae', aphiaId: 219687, gbifKey: 2390233, venomy: true,
    commonsFile: 'Sigano pintado (Siganus canaliculatus), Anilao, Filipinas, 2023-08-23, DD 193.jpg', uploadPath: '5/57', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4415, height: 2943,
    note: '4,415×2,943; Commons description/Category exact “White-spotted spinefoot (Siganus canaliculatus), Anilao, Philippines” (2023); by Diego Delso; CC BY-SA 4.0.',
    description: 'Siganus canaliculatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে (Habib & Islam 2021) আছে; পোর্টালে স্থানীয় নাম “সাদাফোঁট বিশকাটালি”, “শ্বেত খরগোশ”, “বিশকাটালি” ও “মৌসুমি মাছ”। দেহ ডিম্বাকৃতি-পার্শ্বচাপা, রুপালি-সবুজাভ-বাদামি পটভূমিতে অসংখ্য ছোট সাদা-নীলাভ ছোপ; মুখ ছোট, ঠোঁট কিছুটা ঝুলে থাকে। Siganidae পরিবারের বৈশিষ্ট্য — পৃষ্ঠপাখনায় ১৩টি ও পায়ুপাখনায় ৭টি বিষ-কাঁটা। সমুদ্রঘাসের বিছানা ও অগভীর প্রবাল-প্রাচীরে দলবদ্ধভাবে চরে বেড়ায়, প্রধানত শৈবাল ও সমুদ্রঘাস খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'দেহজুড়ে ছোট সাদা ফোঁটা, ছোট ও সামান্য ঝুলে-থাকা মুখ, এবং পৃষ্ঠপাখনায় ১৩টি বিষ-কাঁটা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪০ সেমি; সাধারণ আহরণ ১৫–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46088346/46664909',
  },
  {
    slug: 'streaked-spinefoot', nameBn: 'ডোরা বিশকাটালি', nameEn: 'Streaked spinefoot', scientificName: 'Siganus javus',
    localName: 'Bishkatali / Bishth / Dora khorgosh / Mousumi mach', localNamesBangla: ['বিশকাটালি', 'বিশথ', 'ডোরা খরগোশ', 'মৌসুমি মাছ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, ম্যানগ্রোভ-মোহনা ও উপকূলীয় অগভীর জল', environment: 'Marine, Brackish (reef and mangrove associated)',
    portalSlug: 'siganus-javus', conservation: 'LC', order: 'Eupercaria incertae sedis1', family: 'Siganidae', aphiaId: 273914, gbifKey: 2390192, venomy: true,
    commonsFile: 'Java rabbitfish (Siganus javus) (46722835271).jpg', uploadPath: 'a/ab', credit: 'Rickard Zerpe', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    width: 4021, height: 3016,
    note: '4,021×3,016; Commons title/description exact “Java rabbitfish (Siganus javus)”, Raja Ampat (2019); by Rickard Zerpe; CC BY 2.0.',
    description: 'Siganus javus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “বিশকাটালি”, “বিশথ”, “ডোরা খরগোশ” ও “মৌসুমি মাছ”। দেহ ডিম্বাকৃতি-পার্শ্বচাপা, ধূসর-বাদামি পটভূমিতে অসংখ্য ছোট সাদা ছোপ ও দেহের উপরিভাগে সূক্ষ্ম জালিকাকার (reticulate) নকশা; মাথা ও পৃষ্ঠপাখনার কিনারা গাঢ়। Siganidae-র মতো ১৩টি পৃষ্ঠ ও ৭টি পায়ু বিষ-কাঁটা থাকে। ম্যানগ্রোভ-মোহনা থেকে প্রবাল-প্রাচীর পর্যন্ত ব্যাপক বিচরণ; শৈবাল ও সমুদ্রঘাস প্রধান খাদ্য। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'দেহের উপরিভাগের সূক্ষ্ম জালিকাকার নকশা + ছোট সাদা ছোপ + গাঢ় মাথা ও পাখনা-কিনারা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫৩ সেমি; সাধারণ আহরণ ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46088399/46664914',
  },
  {
    slug: 'mottled-spinefoot', nameBn: 'ব্রিস্টি বিশকাটালি', nameEn: 'Mottled spinefoot', scientificName: 'Siganus fuscescens',
    localName: 'Bristy mach', localNamesBangla: ['ব্রিস্টি মাছ'], habitatText: 'বাংলাদেশের উপকূলীয় অগভীর জল, সমুদ্রঘাসের বিছানা ও প্রবাল-প্রাচীর',
    environment: 'Marine, Brackish (reef and seagrass associated)',
    portalSlug: 'siganus-fuscescens', conservation: 'LC', order: 'Eupercaria incertae sedis1', family: 'Siganidae', aphiaId: 273912, gbifKey: 2390191, venomy: true,
    commonsFile: 'Siganus fuscescens, juvenil.jpg', uploadPath: '3/36', credit: 'Izuzuki', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    width: 640, height: 426,
    note: '640×426; Commons description exact “Siganus fuscescens juvenil en la península de Izu, Japón”; by Izuzuki; CC BY-SA 3.0. কিশোর-নমুনার ছবি — প্রাপ্তবয়স্কের চেয়ে দেহের অনুপাত কিছুটা সরু; নোটে তা উল্লেখ করা হয়েছে।',
    description: 'Siganus fuscescens বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “ব্রিস্টি মাছ”। দেহ ডিম্বাকৃতি, রুপালি-ধূসর থেকে জলপাই-বাদামি, দেহে ছোট ছোপ ও হালকা ডোরার মিশ্রণ (mottled); লেজের গোড়া কিছুটা সরু। অগভীর উপকূলীয় জল, সমুদ্রঘাসের বিছানা ও প্রবাল-প্রাচীরে দলবদ্ধভাবে চরে; প্রধান খাদ্য শৈবাল ও সমুদ্রঘাস। Siganidae-র মতো বিষ-কাঁটা থাকে। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'রুপালি-জলপাই দেহে ছোট ছোপ ও হালকা ডোরার মিশ্র নকশা, এবং অপেক্ষাকৃত সরু লেজ-গোড়া।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪০ সেমি; সাধারণ আহরণ ১৫–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/69689554/69690344',
  },
  {
    slug: 'brown-spotted-spinefoot', nameBn: 'খয়েরি ফোঁটা বিশকাটালি', nameEn: 'Brown-spotted spinefoot', scientificName: 'Siganus stellatus',
    localName: 'Khoyeriphot bishkatali', localNamesBangla: ['খয়েরী ফোট বিশকাটালী'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন পাথুরে তলদেশ',
    environment: 'Marine (reef associated)',
    portalSlug: 'siganus-stellatus', conservation: 'LC', order: 'Eupercaria incertae sedis1', family: 'Siganidae', aphiaId: 219692, gbifKey: 2390297, venomy: true,
    commonsFile: 'Pez conejo (Siganus stellatus), mar Rojo, Egipto, 2023-04-17, DD 113.jpg', uploadPath: '1/1c', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4860, height: 4860,
    note: '4,860×4,860 (বর্গাকার ক্রপ); Commons description “Brown-spotted rabbitfish (Siganus stellatus), Red Sea, Egypt” (2023); by Diego Delso; CC BY-SA 4.0.',
    description: 'Siganus stellatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “খয়েরী ফোট বিশকাটালী”। দেহ ডিম্বাকৃতি, বাদামি-খয়েরি পটভূমিতে ঘন বাদামি-সোনালি ছোপ; মাথার উপরিভাগ ও পৃষ্ঠপাখনা গাঢ়। নামের “stellatus” (তারা-বিন্দুযুক্ত) সেই ছোপ-নকশাকেই বোঝায়। প্রবাল-প্রাচীর ও পাথুরে তলদেশে একা বা জোড়ায় থাকে; শৈবাল ও ছোট অমেরুদণ্ডী খায়। Siganidae-র বিষ-কাঁটা সতর্কতা প্রযোজ্য। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'বাদামি-খয়েরি দেহে ঘন সোনালি-বাদামি ছোপ এবং গাঢ় পৃষ্ঠপাখনা — “তারা-বিন্দু” নকশা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪২ সেমি; সাধারণ আহরণ ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/117007235/117008793',
  },
  {
    slug: 'vermiculated-spinefoot', nameBn: 'সামুদ্রিক পান মাছ', nameEn: 'Vermiculated spinefoot', scientificName: 'Siganus vermiculatus',
    localName: 'Pann machh', localNamesBangla: ['পান মাছ (পোর্টাল-নাম)'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, ম্যানগ্রোভ-মোহনা ও উপকূলীয় অগভীর জল',
    environment: 'Marine, Brackish (reef and mangrove associated)',
    portalSlug: 'siganus-vermiculatus', conservation: 'LC', order: 'Eupercaria incertae sedis1', family: 'Siganidae', aphiaId: 273927, gbifKey: 2390251, venomy: true,
    commonsFile: 'Vermiculate rabbitfish (Siganus vermiculatus).jpg', uploadPath: '1/1b', credit: 'Rickard Zerpe', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    width: 3935, height: 2951,
    note: '3,935×2,951; Commons description exact “Siganus vermiculatus” (FishBase-linked); underwater field photograph by Rickard Zerpe; CC BY 2.0.',
    description: 'Siganus vermiculatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “পান মাছ” — কিন্তু ক্যাটালগে বিয়েতন-জাতীয় *Drepane longimana*-র রেকর্ডে “পান মাছ” আগেই ব্যবহৃত (এবং ক্যাটালগের ডুপ্লিকেট-মার্জিং বাংলা নামেও চলে), তাই সংঘর্ষ এড়াতে এখানে “সামুদ্রিক পান মাছ” প্রধান নাম এবং পোর্টালের হুবহু নামটি অন্যান্য-নামে রাখা হয়েছে। দেহ ডিম্বাকৃতি, ধূসর-বাদামি পটভূমিতে কৃমির মতো আঁকাবাঁকা হালকা রেখার জাল (নামের “vermiculatus”)। ম্যানগ্রোভ-মোহনা ও অগভীর প্রবাল-প্রাচীরে দলবদ্ধভাবে চরে; শৈবাল ও সমুদ্রঘাস খায়। Siganidae-র বিষ-কাঁটা সতর্কতা প্রযোজ্য। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'দেহজুড়ে কৃমির মতো আঁকাবাঁকা হালকা রেখার জালিকাকার নকশা (vermiculate) — এই একটি বৈশিষ্ট্যেই আলাদা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪৬ সেমি; সাধারণ আহরণ ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/196436/2457345',
  },
  {
    slug: 'smooth-dwarf-monocle-bream', nameBn: 'সোনাভান মাছ', nameEn: 'Smooth dwarf monocle bream', scientificName: 'Parascolopsis aspinosa',
    localName: 'Sonavan machh', localNamesBangla: ['সোনাভান মাছ'], habitatText: 'বাংলাদেশের উপকূলীয় ও মহীসোপানীয় বালু-কাদা তলদেশ',
    environment: 'Marine',
    portalSlug: 'parascolopsis-aspinosa', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 214689, gbifKey: 2380155,
    commonsFile: 'Parascolopsis aspinosa.png', uploadPath: '8/89', credit: 'Hamid Badar Osmany', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    width: 600, height: 342,
    note: '600×342; Commons description “Parascolopsis aspinosa Karachi”; photograph by Hamid Badar Osmany; CC BY 3.0.',
    description: 'Parascolopsis aspinosa বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সোনাভান মাছ”। Parascolopsis গণের ছোট আকারের সদস্য — দেহ লম্বাটে-ডিম্বাকৃতি, গোলাপি-সোনালি; চোখ বড় (ইংরেজি নামের “monocle”), প্রি-অরবিটাল হাড় মসৃণ ও কাঁটাবিহীন (নামের “aspinosa” = কাঁটাহীন) — এই বৈশিষ্ট্যই এটিকে অন্য নেমিপ্টেরিড থেকে আলাদা করে। উপকূলীয় ও মহীসোপানীয় বালু-কাদা তলদেশে থাকে; ছোট মাছ ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'মসৃণ, কাঁটাবিহীন প্রি-অরবিটাল হাড়, বড় চোখ এবং ছোট আকারের গোলাপি-সোনালি দেহ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ১৬ সেমি; সাধারণত ৮–১২ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46087040/46664779',
  },
  {
    slug: 'indian-halibut', nameBn: 'হ্যালিবাট', nameEn: 'Indian halibut', scientificName: 'Psettodes erumei',
    localName: 'Halibut / Somudra serboti', localNamesBangla: ['হ্যালিবাট', 'সমুদ্র সেরবতী'], habitatText: 'বাংলাদেশের উপকূলীয় বালু-কাদা তলদেশ ও মহীসোপান; ট্রল-আহরণের সাধারণ প্রজাতি',
    environment: 'Marine',
    portalSlug: 'psettodes-erumei', conservation: 'DD', order: 'Pleuronectiformes', family: 'Psettodidae', aphiaId: 219788, gbifKey: 2409818,
    commonsFile: 'Psettodes erumei 250233792.jpg', uploadPath: '1/18', credit: 'Ong Jyh Seng', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2048, height: 1536,
    note: '2,048×1,536; Commons description “Indian Halibut (Psettodes erumei)”; iNaturalist field photograph by Ong Jyh Seng; CC BY-SA 4.0.',
    description: 'Psettodes erumei বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “হ্যালিবাট” ও “সমুদ্র সেরবতী”। Psettodidae পরিবারের বিশেষত্ব — চোখ ডান বা বাঁ দিক যেকোনো পাশে থাকতে পারে (অন্যান্য ফ্লাউন্ডারের ক্ষেত্রে পাশ নির্দিষ্ট), আর পৃষ্ঠপাখনার প্রথম রশ্মি কাঁটার মতো। দেহ মোটামুটি মোটা, দুই পাশেই আঁশ; উপরের দিক বাদামি-ধূসর। উপকূলীয় বালু-কাদা তলদেশে শিকারি; মাছ ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি **DD (Data Deficient)** — তথ্য-অভাবে মূল্যায়ন সম্ভব নয়, তাই LC নয়।',
    identification: 'চোখ ডান/বাঁ যেকোনো পাশে থাকতে পারে, পৃষ্ঠপাখনার প্রথম রশ্মি কাঁটার মতো এবং তুলনামূলক মোটা দেহ — এই তিনে অন্যান্য ফ্লাউন্ডার থেকে আলাদা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৬৪ সেমি; সাধারণ আহরণ ২৫–৪০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/166996/1161449',
  },
  {
    slug: 'dorab-wolf-herring', nameBn: 'করাতি চেলা', nameEn: 'Dorab wolf-herring', scientificName: 'Chirocentrus dorab',
    localName: 'Pati korati chela / Korati chela', localNamesBangla: ['পাতি করাতি চেলা', 'করাতি চেলা'], habitatText: 'বাংলাদেশের উপকূলীয় জলসীমা ও মোহনা; বাজারে সাধারণত তাজা ও শুটকি হিসেবে',
    environment: 'Marine, Brackish',
    portalSlug: 'chirocentrus-dorab', conservation: 'LC', order: 'Clupeiformes', family: 'Chirocentridae', aphiaId: 212257, gbifKey: 2413687,
    commonsFile: 'Chirocentrus dorab JNC3219.JPG', uploadPath: '8/8b', credit: 'Jean-Lou Justine', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 1600, height: 482,
    note: '1,600×482; Commons description “Chirocentrus dorab, from fishmarket, Nouméa, New Caledonia”; by Jean-Lou Justine; CC BY-SA 4.0.',
    description: 'Chirocentrus dorab বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “পাতি করাতি চেলা” ও “করাতি চেলা”। দেহ খুবই লম্বা ও চ্যাপ্টা (সিগারের মতো), রুপালি; মুখ বড় এবং নিচের চোয়াল সামান্য বেরিয়ে থাকে, মুখে বড় শিকারি-দাঁত — হেরিং-জাতীয় মাছের মধ্যে বিরল। পেটের কিল (scute) থাকে না, যা অন্যান্য হেরিং থেকে আলাদা করে। উপকূলীয় জলে দ্রুত সাঁতার কেটে ছোট মাছ শিকার করে। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'সিগার-সদৃশ অতি লম্বা রুপালি দেহ, বড় মুখে শিকারি-দাঁত এবং পেটে কিল/scute না থাকা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ১০০ সেমি; সাধারণ আহরণ ৩০–৬০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/75150150/75151154',
  },
  {
    slug: 'common-silver-biddy', nameBn: 'সুগন্ধি চাঁদা', nameEn: 'Common silver-biddy', scientificName: 'Gerres oyena',
    localName: 'Not Known (portal)', localNamesBangla: ['ডোম মাছ (সাদৃশ্য)'], habitatText: 'সেন্ট মার্টিন দ্বীপ ও উপকূলীয় বালুময় অগভীর জল',
    environment: 'Marine, Brackish',
    portalSlug: 'gerres-oyena', conservation: 'LC', order: 'Gerreiformes', family: 'Gerreidae', aphiaId: 218535, gbifKey: 2369396,
    commonsFile: 'Gerres oyena 361574457.jpg', uploadPath: '5/58', credit: 'portioid (iNaturalist)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2048, height: 1351,
    note: '2,048×1,351; Commons description “Blacktip Silverbiddy (Gerres oyena) in Indonesia”; iNaturalist field photograph uploaded by portioid; CC BY-SA 4.0.',
    description: 'Gerres oyena বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালের প্রজাতি-পাতায় স্থানীয় নাম “Not Known” লেখা, তাই কোনো বাংলা নাম বানানো হয়নি — রেকর্ডে অন্যান্য নাম হিসেবে শুধু নিকট-সম্পর্কিত *G. filamentosus*-এর পরিচিত নাম “ডোম মাছ”-এর সাদৃশ্য উল্লেখ করা হয়েছে। দেহ ডিম্বাকৃতি-পার্শ্বচাপা, রুপালি; পৃষ্ঠপাখনার কাঁটাযুক্ত অংশের অগ্রভাগ গাঢ়, মুখ ছোট ও খুব নমনীয় (খাদ্য খুঁজতে মুখ বাড়িয়ে বালু ছাঁকতে পারে)। অগভীর বালুময় উপকূলীয় জলে দলবদ্ধভাবে থাকে; বালুর ভেতরের অমেরুদণ্ডী খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'রুপালি ডিম্বাকৃতি দেহ, পৃষ্ঠপাখনার কাঁটাযুক্ত অংশের গাঢ় অগ্রভাগ এবং খুব ছোট, বাড়ানো-নমনীয় মুখ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৫ সেমি; সাধারণ আহরণ ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/166919/1152301',
  },
  {
    slug: 'elongate-surgeonfish', nameBn: 'লম্বা সার্জন মাছ', nameEn: 'Elongate surgeonfish', scientificName: 'Acanthurus mata',
    localName: 'Sundori machh / Lomba surgeonfish', localNamesBangla: ['লম্বা সার্জন মাছ'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন পাথুরে তলদেশ',
    environment: 'Marine (reef associated)',
    portalSlug: 'acanthurus-mata', conservation: 'LC', order: 'Acanthuriformes', family: 'Acanthuridae', aphiaId: 219651, gbifKey: 5209204,
    commonsFile: 'Pez cirujano alargado (Acanthurus mata), Nosy Sakatia, Madagascar, 2025-09-18, DD 41.jpg', uploadPath: 'c/cd', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4282, height: 2855,
    note: '4,282×2,855; Commons description “Pale surgeonfish (Acanthurus mata), Nosy Sakatia, Madagascar” (2025); by Diego Delso; CC BY-SA 4.0. পোর্টালে স্থানীয় নাম “সুন্দরী মাছ”, কিন্তু সেই নাম ক্যাটালগে অন্য একটি প্রজাতিতে আগেই ব্যবহৃত — তাই এখানে “লম্বা সার্জন মাছ” নেওয়া হয়েছে।',
    description: 'Acanthurus mata বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সুন্দরী মাছ” ও “লম্বা সার্জন মাছ”। নামের সংঘর্ষ এড়াতে এখানে “লম্বা সার্জন মাছ” প্রধান নাম, “সুন্দরী মাছ” তালিকা থেকে বাদ। দেহ লম্বাটে-ডিম্বাকৃতি, ধূসর-নীলাভ-বাদামি; চোখের সামনে ও পিছনে হালকা হলুদ রেখা, লেজের গোড়ায় (caudal peduncle) স্ক্যালপেল-আকৃতির সাদা “সার্জন” কাঁটা। প্রবাল-প্রাচীরে ঝাঁক বেঁধে প্লাঙ্কটন খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'লম্বাটে দেহ, চোখের সামনে-পিছনে হালকা হলুদ রেখা এবং লেজের গোড়ায় সাদা স্ক্যালপেল-কাঁটা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫০ সেমি; সাধারণত ২৫–৩৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/177967/1505359',
  },
  {
    slug: 'lined-surgeonfish', nameBn: 'ডোরা সুন্দরী মাছ', nameEn: 'Lined surgeonfish', scientificName: 'Acanthurus lineatus',
    localName: 'Sundori machh (portal)', localNamesBangla: ['ডোরা সার্জন মাছ'], habitatText: 'সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল-প্রাচীরের অগভীর, ঢেউ-প্রভাবিত অংশ',
    environment: 'Marine (reef associated)',
    portalSlug: 'acanthurus-lineatus', conservation: 'LC', order: 'Acanthuriformes', family: 'Acanthuridae', aphiaId: 159582, gbifKey: 5209244,
    commonsFile: 'Acanthurus lineatus Flynn Reef.jpg', uploadPath: '0/0e', credit: 'Toby Hudson', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    width: 2093, height: 1259,
    note: '2,093×1,259; Commons description “Striped Surgeon (Acanthurus lineatus) on Flynn reef, Great Barrier Reef”; by Toby Hudson; CC BY-SA 3.0.',
    description: 'Acanthurus lineatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সুন্দরী মাছ”। পোর্টালের সেই নাম ক্যাটালগে অন্য প্রজাতিতে ব্যবহৃত হওয়ায় এখানে “ডোরা সুন্দরী মাছ” নেওয়া হয়েছে। দেহ ডিম্বাকৃতি-পার্শ্বচাপা, শরীরজুড়ে নীল ও হলুদ অনুভূমিক ডোরার জোড়া, পেটের দিক হালকা; লেজের গোড়ায় তীক্ষ্ণ “সার্জন” কাঁটা — এই কাঁটায় আঘাত লাগলে ব্যথা ও ক্ষত হতে পারে, তাই সতর্কতা প্রযোজ্য। প্রবাল-প্রাচীরের অগভীর, ঢেউ-প্রভাবিত অঞ্চলে কঠোরভাবে এলাকা-রক্ষা করে; প্রধানত শৈবাল খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'শরীরজুড়ে নীল-হলুদ অনুভূমিক ডোরার জোড়া এবং লেজের গোড়ায় তীক্ষ্ণ সার্জন-কাঁটা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৮ সেমি; সাধারণত ২০–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/177993/1514809',
  },
  {
    slug: 'indian-goatfish', nameBn: 'তোতা বাটা', nameEn: 'Indian goatfish', scientificName: 'Parupeneus indicus',
    localName: 'Tota bata', localNamesBangla: ['তোতা বাটা'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন বালুময় তলদেশ',
    environment: 'Marine, Brackish (reef associated)',
    portalSlug: 'parupeneus-indicus', conservation: 'LC', order: 'Mulliformes', family: 'Mullidae', aphiaId: 218658, gbifKey: 2396727,
    commonsFile: 'Indian goatfish Parupeneus indicus (5846792237).jpg', uploadPath: '9/9b', credit: 'Paul Asman and Jill Lenoble', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    width: 1335, height: 890,
    note: '1,335×890; Commons title/description exact “Indian goatfish Parupeneus indicus”; by Paul Asman and Jill Lenoble; CC BY 2.0.',
    description: 'Parupeneus indicus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “তোতা বাটা”। দেহ লম্বাটে-ডিম্বাকৃতি; পৃষ্ঠপাখনার পিছনে দেহের উপরিভাগে বড় হলুদ-সোনালি ছোপ, পাশে গাঢ় দাগ; থুতনিতে এক জোড়া লম্বা স্পর্শী (barbel) — যা দিয়ে বালু-কাদার ভেতরে খাবার খুঁজে বের করে। সেই স্পর্শী ও লাল-সাদা ডোরার কারণে বাংলায় “তোতা বাটা” নাম। প্রবাল-প্রাচীর ও বালুময় তলদেশে একা বা ছোট দলে ঘোরে; ছোট মাছ, চিংড়ি ও কৃমি খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'থুতনির এক জোড়া লম্বা স্পর্শী, পৃষ্ঠপাখনার পিছনে বড় হলুদ-সোনালি ছোপ এবং পাশে গাঢ় দাগ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫০ সেমি; সাধারণ আহরণ ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/69182614/69183294',
  },
  {
    slug: 'northern-whiting', nameBn: 'সুন্দরী বাইলা', nameEn: 'Northern whiting', scientificName: 'Sillago sihama',
    localName: 'Sundori bailla / Hundra baila', localNamesBangla: ['সুন্দরী বাইলা', 'হুন্দ্রা বাইলা'], habitatText: 'বাংলাদেশের উপকূলীয় বালুময় অগভীর জল, মোহনা ও সমুদ্রসৈকত-সংলগ্ন অঞ্চল',
    environment: 'Marine, Brackish',
    portalSlug: 'sillago-sihama', conservation: 'LC', order: 'Moroniformes', family: 'Sillaginidae', aphiaId: 127046, gbifKey: 2391929,
    commonsFile: 'Sillago sihama 19527791.jpg', uploadPath: '3/3c', credit: '廖榮祥 (Rong-Xiang Liao)', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    width: 2048, height: 1536,
    note: '2,048×1,536; Commons description “Northern Whiting (Sillago sihama)”; iNaturalist field photograph by 廖榮祥; CC BY 4.0.',
    description: 'Sillago sihama বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সুন্দরী বাইলা” ও “হুন্দ্রা বাইলা”। দেহ লম্বা-সরু, রুপালি-হলদেটে; মুখ ছোট, ঠোঁট সামান্য বেরিয়ে থাকে; পৃষ্ঠপাখনা দুই অংশে বিভক্ত (কাঁটাযুক্ত ও নরম)। অগভীর বালুময় উপকূল, মোহনা ও সৈকত-সংলগ্ন জলে দলবদ্ধভাবে থাকে; বালুর ভেতরের পলিকীট, ছোট চিংড়ি ও শামুক খায়। বাংলাদেশে “বাইলা” নামে পরিচিত মাছগুলোর একটি প্রধান সদস্য এবং স্থানীয় মৎস্যজীবীদের কাছে পরিচিত খাদ্য-মাছ। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'লম্বা-সরু রুপালি-হলদেটে দেহ, ছোট ও সামান্য বেরিয়ে থাকা ঠোঁট এবং দুই ভাগে বিভক্ত পৃষ্ঠপাখনা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩১ সেমি; সাধারণ আহরণ ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/203423/2765049',
  },
  {
    slug: 'orbfish', nameBn: 'বাদুর মাছ', nameEn: 'Orbfish', scientificName: 'Ephippus orbis',
    localName: 'Badur machh / Hatir kan / Kodal mach / Gol chanda', localNamesBangla: ['বাদুর মাছ', 'হাতির কান', 'কোদাল মাছ', 'গোল চাঁন্দা'],
    habitatText: 'বাংলাদেশের উপকূলীয় ও মোহনা-সংলগ্ন বালু-কাদাময় তলদেশ', environment: 'Marine',
    portalSlug: 'ephippus-orbis', conservation: 'NE', order: 'Ephippiformes', family: 'Ephippidae', aphiaId: 280693, gbifKey: 5211220,
    commonsFile: 'Ephippus orbis.png', uploadPath: 'd/d1', credit: 'Sahat Ratmuangkhwang', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    width: 600, height: 450,
    note: '600×450; Commons description “Ephippus orbis — Ban Ta Klang Local Fishery Village, Suksamran, Ranong, Andaman coast of Thailand, June 2016, 117 mm SL”; by Sahat Ratmuangkhwang; CC BY 3.0.',
    description: 'Ephippus orbis বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “বাদুর মাছ”, “হাতির কান”, “কোদাল মাছ” ও “গোল চাঁন্দা”। দেহ খুব গভীর ও প্রায় গোলাকার-চতুর্ভুজাকৃতি, পার্শ্বচাপা; রুপালি-ধূসর পটভূমিতে কয়েকটি অস্পষ্ট গাঢ় খাড়া দাগ। পৃষ্ঠ ও পায়ুপাখনা লম্বা, মুখ ছোট ও সামান্য উপরে-মুখী। উপকূলীয় বালু-কাদাময় তলদেশে থাকে; ছোট মাছ ও অমেরুদণ্ডী খায়। IUCN-GBIF-এ কোনো মূল্যায়ন পাওয়া যায়নি, তাই শ্রেণি **NE** (Not Evaluated) — অনুমান করে LC লেখা হয়নি।',
    identification: 'প্রায় গোলাকার, খুব গভীর ও পার্শ্বচাপা দেহ, লম্বা পৃষ্ঠ-পায়ুপাখনা এবং রুপালি দেহে কয়েকটি অস্পষ্ট খাড়া দাগ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ২৫ সেমি; সাধারণত ১২–১৮ সেমি।',
    iucnUrl: 'https://www.gbif.org/species/5211220',
  },
  {
    slug: 'largetooth-flounder', nameBn: 'লম্বাদন্তী সেরবতী', nameEn: 'Largetooth flounder', scientificName: 'Pseudorhombus arsius',
    localName: 'Lombadanti serboti / Boro dati chepta mach', localNamesBangla: ['লম্বাদন্তী সেরবতী', 'বড় দাতি চ্যাপ্টা মাছ'],
    habitatText: 'বাংলাদেশের উপকূলীয় বালু-কাদাময় তলদেশ ও মোহনা', environment: 'Marine, Brackish',
    portalSlug: 'pseudorhombus-arsius', conservation: 'LC', order: 'Pleuronectiformes', family: 'Paralichthyidae', aphiaId: 220051, gbifKey: 2408813,
    commonsFile: 'Pseudorhombus arsius.jpg', uploadPath: 'b/b2', credit: 'Hamid Badar Osmany', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    width: 640, height: 390,
    note: '640×390; Commons description “Pakistan, Karachi, 24-6-2010, 28 cm, by Hamid Badar Osmany”; exact Pseudorhombus arsius, FishBase-linked; CC BY 3.0.',
    description: 'Pseudorhombus arsius বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “লম্বাদন্তী সেরবতী” ও “বড় দাতি চ্যাপ্টা মাছ”। দেহ ডিম্বাকৃতি-চ্যাপ্টা, চোখ বাঁ পাশে; উপরের দিক বাদামি-ধূসর, অস্পষ্ট ছোপ ও বলয়। নামের “largetooth” এসেছে উপরের চোয়ালের বড়, শক্ত দাঁত থেকে। উপকূলীয় বালু-কাদাময় তলদেশে শিকারি; মাছ, চিংড়ি ও অন্যান্য অমেরুদণ্ডী খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'চোখ বাঁ পাশে, উপরের চোয়ালে বড় শক্ত দাঁত এবং বাদামি-ধূসর দেহে অস্পষ্ট ছোপ-বলয়।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪৫ সেমি; সাধারণ আহরণ ১৮–২৮ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46094228/46665049',
  },
  {
    slug: 'oriental-sole', nameBn: 'বটপাতা', nameEn: 'Oriental sole', scientificName: 'Brachirus orientalis',
    localName: 'Botpata / Kathal pata / Kola pata', localNamesBangla: ['বটপাতা', 'কাঠাল পাতা', 'কলা পাতা'],
    habitatText: 'বাংলাদেশের উপকূলীয় বালু-কাদাময় তলদেশ ও মোহনা; সুন্দরবন-সংলগ্ন জলসীমা', environment: 'Marine, Brackish, Freshwater',
    portalSlug: 'brachirus-orientalis', conservation: 'LC', order: 'Pleuronectiformes', family: 'Soleidae', aphiaId: 279967, gbifKey: 5962313,
    commonsFile: 'Brachirus orientalis.jpg', uploadPath: 'd/db', credit: 'BEDO (Thailand)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 640, height: 426,
    note: '640×426; Commons title/description exact Brachirus orientalis; photograph by BEDO (Thailand); CC BY-SA 4.0.',
    description: 'Brachirus orientalis বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “বটপাতা”, “কাঠাল পাতা” ও “কলা পাতা” — নামগুলো এসেছে পাতার মতো চ্যাপ্টা, ডিম্বাকৃতি দেহ থেকে। চোখ ডান পাশে; দেহের দুই পাশে স্পষ্ট আঁশ, উপরের দিক বাদামি-ধূসর ছোপযুক্ত। নাকের ছিদ্র একটির বদলে দুই পাশে দুই জোড়া নয় — Soleidae-র বৈশিষ্ট্য। উপকূলীয় বালু-কাদাময় তলদেশ ও মোহনায় থাকে; লোনা-মিঠা দুই জলেই পাওয়া যায়; ছোট অমেরুদণ্ডী খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'পাতার মতো চ্যাপ্টা ডিম্বাকৃতি দেহ, চোখ ডান পাশে এবং স্পষ্ট আঁশযুক্ত বাদামি-ছোপযুক্ত উপরিতল।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৫ সেমি; সাধারণ আহরণ ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/172419/1341910',
  },
]

const makeRecord = (candidate: Candidate): Species => {
  const image = `https://upload.wikimedia.org/wikipedia/commons/${candidate.uploadPath}/${encodeURIComponent(candidate.commonsFile.replace(/ /g, '_'))}`
  const sources = [
    MARINE_FISH_BD,
    ...(candidate.portalSlug ? [PORTAL(candidate.portalSlug)] : []),
    COMMONS(candidate.commonsFile),
    { title: `WoRMS accepted taxon: ${candidate.scientificName}`, url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${candidate.aphiaId}`, license: 'taxonomic reference' },
    GBIF_TAXON(candidate.gbifKey),
    { title: `IUCN Red List — ${candidate.scientificName}`, url: candidate.iucnUrl, license: 'IUCN Red List Terms of Use' },
    ...(candidate.wikipedia ? [WIKI(candidate.wikipedia)] : []),
  ]
  return {
    slug: candidate.slug, type: 'prani', group: 'machh', category: 'মাছ',
    nameBn: candidate.nameBn, nameEn: candidate.nameEn, scientificName: candidate.scientificName,
    otherNames: [...candidate.localNamesBangla],
    taxonomy: {
      kingdom: 'Animalia', phylum: 'Chordata', class: 'Actinopterygii',
      order: candidate.order, family: candidate.family,
      genus: candidate.scientificName.split(' ')[0], species: candidate.scientificName,
    },
    summary: `${candidate.nameBn} (${candidate.nameEn}; ${candidate.scientificName}) — বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত ${candidate.family} পরিবারের প্রজাতি; স্থানীয় নাম “${candidate.localName}”; বৈশ্বিক IUCN শ্রেণি ${candidate.conservation}।`,
    description: candidate.description,
    physical: candidate.identification,
    identification: candidate.identification,
    behavior: `${candidate.environment} পরিবেশে বিচরণকারী প্রজাতি; বাংলাদেশে প্রধান আশ্রয় ${candidate.habitatText}।${candidate.venomy ? ' ' + VENOM_NOTE : ''}`,
    reproduction: UNKNOWN_DETAIL,
    habitat: candidate.habitatText,
    distribution: 'বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্ট (Habib & Islam 2021) অনুযায়ী দেশের সমুদ্র-জলসীমায় উপস্থিত; প্রধান রেকর্ডকৃত এলাকা সেন্ট মার্টিন দ্বীপ, উপকূলীয় মোহনা ও ট্রল-আহরণ কেন্দ্র।',
    whereToSee: 'সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল-প্রাচীর, উপকূলীয় মোহনা ও মাছ-আহরণ কেন্দ্র (যেমন কক্সবাজার ও চট্টগ্রামের ট্রল-ঘাট)।',
    season: UNKNOWN_DETAIL,
    sizeOrHeight: candidate.sizeOrHeight,
    diet: UNKNOWN_DETAIL,
    ecologicalRole: 'উপকূলীয় ও প্রবাল-প্রাচীর খাদ্য-জালের অংশ; ছোট মাছ ও অমেরুদণ্ডীর শিকারি অথবা শৈবাল-সমুদ্রঘাস-ভোজী এবং বড় শিকারিদের খাদ্য।',
    origin: 'native',
    conservation: candidate.conservation,
    conservationBn: `বৈশ্বিক IUCN Red List শ্রেণি ${candidate.conservation}${candidate.conservation === 'NE' ? ' (GBIF-এ কোনো মূল্যায়ন পাওয়া যায়নি — অনুমান করা হয়নি)' : ''}। প্রবন্ধটি স্পষ্ট করে যে বাংলাদেশের সামুদ্রিক মাছের জাতীয় IUCN মূল্যায়ন তখনো হয়নি — এটি জাতীয় অবস্থার দাবি নয়।`,
    threats: UNKNOWN_DETAIL,
    conservationActions: 'আহরণ-চাপ কমাতে আকার-ভিত্তিক নিয়ন্ত্রণ ও উপকূলীয়/প্রবাল-আশ্রয় সুরক্ষা প্রাসঙ্গিক; প্রজাতি-ভিত্তিক ব্যবস্থা এই সূত্রে উল্লিখিত নয়।',
    colorTags: [], image, dataStatus: 'partial',
    sources,
  }
}

export const MORE_FISH29: Species[] = CANDIDATES.map(makeRecord)
export const MORE_FISH29_MEDIA = CANDIDATES.map((candidate) => ({
  file: `https://upload.wikimedia.org/wikipedia/commons/${candidate.uploadPath}/${encodeURIComponent(candidate.commonsFile.replace(/ /g, '_'))}`,
  subject: `${candidate.nameBn} (${candidate.nameEn})`, slug: candidate.slug, kind: 'image' as const,
  credit: candidate.credit, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(candidate.commonsFile)}`,
  license: candidate.license, licenseUrl: candidate.licenseUrl, verified: true,
  note: `Commons file page reviewed; ${candidate.note}`,
}))
