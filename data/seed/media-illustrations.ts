/**
 * §12 — প্রকল্পের নিজস্ব চিত্রণগুলোর লাইসেন্স রেকর্ড।
 *
 * দুই ধরনের ফাইল আছে, দুটিই AI-সহায়তায় তৈরি এবং প্রকল্পের জন্যই রাখা:
 *
 * ১) `public/illustrations/landscapes/` — তিনটি ছবি শুধু **সাধারণ দৃষ্টান্ত**:
 *    কোনও নির্দিষ্ট নদী/বন/পাহাড়ের বাস্তব ছবি নয়; এবং তালিকা-১ থেকে যোগ করা তিনটি স্থানের
 *    (খোয়াই নদী, সাতভাইখুম, দেবতার পাহাড়) প্রতিনিধিত্বমূলক চিত্রণ — নির্দিষ্ট স্থানের বাস্তব ছবি নয়।
 * ২) `public/illustrations/species/` — যেসব প্রজাতির কোনো মুক্ত-লাইসেন্স (CC0 / CC BY / CC BY-SA)
 *    ছবি পাওয়া যায়নি, তাদের **প্রতিনিধিত্বমূলক চিত্রণ**: কোনো নির্দিষ্ট নমুনার প্রকৃত ছবি নয়,
 *    প্রজাতির সাধারণ চেহারা বোঝার জন্য।
 * ৩) `public/illustrations/species-realistic/` — একই ধরনের প্রজাতির **রিয়েলস্টিক চিত্রণ** (ধাপ ২):
 *    আসল আলোকচিত্রের মতো দেখতে, তবুও AI-সহায়তায় তৈরি — কোনো প্রকৃত ছবি বা নির্দিষ্ট নমুনার ছবি নয়।
 *    তাই এগুলোর ব্যাজ ও নোট আরও স্পষ্ট: “AI-চিত্রণ · প্রকৃত ছবি নয়”।
 *
 * তাই এগুলোর উৎস ও মালিকানা জানা — কিন্তু এগুলোকে প্রামাণ্যচিত্র (documentary) ছবি হিসেবে দেখানো যাবে না;
 * সেই কথা `subject` ও `note`-এ স্পষ্ট লেখা আছে এবং কার্ডে ব্যাজ ও প্রজাতির পাতায় আলাদা নোট দেখানো হয়।
 * মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করতে হবে এবং প্রজাতির
 * রেকর্ডে `image` বদলে দিতে হবে।
 *
 * এই ফাইলটি হাতে রক্ষণাবেক্ষণ করা হয় (media-licenses.ts স্ক্রিপ্টে তৈরি হয়,
 * তাই সেখানে হাত না দিয়ে আলাদা রাখা হয়েছে)।
 */
import type { MediaLicense } from './media-licenses'
// চেকলিস্ট রেকর্ডের চিত্রণ (স্বয়ংক্রিয়ভাবে তৈরি: build_checklist_seed.py)
import { CHECKLIST_ILLUSTRATION_LICENSES } from './checklist-illustrations'

const CREDIT = 'রূপসী বাংলা — প্রকল্পের জন্য তৈরি সাধারণ চিত্রণ (AI-সহায়তায়)'
const SOURCE = 'https://github.com/abdurrahman58nayem/ruposhibangla/blob/main/public/illustrations/landscapes/README.md'
const LICENSE = 'প্রকল্পের নিজস্ব চিত্রণ'
const NOTE =
  'এটি নির্দিষ্ট কোনও স্থানের বাস্তব ছবি নয় — শুধুই সাধারণ দৃষ্টান্ত। বাস্তব, লাইসেন্সকৃত ছবি পাওয়া গেলে একই পথে ফাইল প্রতিস্থাপন করুন।'

/** স্থানের সাধারণ চিত্রণ (আগের তিনটি রেকর্ড — অপরিবর্তিত) */
const LANDSCAPE_ILLUSTRATION_LICENSES: MediaLicense[] = [
  {
    file: '/illustrations/landscapes/river-placeholder.jpg',
    subject: 'নদী ও জলাভূমি — সাধারণ চিত্রণ',
    slug: '',
    kind: 'image',
    credit: CREDIT,
    source: SOURCE,
    license: LICENSE,
    verified: true,
    note: NOTE,
  },
  {
    file: '/illustrations/landscapes/forest-placeholder.jpg',
    subject: 'বন ও ম্যানগ্রোভ — সাধারণ চিত্রণ',
    slug: '',
    kind: 'image',
    credit: CREDIT,
    source: SOURCE,
    license: LICENSE,
    verified: true,
    note: NOTE,
  },
  {
    file: '/illustrations/landscapes/hills-placeholder.jpg',
    subject: 'পাহাড় ও পাহাড়ি অঞ্চল — সাধারণ চিত্রণ',
    slug: '',
    kind: 'image',
    credit: CREDIT,
    source: SOURCE,
    license: LICENSE,
    verified: true,
    note: NOTE,
  },
]

/* ------------------------------------------------------------------ */
/* প্রজাতির প্রতিনিধিত্বমূলক চিত্রণ — ধাপ ১ (২০২৬-১২-১০)                 */
/* ------------------------------------------------------------------ */

const SPECIES_CREDIT = 'রূপসী বাংলা — প্রকল্পের জন্য তৈরি প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায়)'
/** সাইটের নিজস্ব পথ — শাখা মার্জ না হওয়া পর্যন্তও লিংকটি কাজ করে (public/ থেকে সরাসরি পরিবেশিত) */
const SPECIES_SOURCE = '/illustrations/species/README.md'
const SPECIES_NOTE =
  'প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায় তৈরি) — কোনো নির্দিষ্ট নমুনার প্রকৃত ছবি নয়, প্রজাতির সাধারণ চেহারা বোঝার জন্য। প্রকল্পের নিজস্ব সৃষ্টি, তাই লাইসেন্স-রেকর্ড যাচাইকৃত। মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করুন।'

/**
 * প্রতিটি এন্ট্রির ফাইল: `public/illustrations/species/<slug>.jpg`।
 * নতুন চিত্রণ যোগ করতে এখানে এন্ট্রি দিন এবং প্রজাতির রেকর্ডে `image` বসান।
 */
const SPECIES_ILLUSTRATIONS: { slug: string; subject: string }[] = [
  { slug: 'lomshomukhi-badur', subject: 'লোমশমুখী বাদুড় (Myotis annectans) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'moru-holud-badur', subject: 'মরু হলুদ বাদুড় (Scotoecus pallidus) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'dormers-pipistrelle', subject: 'ডরমার্স পিপিস্ট্রেল (Scotozous dormeri) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'redtail-scad', subject: 'রেডটেইল স্ক্যাড মাছ (Decapterus kurroides) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'indian-deepwater-dragonet', subject: 'ইন্ডিয়ান ডিপওয়াটার ড্রাগনেট (Callionymus carebares) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'sackfish', subject: 'স্যাকফিশ (Neoepinnula orientalis) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'ganges-hairtail', subject: 'গ্যাঞ্জেস হেয়ারটেইল (Trichiurus gangeticus) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'gaper', subject: 'গ্যাপার মাছ (Champsodon capensis) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'doublespot-grubfish', subject: 'ডাবলস্পট গ্রাবফিশ (Parapercis diplospilus) — প্রতিনিধিত্বমূলক চিত্রণ' },
  { slug: 'tara-gajar', subject: 'তাঁরা গজার (Uranoscopus marmoratus) — প্রতিনিধিত্বমূলক চিত্রণ' },
]

const SPECIES_ILLUSTRATION_LICENSES: MediaLicense[] = SPECIES_ILLUSTRATIONS.map((entry) => ({
  file: `/illustrations/species/${entry.slug}.jpg`,
  subject: entry.subject,
  slug: entry.slug,
  kind: 'image',
  credit: SPECIES_CREDIT,
  source: SPECIES_SOURCE,
  license: LICENSE,
  verified: true,
  note: SPECIES_NOTE,
}))

/* ------------------------------------------------------------------ */
/* প্রজাতির রিয়েলস্টিক চিত্রণ — ধাপ ২ (২০২৬-১২-১০)                    */
/* ------------------------------------------------------------------ */

const REALISTIC_CREDIT = 'রূপসী বাংলা — প্রকল্পের জন্য তৈরি রিয়েলস্টিক চিত্রণ (AI-সহায়তায়; প্রকৃত আলোকচিত্র নয়)'
const REALISTIC_SOURCE = '/illustrations/species-realistic/README.md'
const REALISTIC_NOTE =
  'রিয়েলস্টিক চিত্রণ (AI-সহায়তায় তৈরি) — আসল আলোকচিত্রের মতো দেখতে হলেও এটি কোনো প্রকৃত ছবি বা নির্দিষ্ট নমুনার ছবি নয়; প্রজাতির সাধারণ চেহারা বোঝার জন্য প্রকল্পের নিজস্ব সৃষ্টি। ছবির দৃশ্যপট (পানি, তলদেশ, জাহাজের ডেক) কাল্পনিক। মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করুন।'

/**
 * প্রতিটি এন্ট্রির ফাইল: `public/illustrations/species-realistic/<slug>.jpg`।
 * নতুন চিত্রণ যোগ করতে এখানে এন্ট্রি দিন এবং প্রজাতির রেকর্ডে `image` বসান।
 */
const REALISTIC_ILLUSTRATIONS: { slug: string; subject: string }[] = [
  { slug: 'whitemouth-jack', subject: 'সাদামুখ চাঁন্দা (Uraspis uraspis) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'profundus-dragonet', subject: 'প্রফান্ডাস ড্রাগনেট (Callionymus profundus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'arrow-dragonet', subject: 'অ্যারো ড্রাগনেট (Callionymus sagitta) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'smallhead-hairtail', subject: 'ছোটমাথা ছুরি (Eupleurogrammus muticus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'streaked-seerfish', subject: 'স্ট্রিকড সিয়ারফিশ (Scomberomorus lineolatus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'whitespot-sandsmelt', subject: 'সাদাফোঁটা বাইলা মাছ (Parapercis alboguttata) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'tailspot-duckbill', subject: 'চেপ্টা বাইলা (Bembrops caudimacula) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'two-spined-yellowtail-stargazer', subject: 'সোনালী তারামুখী (Uranoscopus cognatus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'fuscomaculatus-stargazer', subject: 'ফুসকোম্যাকুলেটাস স্টারগেজার (Uranoscopus fuscomaculatus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'guttatus-stargazer', subject: 'ফোটন মাছ (Uranoscopus guttatus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  // তালিকা-১ থেকে যোগ করা রেকর্ড (২০২৬-১২-১৮) — মুক্ত-লাইসেন্সের ব্যবহারযোগ্য ছবি পাওয়া যায়নি
  { slug: 'tera', subject: 'টেরা (Barbonymus terio) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'kakile', subject: 'কাকিলে (Acanthocobitis botia) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'tara-bain', subject: 'তারা বাইন (Macrognathus aculeatus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'ostar', subject: 'ওস্টার (Crassostrea) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'tara-machh', subject: 'তারা মাছ (Asterias) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'octopus', subject: 'অক্টোপাস (Octopus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
  { slug: 'millipede', subject: 'মিলিপিড (Julus) — রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়' },
]

const REALISTIC_ILLUSTRATION_LICENSES: MediaLicense[] = REALISTIC_ILLUSTRATIONS.map((entry) => ({
  file: `/illustrations/species-realistic/${entry.slug}.jpg`,
  subject: entry.subject,
  slug: entry.slug,
  kind: 'image',
  credit: REALISTIC_CREDIT,
  source: REALISTIC_SOURCE,
  license: LICENSE,
  verified: true,
  note: REALISTIC_NOTE,
}))

/* ------------------------------------------------------------------ */
/* তালিকা-১ থেকে যোগ করা স্থানের প্রতিনিধিত্বমূলক চিত্রণ (২০২৬-১২-১৮)    */
/* ------------------------------------------------------------------ */

const PLACE_CREDIT = 'রূপসী বাংলা — প্রকল্পের জন্য তৈরি প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায়; প্রকৃত আলোকচিত্র নয়)'
const PLACE_SOURCE = '/illustrations/landscapes/README.md'

/**
 * প্রতিটি এন্ট্রির ফাইল: `public/illustrations/landscapes/<slug>.jpg`।
 * নির্দিষ্ট স্থানের নামে বসানো হলেও এগুলো সেই স্থানের বাস্তব ছবি নয় — স্থানের সাধারণ চেহারা বোঝার জন্য তৈরি।
 */
const PLACE_ILLUSTRATIONS: { slug: string; nameBn: string; scene: string }[] = [
  { slug: 'khowai-nodi', nameBn: 'খোয়াই নদী', scene: 'পাহাড়ি নদী' },
  { slug: 'satbhai-khum', nameBn: 'সাতভাইখুম', scene: 'পাহাড়ি খুম (জলপ্রপাত)' },
  { slug: 'debota-pahar', nameBn: 'দেবতার পাহাড়', scene: 'পাহাড়ি ঢাল ও ঝিরি' },
]

const PLACE_ILLUSTRATION_LICENSES: MediaLicense[] = PLACE_ILLUSTRATIONS.map((entry) => ({
  file: `/illustrations/landscapes/${entry.slug}.jpg`,
  subject: `${entry.nameBn} — প্রতিনিধিত্বমূলক চিত্রণ, প্রকৃত ছবি নয়`,
  slug: entry.slug,
  kind: 'image',
  credit: PLACE_CREDIT,
  source: PLACE_SOURCE,
  license: LICENSE,
  verified: true,
  note: `প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায় তৈরি) — এটি ${entry.nameBn}-এর প্রকৃত আলোকচিত্র নয়; ${entry.scene}-এর সাধারণ চেহারা বোঝার জন্য প্রকল্পের নিজস্ব সৃষ্টি। দৃশ্যপট কাল্পনিক। মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করুন।`,
}))

export const ILLUSTRATION_LICENSES: MediaLicense[] = [
  ...LANDSCAPE_ILLUSTRATION_LICENSES,
  ...SPECIES_ILLUSTRATION_LICENSES,
  ...REALISTIC_ILLUSTRATION_LICENSES,
  ...PLACE_ILLUSTRATION_LICENSES,
  ...CHECKLIST_ILLUSTRATION_LICENSES,
]
