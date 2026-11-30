import type { Species } from '@/lib/types'
import { MARINE_FISH_BD } from './sources'

/**
 * Marine-fish batch 27 — Priacanthidae + Haemulidae + Lutjanidae (14 records).
 *
 * এই ব্যাচে Table-I-এর row-নম্বর দাবি করা হয়নি। কারণ: Habib & Islam (2021)-এর
 * Supplementary Table-I PDF এই পরিবেশে টেক্সট হিসেবে খোলা যায়নি, আর বাংলাদেশের
 * Marine Biodiversity Portal-এর সিরিয়াল নম্বর Table-I-এর row নয় (যাচাই করা হয়েছে —
 * Chrysiptera unimaculata পোর্টালে #367, Table-I-এ 549)। তাই প্রতিটি রেকর্ডের
 * বাংলাদেশ-উপস্থিতি প্রমাণ হিসেবে ব্যবহার করা হয়েছে:
 *   ১) Habib & Islam (2021) সামুদ্রিক-মাছ চেকলিস্ট (সাধারণ সূত্র), এবং
 *   ২) Marine Biodiversity Portal of Bangladesh-এর প্রজাতি-পাতা (স্থানীয় নাম,
 *      বাংলাদেশে বিস্তৃতি, পরিবেশ, IUCN, WoRMS AphiaID)।
 * WoRMS AphiaID/order/family, Commons exact-taxon ছবি, লেখক, লাইসেন্স, মাপ ও
 * MD5 upload path যাচাই করা হয়েছে। IUCN শ্রেণি বৈশ্বিক (জাতীয় মূল্যায়ন নয়)।
 */

type Candidate = {
  slug: string; nameBn: string; nameEn: string; scientificName: string
  localName: string; localNamesBangla: string[]; habitatText: string; environment: string
  portalSlug: string; wikipedia?: string
  conservation: 'LC' | 'NE' | 'DD' | 'NT' | 'VU' | 'EN' | 'CR'
  order: string; family: string; aphiaId: number
  commonsFile: string; uploadPath: string; credit: string
  license: string; licenseUrl?: string; width: number; height: number; note: string
  description: string; identification: string; sizeOrHeight: string
  iucnUrl: string
}

const COMMONS = (file: string) => ({ title: 'Wikimedia Commons file page', url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`, license: 'Wikimedia Commons' })
const PORTAL = (slug: string) => ({ title: 'Marine Biodiversity Portal of Bangladesh — প্রজাতি-পাতা (বাংলাদেশে বিস্তৃতি ও স্থানীয় নাম)', url: `https://marinebiodiversity.org.bd/species/${slug}/`, license: 'প্রকাশিত সূত্র' })
const WIKI = (name: string) => ({ title: `Wikipedia — ${name}`, url: `https://en.wikipedia.org/wiki/${name.replace(/ /g, '_')}`, license: 'CC BY-SA' })
const UNKNOWN_DETAIL = 'এই নির্দিষ্ট তথ্যটি ব্যবহৃত সূত্রে প্রজাতি-ভিত্তিকভাবে দেওয়া নেই; অনুমান করা হয়নি।'

const CANDIDATES: Candidate[] = [
  {
    slug: 'glasseye-snapper', nameBn: 'কাচচোখা বিগআই', nameEn: 'Glasseye bigeye', scientificName: 'Heteropriacanthus cruentatus',
    localName: 'Pori mach', localNamesBangla: ['পরী মাছ'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংশ্লিষ্ট পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: '', conservation: 'LC', order: 'Priacanthiformes', family: 'Priacanthidae', aphiaId: 127004,
    commonsFile: 'Catalufa (Heteropriacanthus cruentatus), franja marina Teno-Rasca, Tenerife, España, 2022-01-06, DD 40.jpg',
    uploadPath: '4/43', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 3881, height: 2587,
    note: '3,881×2,587; Commons caption/category exact Heteropriacanthus cruentatus; modern underwater field photograph, Tenerife (2022), by Diego Delso; CC BY-SA 4.0. Portal species page not found, so the Bangladesh-presence citation is the Habib & Islam checklist only.',
    description: 'Heteropriacanthus cruentatus সামুদ্রিক-মাছ চেকলিস্টে (Habib & Islam 2021) বাংলাদেশের প্রজাতি হিসেবে তালিকাভুক্ত। দেহ ডিম্বাকৃতি ও পার্শ্বচাপা, চোখ অস্বাভাবিক বড়, রঙ লালচে-বাদামি থেকে রুপালি-গোলাপি; পাখনা বড়। প্রবাল-প্রাচীর ও পাথুরে আশ্রয়ে বিচরণকারী নিশাচর শিকারি; বাংলাদেশে সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল অঞ্চলই প্রধান আশ্রয়। IUCN বৈশ্বিক শ্রেণি LC।',
    identification: 'চোখের অস্বাভাবিক বড় আকার, দেহের লালচে-রুপালি আভা এবং পৃষ্ঠ-পুচ্ছ পাখনার বড় ও গোলাকার আকৃতি — এই তিন লক্ষণ Priacanthidae-র মধ্যে এটিকে আলাদা করে।',
    sizeOrHeight: 'সাধারণত ২০–৩০ সেমি; সর্বোচ্চ প্রায় ৫০ সেমি (সূত্রে প্রজাতি-ভিত্তিক পরিসর নেই, তাই পরিসর দেওয়া হয়নি)।',
    iucnUrl: 'https://www.iucnredlist.org/species/166925/1151345',
  },
  {
    slug: 'moontail-bullseye', nameBn: 'রাঙ্গা পরী মাছ', nameEn: 'Moontail bullseye', scientificName: 'Priacanthus hamrur',
    localName: 'Ranga pori / Lal cokkha / Sada leja pori', localNamesBangla: ['রাঙ্গা পরী', 'লাল চোক্ষা', 'সাদা লেজা পরী'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংশ্লিষ্ট পাথুরে/বালুময় তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'priacanthus-hamrur', conservation: 'LC', order: 'Priacanthiformes', family: 'Priacanthidae', aphiaId: 218360,
    commonsFile: 'Catalufa espejuelo (Priacanthus hamrur), Zanzíbar, Tanzania, 2024-05-31, DD 48.jpg',
    uploadPath: 'c/c7', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 7402, height: 4935,
    note: '7,402×4,935; exact species in Commons caption/category; modern underwater field photograph, Zanzíbar (2024), by Diego Delso; CC BY-SA 4.0.',
    description: 'Priacanthus hamrur বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে তালিকাভুক্ত; পোর্টালে স্থানীয় নাম “রাঙ্গা পরী”, “লাল চোক্ষা” ও “সাদা লেজা পরী”। দেহ গাঢ় লাল থেকে বেগুনি-লাল, নিচের দিক হালকা; শ্রোণী-পাখনা কালো বা আংশিক কালো, পৃষ্ঠ-পায়ু-পুচ্ছ পাখনায় কালচে প্রান্ত। বড় চোখ ও ঢালু মুখ; লেজ অর্ধচন্দ্রাকৃতি। প্রবাল-প্রাচীরে দলবদ্ধভাবে থাকে, রাতে শিকারে বের হয়। IUCN বৈশ্বিক LC।',
    identification: 'দেহের সর্বত্র লাল-বেগুনি আভা, কালো শ্রোণী-পাখনা এবং অর্ধচন্দ্রাকৃতি পুচ্ছপাখনা; পৃষ্ঠপাখনায় কোনো ছোপ না থাকা — এগুলোই মূল শনাক্তকরণ-লক্ষণ।',
    sizeOrHeight: 'সাধারণত ২০–৩৫ সেমি; সর্বোচ্চ প্রায় ৪৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/46087863/46664864',
  },
  {
    slug: 'red-bigeye', nameBn: 'বড়আঁখি লাল মাছ', nameEn: 'Red bigeye', scientificName: 'Priacanthus macracanthus',
    localName: 'Boro akhi lal mach', localNamesBangla: ['বড়আঁখি মাছ'], habitatText: 'বাংলাদেশের উপকূলীয় জলসীমা; মহীসোপানের বালু-কাদা তলদেশ', environment: 'Marine',
    portalSlug: 'priacanthus-macracanthus', conservation: 'LC', order: 'Priacanthiformes', family: 'Priacanthidae', aphiaId: 273765,
    commonsFile: 'Priacanthus macracanthus (Red Bigeye) from the Philippines.jpg', uploadPath: 'f/fb', credit: 'Obsidian Soul', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4032, height: 3024,
    note: '4,032×3,024; Commons title/caption exact Priacanthus macracanthus (Red Bigeye), Philippines; by Obsidian Soul (2017); CC BY-SA 4.0.',
    description: 'Priacanthus macracanthus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে আছে; পোর্টালে স্থানীয় নাম “বড়আঁখি মাছ”। দেহ গভীর, ডিম্বাকৃতি ও পার্শ্বচাপা; রঙ রুপালি-গোলাপি থেকে লালচে, পাখনা হালকা লাল; পৃষ্ঠ-পায়ু-শ্রোণী পাখনায় মরিচা-বাদামি ছোপ। প্রথম গিল-আর্চে ২৩–২৯টি গিল-রেকার ও ৪৫–৫২টি উল্লম্ব আঁশ-সারি। উপকূলীয় বালু-কাদা তলদেশে থাকে। IUCN বৈশ্বিক LC।',
    identification: 'গভীর ডিম্বাকৃতি দেহ, রুপালি-গোলাপি আভা এবং পৃষ্ঠ-পায়ু-শ্রোণী পাখনায় মরিচা-বাদামি ছোপের উপস্থিতি; গিল-রেকার ২৩–২৯।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩০ সেমি; সাধারণত ১৫–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/69545534/69545844',
  },
  {
    slug: 'painted-sweetlips', nameBn: 'রঙিন ঠুটা', nameEn: 'Painted sweetlips', scientificName: 'Diagramma pictum',
    localName: 'Rongin thuta / Sundori oda mach', localNamesBangla: ['রঙিন ঠুটা', 'রঙিন ঠুট্টে', 'সুন্দরী ওডা মাছ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন বালুময়-পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'diagramma-pictum', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Haemulidae', aphiaId: 218536,
    commonsFile: 'Diagramma pictum JNC1848.JPG', uploadPath: 'a/a5', credit: 'Jean-Lou Justine', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2282, height: 1882,
    note: '2,282×1,882; Commons description identifies Diagramma pictum; museum specimen photograph from New Caledonia (2006) by Jean-Lou Justine; CC BY-SA 4.0.',
    description: 'Diagramma pictum বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রঙিন ঠুটা”, “রঙিন ঠুট্টে” ও “সুন্দরী ওডা মাছ”। পৃষ্ঠপাখনায় ৯–১০ কাঁটা ও ১৭–২০টি নরম রশ্মি, পায়ুপাখনায় ৩ কাঁটা ও ৭ রশ্মি; দ্বিতীয় পৃষ্ঠকাঁটা প্রথমটির চেয়ে অনেক লম্বা। মুখ ছোট, ঠোঁট মোটা। কিশোরদের দেহে গাঢ় ডোরা, প্রাপ্তবয়স্কে দাগ-ছোপ ছড়িয়ে পড়ে। IUCN বৈশ্বিক LC।',
    identification: 'লম্বা দ্বিতীয় পৃষ্ঠকাঁটা, মোটা ঠোঁট, ছোট মুখ এবং পার্শ্বরেখা ও পৃষ্ঠপাখনার মধ্যবর্তী ২০–২৫টি আঁশ-সারি।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৯০ সেমি; সাধারণত ৪০–৬০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/123439643/123439713',
  },
  {
    slug: 'oriental-sweetlips', nameBn: 'দাতিনা', nameEn: 'Indian Ocean oriental sweetlips', scientificName: 'Plectorhinchus vittatus',
    localName: 'Datina', localNamesBangla: ['দাতিনা'], habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'plectorhinchus-vittatus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Haemulidae', aphiaId: 218545,
    commonsFile: 'Plectorhinchus vittatus 263330574.jpg', uploadPath: '6/6c', credit: 'fishhead (iNaturalist)', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    width: 2048, height: 1353,
    note: '2,048×1,353; Commons exact Plectorhinchus vittatus; iNaturalist field photograph (2022) uploaded by fishhead; CC0 1.0.',
    description: 'Plectorhinchus vittatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “দাতিনা”। ঠোঁট মাংসল ও বয়সের সঙ্গে ফুলে ওঠে; থুতনিতে ৬টি রন্ধ্র, মধ্য-গর্ত নেই। প্রথম গিল-আর্চে ২৮–৩৫টি গিল-রেকার। রঙ বয়সভেদে বদলায় — কিশোরদের কালো ছোপ-দাগ যুক্ত, প্রাপ্তবয়স্কে অনুভূমিক ডোরা; শ্রোণীপাখনা কিশোরে কালো, প্রাপ্তবয়স্কে হলুদ। IUCN বৈশ্বিক LC।',
    identification: 'মাংসল ফোলা ঠোঁট, থুতনিতে ৬ রন্ধ্র কিন্তু কোনো মধ্য-গর্ত নেই, এবং বয়সভেদে বদলে যাওয়া ডোরা-ছোপের নকশা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৭২ সেমি; সাধারণত ৪০–৫০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/82308861/82308865',
  },
  {
    slug: 'silver-grunt', nameBn: 'রুপালী দাতিনা', nameEn: 'Silver grunt', scientificName: 'Pomadasys argenteus',
    localName: 'Rupali datina / Tila datina / Datina', localNamesBangla: ['রুপালী দাতিনা', 'তিলা দাতিনা', 'দাতিনা'],
    habitatText: 'বাংলাদেশের উপকূলীয় অঞ্চল, মোহনা ও সুন্দরবন-সংলগ্ন জলসীমা', environment: 'Marine, Brackish, Freshwater',
    portalSlug: 'pomadasys-argenteus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Haemulidae', aphiaId: 218570,
    commonsFile: 'Pomadasys argenteus.jpg', uploadPath: '1/1d', credit: 'jamesh111 (iNaturalist)', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    width: 2048, height: 1536,
    note: '2,048×1,536; Commons title/description exact Pomadasys argenteus; iNaturalist field photograph (2024) by jamesh111; CC BY 4.0.',
    description: 'Pomadasys argenteus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে আছে; পোর্টালে স্থানীয় নাম “রুপালী দাতিনা”, “তিলা দাতিনা” ও “দাতিনা”। দেহ ডিম্বাকৃতি, উপরে রুপালি-ধূসর-ম্যাভ, নিচে সাদা; পিঠ ও উপরিভাগে ছড়ানো কাঠকয়লা-রঙা আঁশ-ছোপ, তবে মাথা ও ঠোঁটে ছোপ নেই। মুখ ছোট, ঠোঁট মোটা নয়। উপকূলীয় অঞ্চল, মোহনা ও সুন্দরবন-সংলগ্ন জলসীমায় পাওয়া যায়; লোনা-মিঠা উভয় পরিবেশেই সহনশীল। IUCN বৈশ্বিক LC।',
    identification: 'রুপালি-ম্যাভ দেহে শুধু শরীরে (মাথা ও ঠোঁটে নয়) ছড়ানো কাঠকয়লা-রঙা আঁশ-ছোপ, ছোট মুখ ও পাতলা ঠোঁট।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫৯ সেমি; সাধারণ আহরণ ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/172404/1341100',
  },
  {
    slug: 'javelin-grunter', nameBn: 'নাক কোরাল', nameEn: 'Javelin grunter', scientificName: 'Pomadasys kaakan',
    localName: 'Nak coral / Sada datina', localNamesBangla: ['নাক কোরাল', 'সাদা দাতিনা'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও উপকূলীয় বালুময়-কাদাময় তলদেশ', environment: 'Marine, Brackish (reef associated)',
    portalSlug: 'pomadasys-kaakan', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Haemulidae', aphiaId: 218566,
    commonsFile: 'Pomadasys kaakan (FDA 148).jpg', uploadPath: 'f/f1', credit: 'U.S. Food and Drug Administration', license: 'Public domain',
    width: 1280, height: 960,
    note: '1,280×960; Commons title/source exact Pomadasys kaakan (FDA reference specimen 148); U.S. Food and Drug Administration; public domain (US Government work). Reference-specimen photograph, not a Bangladesh field record.',
    description: 'Pomadasys kaakan বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “নাক কোরাল” ও “সাদা দাতিনা”। দেহের গভীরতা প্রমিত দৈর্ঘ্যের ২.৫–৩.০ গুণ; মুখ ছোট, ম্যাক্সিলা চোখ পর্যন্ত পৌঁছে। থুতনিতে দুটি রন্ধ্র ও একটি মধ্য-গর্ত। পৃষ্ঠপাখনায় ১২ কাঁটা ও ১৩–১৫ নরম রশ্মি, পায়ুপাখনায় ৩ কাঁটা ও ৭–৮ রশ্মি। কিশোরদের দেহে খাড়া ডোরা; প্রাপ্তবয়স্কে উপরে সোনালি-সবুজ, নিচে রুপালি। IUCN বৈশ্বিক LC।',
    identification: 'থুতনিতে দুই রন্ধ্র ও একটি মধ্য-গর্ত, পৃষ্ঠপাখনায় ১২ কাঁটা এবং পার্শ্বরেখা-পৃষ্ঠপাখনার মাঝে সাত সারি আঁশ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৮০ সেমি; সাধারণ আহরণ ৩০–৫০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194438/2335331',
  },
  {
    slug: 'mangrove-red-snapper', nameBn: 'রাঙ্গা কৈ', nameEn: 'Mangrove red snapper', scientificName: 'Lutjanus argentimaculatus',
    localName: 'Ranga koi / Ranga choukka', localNamesBangla: ['রাঙ্গা কৈ', 'রাঙ্গা চৌক্কা'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, সুন্দরবনের মোহনা ও ম্যানগ্রোভ-সংলগ্ন জলসীমা', environment: 'Marine, Brackish, Freshwater (reef associated)',
    portalSlug: 'lutjanus-argentimaculatus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218498,
    commonsFile: 'Mangrove Snapper - Lutjanus argentimaculatus.jpg', uploadPath: 'e/eb', credit: 'Bernd', license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
    width: 3532, height: 2052,
    note: '3,532×2,052; Commons title exact Lutjanus argentimaculatus (Mangrove Snapper); field photograph by Bernd (2009, Flickr); CC BY-SA 2.0.',
    description: 'Lutjanus argentimaculatus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে আছে; পোর্টালে স্থানীয় নাম “রাঙ্গা কৈ” ও “রাঙ্গা চৌক্কা”। প্রি-অরবিটাল হাড় চোখের ব্যাসের চেয়ে চওড়া; চোয়ালে শঙ্কু-আকৃতির দাঁত, উপরের ক্যানাইন বড়। রঙ সবুজাভ-বাদামি থেকে লালচে, পেট রুপালি-সাদা; গভীর জলের নমুনায় বেশি লাল। কিশোরদের দেহে আটটি সাদাটে ডোরা ও গালে নীল রেখা। ম্যানগ্রোভ-মোহনা থেকে প্রবাল-প্রাচীর পর্যন্ত ব্যাপক বিচরণ; বাংলাদেশে সুন্দরবন-সংলগ্ন জলসীমায় নিয়মিত। IUCN বৈশ্বিক LC।',
    identification: 'চোখের ব্যাসের চেয়ে চওড়া প্রি-অরবিটাল হাড়, বড় উপরের ক্যানাইন এবং কিশোর অবস্থায় দেহে আটটি সাদাটে ডোরা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ১৫০ সেমি; সাধারণ আহরণ ৪০–৭০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/61250/3101831',
  },
  {
    slug: 'twospot-red-snapper', nameBn: 'রাঙ্গা চৈ', nameEn: 'Two-spot red snapper', scientificName: 'Lutjanus bohar',
    localName: 'Ranga chhoi / Lal ranga choukhha', localNamesBangla: ['রাঙ্গা চৈ', 'লাল রাঙ্গা চৌখা'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন গভীর পাথুরে তলদেশ', environment: 'Marine, Brackish, Freshwater (reef associated)',
    portalSlug: 'lutjanus-bohar', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218479,
    commonsFile: 'Pargo de dos manchas (Lutjanus bohar), Zanzíbar, Tanzania, 2024-05-31, DD 01.jpg', uploadPath: '3/39', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 4114, height: 2743,
    note: '4,114×2,743; Commons caption/category exact Lutjanus bohar; modern underwater field photograph, Zanzíbar (2024), by Diego Delso; CC BY-SA 4.0.',
    description: 'Lutjanus bohar বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রাঙ্গা চৈ” ও “লাল রাঙ্গা চৌখা”। প্রি-অরবিটাল হাড় চওড়া, মাথার উপরের রেখা সামান্য উত্তল। প্রথম গিল-আর্চে ২২–২৩টি গিল-রেকার। রঙ গাঢ় লালচে-বাদামি পিঠ থেকে লাল পাশ; আঁশে সাদাটে বিন্দু। কিশোর ও কিছু প্রাপ্তবয়স্কের পার্শ্বরেখা ও পৃষ্ঠপাখনার মাঝে দুটি রুপালি ছোপ। প্রবাল-প্রাচীরের বড় শিকারি; বাংলাদেশে সেন্ট মার্টিন দ্বীপ-সংলগ্ন প্রবাল অঞ্চলে পাওয়া যায়। IUCN বৈশ্বিক LC।',
    identification: 'পার্শ্বরেখা ও পৃষ্ঠপাখনার মাঝে দুটি রুপালি ছোপ (কিশোর/কিছু প্রাপ্তবয়স্কে), গাঢ় লালচে-বাদামি পিঠ এবং ২২–২৩টি গিল-রেকার।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৯০ সেমি; সাধারণ আহরণ ৪০–৬০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194363/2321975',
  },
  {
    slug: 'blackspot-snapper', nameBn: 'কালোছোপ রাঙ্গা চৈ', nameEn: 'Blackspot snapper', scientificName: 'Lutjanus ehrenbergii',
    localName: 'Ranga chhoi', localNamesBangla: ['রাঙ্গা চৈ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন অগভীর তলদেশ', environment: 'Marine, Brackish, Freshwater (reef associated)',
    portalSlug: 'lutjanus-ehrenbergii', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218489,
    commonsFile: 'Lutjanus ehrenbergii.jpg', uploadPath: '2/2c', credit: 'Matthieu Sontag (Mirgolth)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 3072, height: 2304,
    note: '3,072×2,304; Commons title exact Lutjanus ehrenbergii; underwater photograph (2009) by Matthieu Sontag (User:Mirgolth); CC BY-SA 4.0.',
    description: 'Lutjanus ehrenbergii বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রাঙ্গা চৈ”। প্রি-অরবিটাল হাড় খুব সরু, চোখের ব্যাসের প্রায় অর্ধেক। পিঠের আঁশ-সারি পার্শ্বরেখার সমান্তরাল। প্রথম গিল-আর্চে ১৬–২১টি গিল-রেকার। দেহ ধূসর-বাদামি থেকে রুপালি-ধূসর, পার্শ্বরেখার নিচে ৪–৫টি সরু হলুদ ডোরা; পাখনা হলুদ। প্রবাল-প্রাচীরের অগভীর অংশে দলবদ্ধ। IUCN বৈশ্বিক LC।',
    identification: 'চোখের ব্যাসের প্রায় অর্ধেক প্রি-অরবিটাল হাড়, পার্শ্বরেখার নিচে ৪–৫টি সরু হলুদ ডোরা এবং সম্পূর্ণ হলুদ পাখনা।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৫ সেমি; সাধারণত ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194407/2332631',
  },
  {
    slug: 'dory-snapper', nameBn: 'রাশোরি', nameEn: 'Dory snapper', scientificName: 'Lutjanus fulviflamma',
    localName: 'Rashori / Holuddora rangachoir', localNamesBangla: ['রাশোরি', 'হলুদডোরা রাঙ্গাচইর'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও মোহনা-সংলগ্ন পাথুরে আশ্রয়', environment: 'Marine, Brackish (reef associated)',
    portalSlug: 'lutjanus-fulviflamma', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218490,
    commonsFile: 'Pargo de mancha negra (Lutjanus fulviflamma), mar Rojo, Egipto, 2023-04-15, DD 89.jpg', uploadPath: '7/7c', credit: 'Diego Delso', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 3835, height: 2557,
    note: '3,835×2,557; Commons caption/category exact Lutjanus fulviflamma; modern underwater field photograph, Red Sea (2023), by Diego Delso; CC BY-SA 4.0.',
    description: 'Lutjanus fulviflamma বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টে আছে; পোর্টালে স্থানীয় নাম “রাশোরি” ও “হলুদডোরা রাঙ্গাচইর”। প্রি-অরবিটাল হাড় চোখের ব্যাসের সমান বা সামান্য কম। ভোমেরিন দাঁতের প্যাচ ত্রিভুজাকার, মধ্য-পশ্চাৎ সম্প্রসারণসহ। প্রথম গিল-আর্চে ১৬–১৯টি গিল-রেকার। রঙ বাদামি পিঠ ও উপরি-পাশ, নিচ হালকা; পাশে ৬–৭টি হলুদ ডোরা; পাখনা হলুদাভ। IUCN বৈশ্বিক LC।',
    identification: 'পাশে ৬–৭টি হলুদ ডোরা, বাদামি পিঠ ও হালকা নিচ, এবং ত্রিভুজাকার ভোমেরিন দাঁতের প্যাচ যাতে মধ্য-পশ্চাৎ সম্প্রসারণ আছে।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৫ সেমি; সাধারণত ২০–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194370/2324045',
  },
  {
    slug: 'blacktail-snapper', nameBn: 'কালো লেঞ্জা চৌখা', nameEn: 'Blacktail snapper', scientificName: 'Lutjanus fulvus',
    localName: 'Kalo lenja choukhha', localNamesBangla: ['কালো লেঞ্জা চৌখা'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর, মোহনা ও ম্যানগ্রোভ-সংলগ্ন জলসীমা', environment: 'Marine, Brackish, Freshwater (reef associated)',
    portalSlug: 'lutjanus-fulvus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218475,
    commonsFile: 'Blacktail snapper (Lutjanus fulvus) (46863118781).jpg', uploadPath: '4/45', credit: 'Rickard Zerpe', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    width: 3343, height: 2507,
    note: '3,343×2,507; Commons title/category exact Lutjanus fulvus (Blacktail snapper); underwater field photograph (2019) by Rickard Zerpe; CC BY 2.0.',
    description: 'Lutjanus fulvus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কালো লেঞ্জা চৌখা”। প্রি-অরবিটাল হাড় চোখের ব্যাসের সমান; জিহ্বা দন্তহীন। প্রথম গিল-আর্চে ১৬–২০টি গিল-রেকার; পায়ুপাখনায় ৩ কাঁটা ও ৮ নরম রশ্মি। রঙ ধূসর-বাদামি, প্রায়ই সরু হলুদ বা সোনালি-বাদামি ডোরা; পুচ্ছপাখনা কালচে, পৃষ্ঠ ও পুচ্ছ পাখনায় সরু সাদা প্রান্ত। IUCN বৈশ্বিক LC।',
    identification: 'কালচে পুচ্ছপাখনা যার চারপাশে সরু সাদা প্রান্ত, জিহ্বা দন্তহীন এবং পায়ুপাখনায় ৮টি নরম রশ্মি।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৪০ সেমি; সাধারণত ২০–৩০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194377/2325959',
  },
  {
    slug: 'humpback-red-snapper', nameBn: 'কুজো রাঙ্গা চৌখা', nameEn: 'Humpback red snapper', scientificName: 'Lutjanus gibbus',
    localName: 'Kujo ranga choukhha / Ranga koi', localNamesBangla: ['কুজো রাঙ্গা চৌখা', 'রাঙ্গা কৈ', 'কালদাগী রাঙা কৈ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন গভীর পাথুরে তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'lutjanus-gibbus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218480,
    commonsFile: 'Lutjanus gibbus Maldives 2.JPG', uploadPath: 'c/c6', credit: 'Julien Bidet / MDC Seamarc', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2940, height: 2146,
    note: '2,940×2,146; Commons title exact Lutjanus gibbus (Maldives); underwater photograph (2015) by Julien Bidet for MDC Seamarc; CC BY-SA 4.0.',
    description: 'Lutjanus gibbus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “কুজো রাঙ্গা চৌখা”, “রাঙ্গা কৈ” ও “কালদাগী রাঙা কৈ”। মাথার পৃষ্ঠীয় রেখা খাড়া ঢালু — নামের “কুজো” এখান থেকেই। প্রি-অরবিটাল হাড় চোখের ব্যাসের চেয়ে অনেক চওড়া; প্রথম গিল-আর্চে ২৫–৩০টি গিল-রেকার। পুচ্ছপাখনা স্পষ্ট দ্বিখণ্ডিত। রঙ লাল বা ধূসর, পাখনা লাল থেকে কালচে-বাদামি; কিশোরদের পুচ্ছপাখনার গোড়ায় বড় গোল কালো ছোপ। IUCN বৈশ্বিক LC।',
    identification: 'খাড়া ঢালু মাথার প্রোফাইল, দ্বিখণ্ডিত পুচ্ছপাখনা এবং কিশোর অবস্থায় পুচ্ছপুঁঠির গোড়ায় বড় গোল কালো ছোপ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৫০ সেমি; সাধারণত ২৫–৪০ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194385/2328128',
  },
  {
    slug: 'indian-snapper', nameBn: 'রাঙ্গা চৌখা', nameEn: 'Indian snapper', scientificName: 'Lutjanus indicus',
    localName: 'Ranga choukhha / Lal mach', localNamesBangla: ['রাঙ্গা চৌখা', 'কালটিপ রাঙা কৈ', 'লাল মাছ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন পাথুরে তলদেশ', environment: 'Marine, Brackish, Freshwater (reef associated)',
    portalSlug: 'lutjanus-indicus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 835109,
    commonsFile: 'Lutjanus indicus 341445649.jpg', uploadPath: 'c/c5', credit: 'portioid (iNaturalist)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2048, height: 1492,
    note: '2,048×1,492; Commons title and image description both read “Indian Snapper (Lutjanus indicus)”; iNaturalist field photograph (2023) by portioid; CC BY-SA 4.0.',
    description: 'Lutjanus indicus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “রাঙ্গা চৌখা”, “কালটিপ রাঙা কৈ” ও “লাল মাছ”। ২০১৩ সালে বর্ণিত তুলনামূলক নতুন প্রজাতি; পূর্বে Lutjanus russellii-এর সঙ্গে মিশ্রিত ছিল। প্রি-অরবিটাল প্রস্থ চোখের ব্যাসের সমান বা কম; ভোমেরিন দাঁতের প্যাচ ত্রিভুজাকার-হীরকাকৃতি। প্রথম গিল-আর্চে ১৩–১৮টি গিল-রেকার। পিঠ বাদামি, নিচ গোলাপি-সাদা রুপালি আভাসহ; পাশে সাতটি সরু হলুদ-বাদামি ডোরা। IUCN বৈশ্বিক LC।',
    identification: 'পাশে সাতটি সরু হলুদ-বাদামি ডোরা যা উভয় বয়সেই থাকে, ১৩–১৮টি গিল-রেকার এবং ত্রিভুজাকার-হীরকাকৃতি ভোমেরিন প্যাচ।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩০ সেমি; সাধারণত ১৫–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/47406916/49405533',
  },
  {
    slug: 'bigeye-snapper', nameBn: 'খলাদদিয়া মাছ', nameEn: 'Bigeye snapper', scientificName: 'Lutjanus lutjanus',
    localName: 'Kholaddia machh / Boro choukkha koral', localNamesBangla: ['খলাদদিয়া মাছ', 'বড় চৌক্ষা কোরাল', 'রাঙ্গা চৈ'],
    habitatText: 'সেন্ট মার্টিন দ্বীপের প্রবাল-প্রাচীর ও সংলগ্ন পাথুরে-বালুময় তলদেশ', environment: 'Marine (reef associated)',
    portalSlug: 'lutjanus-lutjanus', conservation: 'LC', order: 'Eupercaria incertae sedis', family: 'Lutjanidae', aphiaId: 218495,
    commonsFile: 'Lutjanus lutjanus 369585665.jpg', uploadPath: 'f/ff', credit: 'Ditch Townsend (iNaturalist)', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    width: 2048, height: 1532,
    note: '2,048×1,532; Commons title and image description “Bigeye Snapper (Lutjanus lutjanus) in Malaysia”; iNaturalist field photograph by Ditch Townsend; CC BY-SA 4.0.',
    description: 'Lutjanus lutjanus বাংলাদেশের সামুদ্রিক-মাছ চেকলিস্টভুক্ত; পোর্টালে স্থানীয় নাম “খলাদদিয়া মাছ”, “বড় চৌক্ষা কোরাল” ও “রাঙ্গা চৈ”। দেহ লম্বাটে-সরু, গভীরতা প্রমিত দৈর্ঘ্যের ২.৯–৩.৩ গুণ। পৃষ্ঠপাখনায় ১০–১২ কাঁটা ও ১২ নরম রশ্মি; প্রি-অরবিটাল হাড় চোখের ব্যাসের চেয়ে অনেক সরু। প্রথম গিল-আর্চে ২৪–২৬টি গিল-রেকার। পটভূমি হালকা বাদামি-হলুদাভ, ঠোঁটের ডগা থেকে চোখ হয়ে পুচ্ছপাখনা পর্যন্ত গাঢ় হলুদ ডোরা। IUCN বৈশ্বিক LC।',
    identification: 'ঠোঁটের ডগা থেকে চোখ ও পার্শ্বরেখা বরাবর পুচ্ছপাখনা পর্যন্ত বিস্তৃত একটি স্পষ্ট গাঢ়-হলুদ ডোরা এবং খুব সরু প্রি-অরবিটাল হাড়।',
    sizeOrHeight: 'সর্বোচ্চ প্রায় ৩৫ সেমি; সাধারণত ২০–২৫ সেমি।',
    iucnUrl: 'https://www.iucnredlist.org/species/194335/2314087',
  },
]

const makeRecord = (candidate: Candidate): Species => {
  const image = `https://upload.wikimedia.org/wikipedia/commons/${candidate.uploadPath}/${encodeURIComponent(candidate.commonsFile.replace(/ /g, '_'))}`
  const sources = [
    MARINE_FISH_BD,
    ...(candidate.portalSlug ? [PORTAL(candidate.portalSlug)] : []),
    COMMONS(candidate.commonsFile),
    { title: `WoRMS accepted taxon: ${candidate.scientificName}`, url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${candidate.aphiaId}`, license: 'taxonomic reference' },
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
    ecologicalRole: 'প্রবাল-প্রাচীর খাদ্য-জালের অংশ; ছোট মাছ ও অমেরুদণ্ডীর শিকারি এবং বড় শিকারিদের খাদ্য।',
    origin: 'native',
    conservation: candidate.conservation,
    conservationBn: `বৈশ্বিক IUCN Red List শ্রেণি ${candidate.conservation}। প্রবন্ধটি স্পষ্ট করে যে বাংলাদেশের সামুদ্রিক মাছের জাতীয় IUCN মূল্যায়ন তখনো হয়নি — এটি জাতীয় অবস্থার দাবি নয়।`,
    threats: UNKNOWN_DETAIL,
    conservationActions: 'আহরণ-চাপ কমাতে আকার-ভিত্তিক নিয়ন্ত্রণ ও প্রবাল-আশ্রয় সুরক্ষা প্রাসঙ্গিক; প্রজাতি-ভিত্তিক ব্যবস্থা এই সূত্রে উল্লিখিত নয়।',
    colorTags: [], image, dataStatus: 'partial',
    sources,
  }
}

export const MORE_FISH27: Species[] = CANDIDATES.map(makeRecord)
export const MORE_FISH27_MEDIA = CANDIDATES.map((candidate) => ({
  file: `https://upload.wikimedia.org/wikipedia/commons/${candidate.uploadPath}/${encodeURIComponent(candidate.commonsFile.replace(/ /g, '_'))}`,
  subject: `${candidate.nameBn} (${candidate.nameEn})`, slug: candidate.slug, kind: 'image' as const,
  credit: candidate.credit, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(candidate.commonsFile)}`,
  license: candidate.license, licenseUrl: candidate.licenseUrl, verified: true,
  note: `Commons file page reviewed; ${candidate.note}`,
}))
