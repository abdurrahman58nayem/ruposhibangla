import type { Species } from '@/lib/types'
import { MARINE_FISH_BD } from './sources'

/**
 * Marine-fish batch 28 — Lethrinidae (7) + Nemipteridae (7) = 14 records.
 *
 * এই ব্যাচে Table-I-এর row-নম্বর দাবি করা হয়নি (ব্যাচ ২৭-এর মতো একই কারণ:
 * Supplementary Table-I PDF এই পরিবেশে টেক্সট হিসেবে খোলা যায়নি, আর
 * Marine Biodiversity Portal-এর সিরিয়াল নম্বর Table-I-এর row নয়)।
 * প্রতিটি রেকর্ডের বাংলাদেশ-উপস্থিতি প্রমাণ:
 *   ১) Habib & Islam (2021) সামুদ্রিক-মাছ চেকলিস্ট (সাধারণ সূত্র), এবং
 *   ২) Marine Biodiversity Portal of Bangladesh-এর প্রজাতি-পাতা (স্থানীয় নাম,
 *      বাংলাদেশে বিস্তৃতি, পরিবেশ, IUCN, WoRMS AphiaID)।
 *
 * ট্যাক্সন-ক্রম WoRMS (FishBase ২০২৬ সংস্করণ) অনুসারে Spariformes;
 * AphiaID, GBIF usageKey, Commons exact-taxon ছবি, লেখক, লাইসেন্স, মাপ ও
 * MD5 upload path যাচাই করা হয়েছে। IUCN শ্রেণি বৈশ্বিক (জাতীয় মূল্যায়ন নয়)
 * এবং GBIF-এর iucnRedListCategory এন্ডপয়েন্ট ও IUCN-assessment DOI —
 * দুটোই মিলিয়ে যাচাই করা।
 *
 * বাদ পড়া প্রজাতি: Nemipterus gracilis, N. isacanthus, N. nematophorus —
 * পোর্টালে আছে, কিন্তু Commons-এ প্রজাতি-নির্দিষ্ট মুক্ত-লাইসেন্স ছবি নেই
 * (শুধু বই-প্লেট/PDF), তাই মিডিয়া-নীতির কারণে বাদ দেওয়া হয়েছে।
 */

type Candidate = {
  slug: string; nameBn: string; nameEn: string; scientificName: string
  localName: string; localNamesBangla: string[]; habitatText: string; environment: string
  portalSlug: string; wikipedia?: string
  conservation: 'LC' | 'NE' | 'DD' | 'NT' | 'VU' | 'EN' | 'CR'
  order: string; family: string; aphiaId: number; gbifKey: number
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

const CANDIDATES: Candidate[] = [
  {
    slug: 'ornate-emperor', nameBn: 'রাজা দাতিনা', nameEn: 'Ornate emperor', scientificName: 'Lethrinus ornatus',
    localName: 'Ota / Raja datina', localNamesBangla: ['ওটা', 'রাজা দাতিনা'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, সমুদ্রঘাসের বিছানা ও সংলগ্ন বালুময় তলদেশ', environment: 'Marine (reef and seagrass associated)',
    portalSlug: 'lethrinus-ornatus', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 278636, gbifKey: 2374922,
    commonsFile: 'Lethrinus ornatus Landaagiraavaru.JPG', uploadPath: '0/0d', credit: 'Sébastien Stradal for MDC Seamarc Maldives', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 1745, height: 1305,
    note: '1,745×1,305; Commons description/Category exact Lethrinus ornatus (Maldives, Baa atoll); underwater field photograph by Sébastien Stradal (MDC Seamarc Maldives); CC BY-SA 4.0.',
    description: 'Lethrinus ornatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে (Habib & Islam 2021) আছে; পোর্টালে স্থানীয় নাম “ওটা” ও “রাজা দাতিনা”। দেহ লম্বাটে-ডিম্বাকৃতি, রুপালি-তামাটে পটভূমিতে গিল-ঢাকনায় দুটি খাড়া কমলা-লাল বা সোনালি দাগ এবং দেহের দৈর্ঘ্য বরাবর সোনালি ডোরা। Lethrinus গণের বৈশিষ্ট্য অনুযায়ী গাল আঁশবিহীন। এম্পেরার-মাছগুলি সাধারণত প্রোটোগাইনাস (প্রথমে স্ত্রী, পরে পুরুষ) — এই প্রজনন-ধাঁচ Lethrinus গণের জন্য বর্ণিত, প্রজাতি-নির্দিষ্ট প্রমাণ এই সূত্রে আলাদা করে দেওয়া নেই। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'গিল-ঢাকনায় দুটি খাড়া কমলা-লাল/সোনালি দাগ, দেহের দৈর্ঘ্য বরাবর সোনালি ডোরা এবং গালে আঁশ না থাকা — এই তিন লক্ষণ আলাদা করে।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪৫ সেমি; সাধারণত ২৫–৩৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16720345/16722445',
  },
  {
    slug: 'longface-emperor', nameBn: 'লম্বামুখ দাতিনা', nameEn: 'Longface emperor', scientificName: 'Lethrinus olivaceus',
    localName: 'Datina', localNamesBangla: ['দাতিনা'], habitatText: 'সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল-প্রাচীরের বাইরের ঢাল ও সংলগ্ন বালুময় উপকূল', environment: 'Marine (reef associated)',
    portalSlug: 'lethrinus-olivaceus', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212069, gbifKey: 2374850,
    commonsFile: 'Longface emperor (Lethrinus olivaceus).jpg', uploadPath: '0/08', credit: 'Rickard Zerpe', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    width: 4767, height: 3575,
    note: '4,767×3,575; Commons title/description exact Lethrinus olivaceus (FishBase-linked); underwater field photograph by Rickard Zerpe; CC BY 2.0. File:Lethrinus olivaceus.jpg ব্যবহার করা হয়নি — সেই ফাইলের বিবরণেই বলা আছে ছবিটি আসলে L. nebulosus।',
    description: 'Lethrinus olivaceus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “দাতিনা”। এই প্রজাতির মুখগহ্বর ও ঠোঁট তুলনামূলকভাবে লম্বা (নামের “longface” সেখান থেকেই), দেহ মোটামুটি সরু ও লম্বা, রঙ ধূসর-বাদামি থেকে জলপাই-বাদামি, কখনো অস্পষ্ট গাঢ় ডোরা। সাধারণত একা বা ছোট দলে প্রবাল-প্রাচীরের বাইরের ঢালে এবং বালুময় অগভীর তলদেশে ঘোরে; খাদ্যে মাছ, ক্রাস্টেশিয়ান ও সেফালোপড। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'তুলনামূলকভাবে লম্বা মুখ ও ঠোঁট, সরু-লম্বা দেহ এবং পুচ্ছপাখনার গাঢ় প্রান্ত — কমন্সের ভুল-চিহ্নিত ছবির কারণে শনাক্তকরণে মুখের অনুপাতকেই প্রধান লক্ষণ ধরা হয়েছে।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৮০ সেমি; সাধারণ আহরণ ৪০–৬০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16720328/16722400',
  },
  {
    slug: 'smalltooth-emperor', nameBn: 'রানী দাতিনা', nameEn: 'Smalltooth emperor', scientificName: 'Lethrinus microdon',
    localName: 'Rani datina', localNamesBangla: ['রানী দাতিনা'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীরের বাইরের ঢাল ও বালুময় তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'lethrinus-microdon', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212071, gbifKey: 2374870,
    commonsFile: 'Lethrinus microdon.jpg', uploadPath: 'a/af', credit: 'Dr. Dwayne Meadows, NOAA/NMFS/OPR', license: 'Public domain',
    width: 2589, height: 1789,
    note: '2,589×1,789; Commons description “Smalltooth emperor (Lethrinus microdon) mottled coloration, night appearance”, One Tree Reef; NOAA/NMFS photograph by Dr. Dwayne Meadows; public domain (US Government work).',
    description: 'Lethrinus microdon বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রানী দাতিনা”। দেহ লম্বাটে, মুখ তুলনামূলকভাবে সরু ও ছোট দাঁতযুক্ত (নামের “microdon” অর্থ ছোট দাঁত)। দিনে রঙ হালকা ধূসর-বাদামি, রাতে ছোপ-ছোপ (mottled) নকশা দেখা যায় — NOAA-র রাতের ছবিতেই সেই রূপ ধরা পড়েছে। প্রবাল-প্রাচীরের বাইরের ঢাল ও বালুময় তলদেশে একা বা ছোট দলে থাকে; খাদ্যে মাছ, ক্রাস্টেশিয়ান ও সেফালোপড। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'সরু মুখ, ছোট দাঁত এবং রাতে প্রকাশ পাওয়া ছোপ-ছোপ নকশা; দেহের তুলনায় মাথার অনুপাত ছোট — এগুলোই মূল শনাক্তকরণ-লক্ষণ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৮০ সেমি; সাধারণ আহরণ ৩০–৫০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16720083/16722375',
  },
  {
    slug: 'spangled-emperor', nameBn: 'কারুয়া কোরাল', nameEn: 'Spangled emperor', scientificName: 'Lethrinus nebulosus',
    localName: 'Datina / Karua koral', localNamesBangla: ['দাতিনা', 'কারুয়া কোরাল'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, সমুদ্রঘাসের বিছানা ও সুন্দরবন-সংলগ্ন উপকূলীয় অগভীর জল', environment: 'Marine, Brackish (reef associated)',
    portalSlug: 'lethrinus-nebulosus', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212081, gbifKey: 2374885,
    commonsFile: 'Emperador relámpago (Lethrinus nebulosus), Zanzíbar, Tanzania, 2024-06-01, DD 129.jpg', uploadPath: '1/13', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 7491, height: 4994,
    note: '7,491×4,994; Commons description/Category exact Lethrinus nebulosus (Zanzibar, 2024); উচ্চ-রেজোলিউশন underwater field photograph by Diego Delso; CC BY-SA 4.0.',
    description: 'Lethrinus nebulosus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “দাতিনা” ও “কারুয়া কোরাল”। দেহ মোটামুটি গভীর ও পার্শ্বচাপা, রুপালি-সবুজাভ পটভূমিতে গাল ও দেহের উপরিভাগে নীল-সাদা ছোট ছোপ; পাখনা হালকা হলুদাভ। Lethrinus গণের মতো গাল আঁশবিহীন। প্রবাল-প্রাচীর ও সমুদ্রঘাসের বিছানায় বিচরণ করে; শক্ত খোলসযুক্ত অমেরুদণ্ডী (কাঁকড়া, শামুক, সামুদ্রিক আর্চিন) খায় — চোয়ালের পিছনে গোল মোলার-দাঁত সেই খাদ্যের সঙ্গে খাপ খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'গাল ও দেহের উপরিভাগে ছড়ানো নীল-সাদা ছোট ছোপ, রুপালি-সবুজাভ আভা এবং চোয়ালের পিছনে গোল মোলার-দাঁত।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৮৭ সেমি; সাধারণ আহরণ ৪০–৬০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16720181/16722360',
  },
  {
    slug: 'pink-ear-emperor', nameBn: 'শুকরমুখী দাতিনা', nameEn: 'Pink ear emperor', scientificName: 'Lethrinus lentjan',
    localName: 'Karua koral / Sukormukhi datina', localNamesBangla: ['কারুয়া কোরাল', 'শুকরমুখী দাতিনা'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, বালুময় অগভীর তলদেশ ও মোহনাভিমুখী উপকূলীয় জল', environment: 'Marine, Brackish (reef associated)',
    portalSlug: 'lethrinus-lentjan', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212061, gbifKey: 2374823,
    commonsFile: 'Letrínido (Lethrinus lentjan), Mahé, Seychelles, 2025-09-07, DD 27.jpg', uploadPath: '3/37', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4774, height: 3183,
    note: '4,774×3,183; Commons description “Pink ear emperor (Lethrinus lentjan), Mahé, Seychelles” (2025); by Diego Delso; CC BY-SA 4.0.',
    description: 'Lethrinus lentjan বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কারুয়া কোরাল” ও “শুকরমুখী দাতিনা” — “শূকরমুখী” নামটি এসেছে সামনে কিছুটা বেরিয়ে থাকা ভোঁতা মুখের আকৃতি থেকে। দেহ ডিম্বাকৃতি, রুপালি-বাদামি; পৃষ্ঠপাখনার গোড়া ও গিল-ঢাকনার উপরের অংশে গোলাপি-লাল আভা, pectoral পাখনার গোড়ায় উজ্জ্বল লাল ছোপ। অগভীর বালু ও প্রবাল-প্রাচীরে দলবদ্ধভাবে থাকে; খাদ্যে ক্রাস্টেশিয়ান, শামুক ও কেঁচো-জাতীয় প্রাণী। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'বুকে-পিঠে গোলাপি-লাল আভা, pectoral পাখনার গোড়ায় উজ্জ্বল লাল ছোপ এবং ভোঁতা ও সামান্য বেরিয়ে থাকা মুখ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫২ সেমি; সাধারণ আহরণ ২৫–৩৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16720036/16722340',
  },
  {
    slug: 'orange-spotted-emperor', nameBn: 'কমলা ফোঁটা দাতিনা', nameEn: 'Orange-spotted emperor', scientificName: 'Lethrinus erythracanthus',
    localName: 'Karua koral', localNamesBangla: ['কারুয়া কোরাল'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীরের বাইরের ঢাল ও পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'lethrinus-erythracanthus', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212066, gbifKey: 2374914,
    commonsFile: 'Lethrinus erythracanthus Maldives.JPG', uploadPath: 'e/e9', credit: 'Ahmed Abdul Rahman', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4000, height: 3000,
    note: '4,000×3,000; Commons description “Un bec de cane à nageoires oranges (Lethrinus erythracanthus) aux Maldives (atoll de Baa)”; by Ahmed Abdul Rahman; CC BY-SA 4.0.',
    description: 'Lethrinus erythracanthus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কারুয়া কোরাল”। দেহ মোটামুটি গভীর ও বড়; রঙ ধূসর-বাদামি, দেহে ছোট কমলা-লাল ছোপ ছড়ানো, নরম পৃষ্ঠপাখনা ও পায়ুপাখনা তুলনামূলকভাবে উঁচু এবং কমলা প্রান্তযুক্ত (নামের “erythracanthus” = লাল কাঁটা)। প্রবাল-প্রাচীরের বাইরের ঢাল ও পাথুরে তলদেশে একা বা জোড়ায় থাকে; খাদ্যে কাঁকড়া, শামুক ও সামুদ্রিক আর্চিনের মতো শক্ত-খোলস প্রাণী। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'উঁচু, কমলা-প্রান্তযুক্ত নরম পৃষ্ঠ ও পায়ুপাখনা, দেহে ছড়ানো ছোট কমলা-লাল ছোপ এবং বড় আকার — এগুলোর সমন্বয়ে শনাক্ত হয়।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৭০ সেমি; সাধারণ আহরণ ৪০–৫০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16719994/16722335',
  },
  {
    slug: 'yellowtail-emperor', nameBn: 'হলুদলেজা চয়কা', nameEn: 'Yellowtail emperor', scientificName: 'Lethrinus crocineus',
    localName: 'Boro choyka / Holudleja choyka', localNamesBangla: ['বড় চয়কা', 'হলুদলেজা চয়কা'], habitatText: 'বাংলাদেশের উপকূলীয় জলসীমা; প্রবাল-প্রাচীর সংলগ্ন বালু-কাদাময় তলদেশ', environment: 'Marine',
    portalSlug: 'lethrinus-crocineus', conservation: 'LC', order: 'Spariformes', family: 'Lethrinidae', aphiaId: 212082, gbifKey: 2374867,
    commonsFile: 'Lethrinus crocineus.jpg', uploadPath: 'f/f9', credit: 'Robert Taylor', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    width: 1024, height: 414,
    note: '1,024×414; Commons title/description exact Lethrinus crocineus; photograph by Robert Taylor; CC BY 4.0. মাপ ছোট হলেও প্রস্থ ৮০০ px-এর বেশি এবং প্রজাতি-নির্দিষ্ট শিরোনাম নিশ্চিত।',
    description: 'Lethrinus crocineus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “বড় চয়কা” ও “হলুদলেজা চয়কা”। দেহ লম্বাটে-ডিম্বাকৃতি, রুপালি-ধূসর পটভূমিতে হালকা বাদামি আভা; সবচেয়ে চোখে পড়া বৈশিষ্ট্য পুচ্ছপাখনার স্পষ্ট হলুদ রঙ (নামের “crocineus” = জাফরান-হলুদ)। ভারতীয় মহাসাগরের প্রজাতি; বাংলাদেশে উপকূলীয় বালু-কাদাময় তলদেশ ও প্রবাল-প্রাচীর সংলগ্ন অঞ্চলে পাওয়া যায়। IUCN বৈশ্বিক শ্রেণি LC (সাম্প্রতিক আঞ্চলিক মূল্যায়ন)।',
    identification: 'দেহের বাকি অংশ রুপালি-ধূসর থাকলেও পুচ্ছপাখনা স্পষ্ট হলুদ — এই একটিমাত্র বৈশিষ্ট্যই এটিকে অন্য দাতিনা থেকে আলাদা করে।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৬০ সেমি; সাধারণ আহরণ ২৫–৪০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/16719989/16722320',
  },
  {
    slug: 'randalls-threadfin-bream', nameBn: 'রুপবান', nameEn: "Randall's threadfin bream", scientificName: 'Nemipterus randalli',
    localName: 'Rupban / Lal mach', localNamesBangla: ['রুপবান', 'লাল মাছ'], habitatText: 'বাংলাদেশের উপকূলীয় ও মহীসোপানীয় বালু-কাদা তলদেশ', environment: 'Marine',
    portalSlug: 'nemipterus-randalli', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 218518, gbifKey: 2379964,
    commonsFile: 'Nemipterus randalli Pakistan.jpg', uploadPath: '9/99', credit: 'Hamid Badar Osmany', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    width: 640, height: 280,
    note: '640×280; Commons description “Nemipterus randalli collected in the Pakistani Indian ocean”; photograph by Hamid Badar Osmany; CC BY 3.0.',
    description: 'Nemipterus randalli বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রুপবান” ও “লাল মাছ”। দেহ লম্বাটে-সরু, গোলাপি-লালচে; দেহের দৈর্ঘ্য বরাবর হালকা হলুদ ডোরা, পৃষ্ঠপাখনায় লালচে প্রান্ত। থ্রেডফিন ব্রিমদের বৈশিষ্ট্য — পুচ্ছপাখনার উপরের ও নীচের অংশে সুতোর মতো সরু প্রলম্বন। উপকূলীয় ও মহীসোপানীয় বালু-কাদা তলদেশে দলবদ্ধভাবে থাকে; ছোট মাছ ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'গোলাপি-লাল দেহে অনুদৈর্ঘ্য হলুদ ডোরা এবং পুচ্ছপাখনার দুই কোণে সরু সুতোর মতো প্রলম্বন।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ২০ সেমি; সাধারণ আহরণ ১২–১৮ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46087031/46664774',
  },
  {
    slug: 'notched-threadfin-bream', nameBn: 'পাখনা কাটা সোনাবান', nameEn: 'Notched threadfin bream', scientificName: 'Nemipterus peronii',
    localName: 'Sonaban / Pakhna kata sonaban', localNamesBangla: ['সোনাবান', 'পাখনা কাটা সোনাবান'], habitatText: 'বাংলাদেশের উপকূলীয় জলসীমা ও মহীসোপানের বালু-কাদাময় তলদেশ', environment: 'Marine, Brackish',
    portalSlug: 'nemipterus-peronii', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 218520, gbifKey: 2379994,
    commonsFile: 'Nemipterus peronii Philippines.png', uploadPath: 'f/f6', credit: 'Landro M. Guiamel', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    width: 600, height: 450,
    note: '600×450; Commons title/description exact Nemipterus peronii (Philippines); photograph by Landro M. Guiamel; CC BY-SA 3.0.',
    description: 'Nemipterus peronii বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সোনাবান” ও “পাখনা কাটা সোনাবান”। দেহ লম্বাটে, গোলাপি-সোনালি আভা; পৃষ্ঠপাখনার নরম অংশের মাঝখানে একটা খাঁজ/খাঁজের মতো নিচু অংশ থাকে — নামের “notched” সেখান থেকেই, বাংলা “পাখনা কাটা”ও তাই। পুচ্ছপাখনার উপরের অংশ সুতোর মতো লম্বা হয় না। উপকূলীয় বালু-কাদা তলদেশে দলবদ্ধভাবে থাকে; ছোট মাছ, চিংড়ি ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'পৃষ্ঠপাখনার নরম অংশে স্পষ্ট খাঁজ (notch), গোলাপি-সোনালি দেহ এবং পুচ্ছপাখনায় সুতোর মতো দীর্ঘ প্রলম্বন না থাকা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩০ সেমি; সাধারণ আহরণ ১৫–২২ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46087000/46664769',
  },
  {
    slug: 'japanese-threadfin-bream', nameBn: 'জাপানি রুপ্পান', nameEn: 'Japanese threadfin bream', scientificName: 'Nemipterus japonicus',
    localName: 'Rupban / Lal mach', localNamesBangla: ['রুপবান', 'লাল মাছ', 'জাপানি রুপ্পান'], habitatText: 'বাংলাদেশের উপকূলীয় ও মহীসোপানীয় বালু-কাদা তলদেশ; ট্রল-আহরণের প্রধান ক্ষেত্র', environment: 'Marine',
    portalSlug: 'nemipterus-japonicus', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 218515, gbifKey: 2380041,
    commonsFile: 'Nemipterus japonicus 2021.jpg', uploadPath: '4/43', credit: 'Vis M', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 9248, height: 6944,
    note: '9,248×6,944; Commons description “Kilimeen, Nemipterus japonicus. 2021. Cherthala, Kerala”; by Vis M; CC BY-SA 4.0.',
    description: 'Nemipterus japonicus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রুপবান” ও “লাল মাছ”। দেহ লম্বাটে, গোলাপি-লাল; দেহের দৈর্ঘ্য বরাবর কয়েকটি হলুদ ডোরা, পৃষ্ঠপাখনার প্রান্ত গাঢ় লাল। পুচ্ছপাখনার উপরের কোণ সুতোর মতো লম্বা। বাংলাদেশ-ভারতের উপকূলীয় ট্রল-আহরণে অন্যতম প্রধান “rupban/kilimeen” — বড় পরিমাণে আহরিত ও স্থানীয় বাজারে তাজা বিক্রি হয়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'গোলাপি-লাল দেহে হলুদ অনুদৈর্ঘ্য ডোরা, গাঢ় লাল পৃষ্ঠপাখনা-প্রান্ত এবং পুচ্ছপাখনার উপরের কোণে সরু প্রলম্বন।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৪ সেমি; সাধারণ আহরণ ১৫–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46086928/46664764',
  },
  {
    slug: 'fork-tailed-threadfin-bream', nameBn: 'সাত দাগি রুপ্পান', nameEn: 'Fork-tailed threadfin bream', scientificName: 'Nemipterus furcosus',
    localName: 'Sat dagi ruppan / Golapi rupan / Lal dagi rupan', localNamesBangla: ['সাত দাগি রুপ্পান', 'গোলাপি রুপান', 'লাল দাগি রুপান'], habitatText: 'বাংলাদেশের উপকূলীয় বালু-কাদাময় তলদেশ ও প্রবাল-প্রাচীর সংলগ্ন অঞ্চল', environment: 'Marine, Brackish',
    portalSlug: 'nemipterus-furcosus', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 278122, gbifKey: 2380012,
    commonsFile: 'Nemipterus furcosus JNC1121.JPG', uploadPath: 'f/f3', credit: 'Jean-Lou Justine', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    width: 1600, height: 853,
    note: '1,600×853; Commons description gives full collection data — Nemipterus furcosus, off Nouméa, New Caledonia, FL 230 mm, MNHN 2005-0768; by Jean-Lou Justine; CC BY-SA 3.0.',
    description: 'Nemipterus furcosus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “সাত দাগি রুপ্পান”, “গোলাপি রুপান” ও “লাল দাগি রুপান” — নামেই দেহের পার্শ্বে সাত-আটটি হালকা খাড়া দাগের ইঙ্গিত। দেহ গোলাপি-লালচে, পার্শ্বে ও পিঠে হালকা হলদেটে খাড়া দাগ; পুচ্ছপাখনা স্পষ্টভাবে দ্বিখণ্ডিত (forked) কিন্তু সুতোর মতো অতিরিক্ত প্রলম্বন নেই। উপকূলীয় বালু-কাদা তলদেশে দলবদ্ধভাবে থাকে; ছোট মাছ ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'পার্শ্বে সাত-আটটি হালকা খাড়া দাগ, স্পষ্ট দ্বিখণ্ডিত (forked) পুচ্ছপাখনা এবং সুতোর মতো দীর্ঘ প্রলম্বনের অনুপস্থিতি।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ২৭ সেমি (নমুনা ২৩ সেমি ফর্ক-লেংথ, MNHN সংগ্রহ); সাধারণ আহরণ ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/69539262/69539696',
  },
  {
    slug: 'delagoa-threadfin-bream', nameBn: 'গোলাপি রুপ্পান', nameEn: 'Delagoa threadfin bream', scientificName: 'Nemipterus bipunctatus',
    localName: 'Golapi ruppan', localNamesBangla: ['গোলাপি রুপ্পান'], habitatText: 'বাংলাদেশের উপকূলীয় বালু-কাদাময় তলদেশ ও মহীসোপান', environment: 'Marine',
    portalSlug: 'nemipterus-bipunctatus', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 218517, gbifKey: 2380036,
    commonsFile: 'Nemipterus bipunctatus.jpg', uploadPath: '8/82', credit: 'Serge Planes', license: 'Copyrighted free use',
    width: 639, height: 428,
    note: '639×428; Commons title/description exact Nemipterus bipunctatus; photograph by Serge Planes; license “Copyrighted free use” (Commons-এ অনুমোদিত, অবাধ ব্যবহারের অনুমতি-সহ)।',
    description: 'Nemipterus bipunctatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “গোলাপি রুপ্পান”। দেহ লম্বাটে, গোলাপি-লালচে; পৃষ্ঠপাখনার গোড়ায়, পার্শ্বরেখার শুরুতে দুটি ছোট গাঢ় নীল-কালো ছোপ — নামের “bipunctatus” (দুই-ছোপ) সেখান থেকেই। উপকূলীয় বালু-কাদা তলদেশ ও মহীসোপানে দলবদ্ধভাবে থাকে; ছোট মাছ, চিংড়ি ও অন্যান্য ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'পৃষ্ঠপাখনার গোড়ায় পার্শ্বরেখার সূচনায় দুটি ছোট গাঢ় নীল-কালো ছোপ এবং গোলাপি-লালচে দেহ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩০ সেমি; সাধারণ আহরণ ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46086877/46664759',
  },
  {
    slug: 'thumbprint-monocle-bream', nameBn: 'দুই ছোপ কারুয়া কোরাল', nameEn: 'Thumbprint monocle bream', scientificName: 'Scolopsis bimaculata',
    localName: 'Karua koral', localNamesBangla: ['কারুয়া কোরাল'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন বালুময়-পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'scolopsis-bimaculata', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 712733, gbifKey: 5962162,
    commonsFile: 'Scolopsis bimaculata, Habaraduwa, LK-GL, LK imported from iNaturalist photo 616680686.jpg', uploadPath: '6/6c', credit: 'Egor Dyukarev (iNaturalist)', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    width: 1234, height: 996,
    note: '1,234×996; Commons description “Photo of Thumbprint Monocle Bream” imported from iNaturalist (Sri Lanka, Habaraduwa); by Egor Dyukarev; CC BY 4.0.',
    description: 'Scolopsis bimaculata বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কারুয়া কোরাল”। Scolopsis গণের বৈশিষ্ট্য — গালে আঁশ থাকে এবং চোখের নিচে পিছনমুখী কাঁটা; দেহ লম্বাটে-ডিম্বাকৃতি, রুপালি-বাদামি। পৃষ্ঠপাখনার অগ্রভাগের নিচে, পার্শ্বরেখার উপরে একটি বড় গাঢ় “আঙুলের ছাপ”-সদৃশ ছোপ (ইংরেজি নামের thumbprint) থাকে। প্রবাল-প্রাচীর ও সংলগ্ন বালুময়-পাথুরে তলদেশে একা বা ছোট দলে থাকে; ছোট মাছ ও ক্রাস্টেশিয়ান খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'পৃষ্ঠপাখনার অগ্রভাগের নিচে বড় গাঢ় আঙুলের-ছাপ-সদৃশ ছোপ, গালে আঁশ এবং চোখের নিচে পিছনমুখী কাঁটা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ২৫ সেমি; সাধারণত ১২–২০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46087121/46664789',
  },
  {
    slug: 'whitecheek-monocle-bream', nameBn: 'সুন্দরী কমলা মাছ', nameEn: 'Whitecheek monocle bream', scientificName: 'Scolopsis vosmeri',
    localName: 'Karua koral / Sundori komla mach', localNamesBangla: ['কারুয়া কোরাল', 'সুন্দরী কমলা মাছ'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, পাথুরে আশ্রয় ও সমুদ্রঘাসের বিছানা', environment: 'Marine (reef associated)',
    portalSlug: 'scolopsis-vosmeri', conservation: 'LC', order: 'Spariformes', family: 'Nemipteridae', aphiaId: 209217, gbifKey: 2380093,
    commonsFile: 'Scolopsis vosmeri 333911116.jpg', uploadPath: '4/4e', credit: 'portioid (iNaturalist)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2048, height: 1404,
    note: '2,048×1,404; Commons description/Category exact “Whitecheek monocle bream (Scolopsis vosmeri)”; iNaturalist field photograph uploaded by portioid; CC BY-SA 4.0.',
    description: 'Scolopsis vosmeri বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কারুয়া কোরাল” ও “সুন্দরী কমলা মাছ”। দেহ ডিম্বাকৃতি, মোটামুটি গভীর; রঙ বাদামি-লালচে থেকে কমলা-বাদামি, মাথার পিছনে চোখের ঠিক পেছনে একটা স্পষ্ট সাদা পট্টি (“whitecheek”), পৃষ্ঠপাখনা কাঁটাযুক্ত অংশে গাঢ় প্রান্ত। Scolopsis গণের মতো গালে আঁশ ও চোখের নিচে পিছনমুখী কাঁটা থাকে। প্রবাল-প্রাচীর ও পাথুরে আশ্রয়ে একা থাকে; ছোট মাছ, চিংড়ি ও অন্যান্য অমেরুদণ্ডী খায়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'চোখের ঠিক পেছনে স্পষ্ট সাদা পট্টি (white cheek), কমলা-বাদামি দেহ এবং গাঢ়-প্রান্ত পৃষ্ঠপাখনা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ২৫ সেমি; সাধারণত ১২–১৮ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/233304336/228250245',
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
    behavior: `${candidate.environment} পরিবেশে বিচরণকারী প্রজাতি; বাংলাদেশে প্রধান আশ্রয় ${candidate.habitatText}।`,
    reproduction: UNKNOWN_DETAIL,
    habitat: candidate.habitatText,
    distribution: 'বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্ট (Habib & Islam 2021) অনুযায়ী দেশের সমুদ্র-জলসীমায় উপস্থিত; প্রধান রেকর্ডকৃত এলাকা সেন্ট মার্টিন দ্বীপ ও উপকূলীয় প্রবাল/পাথুরে আশ্রয়।',
    whereToSee: 'সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল-প্রাচীর ও উপকূলীয় মাছ-আহরণ কেন্দ্র (যেমন কক্সবাজার ট্রল-ঘাট)।',
    season: UNKNOWN_DETAIL,
    sizeOrHeight: candidate.sizeOrHeight,
    diet: UNKNOWN_DETAIL,
    ecologicalRole: 'প্রবাল-প্রাচীর ও উপকূলীয় খাদ্য-জালের অংশ; ছোট মাছ ও অমেরুদণ্ডীর শিকারি এবং বড় শিকারিদের খাদ্য।',
    origin: 'native',
    conservation: candidate.conservation,
    conservationBn: `বৈশ্বিক IUCN Red List শ্রেণি ${candidate.conservation}। প্রবন্ধটি স্পষ্ট করে যে বাংলাদেশের সামুদ্রিক মাছের জাতীয় IUCN মূল্যায়ন তখনো হয়নি — এটি জাতীয় অবস্থার দাবি নয়।`,
    threats: UNKNOWN_DETAIL,
    conservationActions: 'আহরণ-চাপ কমাতে আকার-ভিত্তিক নিয়ন্ত্রণ ও প্রবাল-আশ্রয় সুরক্ষা প্রাসঙ্গিক; প্রজাতি-ভিত্তিক ব্যবস্থা এই সূত্রে উল্লিখিত নয়।',
    colorTags: [], image, dataStatus: 'partial',
    sources,
  }
}

export const MORE_FISH28: Species[] = CANDIDATES.map(makeRecord)
export const MORE_FISH28_MEDIA = CANDIDATES.map((candidate) => ({
  file: `https://upload.wikimedia.org/wikipedia/commons/${candidate.uploadPath}/${encodeURIComponent(candidate.commonsFile.replace(/ /g, '_'))}`,
  subject: `${candidate.nameBn} (${candidate.nameEn})`, slug: candidate.slug, kind: 'image' as const,
  credit: candidate.credit, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(candidate.commonsFile)}`,
  license: candidate.license, licenseUrl: candidate.licenseUrl, verified: true,
  note: `Commons file page reviewed; ${candidate.note}`,
}))
