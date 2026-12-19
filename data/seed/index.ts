import type { Species, SpeciesSeed, News, Post, UserRecord, SiteSettings, GroupId } from '@/lib/types'
import { normalizeCategoryName } from '@/lib/categories'
import { verifySpeciesRecord } from './verification'
import { BIRDS } from './birds'
import { ANIMALS } from './animals'
import { PLANTS } from './plants'
import { FISH } from './fish'
import { REPTILES } from './reptiles'
import { AMPHIBIANS } from './amphibians'
import { INSECTS } from './insects'
import { INVERTEBRATES } from './invertebrates'
import { FUNGI_ALGAE } from './fungi-algae'
import { MICROBES } from './microbes'
import { PLACES } from './places'
import { FAMILIAR } from './familiar'
import { HILLS_AND_FORESTS } from './hills-forests'
import { LITERATURE } from './literature'
import { EXTRA_SPECIES } from './extra-species'
import { MORE_PLANTS } from './more-plants'
import { MORE_ANIMALS } from './more-animals'
import { MORE_BIRDS } from './more-birds'
import { MORE_FISH } from './more-fish'
import { MORE_FISH2 } from './more-fish2'
import { MORE_FISH3 } from './more-fish3'
import { MORE_FISH4 } from './more-fish4'
import { MORE_FISH5 } from './more-fish5'
import { MORE_FISH6 } from './more-fish6'
import { MORE_FISH7 } from './more-fish7'
import { MORE_FISH8 } from './more-fish8'
import { MORE_FISH9 } from './more-fish9'
import { MORE_FISH10 } from './more-fish10'
import { MORE_FISH11 } from './more-fish11'
import { MORE_FISH12 } from './more-fish12'
import { MORE_FISH13 } from './more-fish13'
import { MORE_FISH14 } from './more-fish14'
import { MORE_FISH15 } from './more-fish15'
import { MORE_FISH16 } from './more-fish16'
import { MORE_FISH17 } from './more-fish17'
import { MORE_FISH18 } from './more-fish18'
import { MORE_FISH19 } from './more-fish19'
import { MORE_FISH20 } from './more-fish20'
import { MORE_FISH21 } from './more-fish21'
import { MORE_FISH22 } from './more-fish22'
import { MORE_FISH23 } from './more-fish23'
import { MORE_FISH24 } from './more-fish24'
import { MORE_FISH25 } from './more-fish25'
import { MORE_FISH26 } from './more-fish26'
import { ILLUSTRATED_FISH1 } from './illustrated-fish1'
import { ILLUSTRATED_FISH2 } from './illustrated-fish2'
import { MORE_HERPS } from './more-herps'
import { MORE_REPTILES } from './more-reptiles'
import { MORE_REPTILES2 } from './more-reptiles2'
import { MORE_REPTILES3 } from './more-reptiles3'
import { MORE_REPTILES4 } from './more-reptiles4'
import { MORE_REPTILES5 } from './more-reptiles5'
import { MORE_REPTILES6 } from './more-reptiles6'
import { MORE_REPTILES7 } from './more-reptiles7'
import { MORE_REPTILES8 } from './more-reptiles8'
import { MORE_REPTILES9 } from './more-reptiles9'
import { MORE_REPTILES10 } from './more-reptiles10'
import { MORE_REPTILES11 } from './more-reptiles11'
import { MORE_AMPHIBIANS1 } from './more-amphibians1'
import { MORE_AMPHIBIANS2 } from './more-amphibians2'
import { MORE_AMPHIBIANS3 } from './more-amphibians3'
import { MORE_AMPHIBIANS4 } from './more-amphibians4'
import { MORE_MAMMALS } from './more-mammals'
import { MORE_MAMMALS2 } from './more-mammals2'
import { MORE_PLANTS2 } from './more-plants2'
import { MORE_INSECTS } from './more-insects'
import { MORE_BIRDS2 } from './more-birds2'
import { MORE_BIRDS3 } from './more-birds3'
import { MORE_BIRDS4 } from './more-birds4'
import { MORE_BIRDS5 } from './more-birds5'
import { MORE_BIRDS6 } from './more-birds6'
import { MORE_BIRDS7 } from './more-birds7'
import { MORE_BIRDS8 } from './more-birds8'
import { MORE_BIRDS9 } from './more-birds9'
import { MORE_BIRDS10 } from './more-birds10'
import { MORE_BIRDS11 } from './more-birds11'
import { MORE_BIRDS12 } from './more-birds12'
import { MORE_BIRDS13 } from './more-birds13'
import { MORE_BIRDS14 } from './more-birds14'
import { MORE_BIRDS15 } from './more-birds15'
import { MORE_BIRDS16 } from './more-birds16'
import { MORE_BIRDS17 } from './more-birds17'
import { MORE_BIRDS18 } from './more-birds18'
import { MORE_BIRDS19 } from './more-birds19'
import { MORE_BIRDS20 } from './more-birds20'
import { MORE_BIRDS21 } from './more-birds21'
import { MORE_BIRDS22 } from './more-birds22'
import { MORE_BIRDS23 } from './more-birds23'
import { MORE_BIRDS24 } from './more-birds24'
import { MORE_BIRDS25 } from './more-birds25'
import { MORE_BIRDS26 } from './more-birds26'
import { MORE_BIRDS27 } from './more-birds27'
import { MORE_BIRDS28 } from './more-birds28'
import { MORE_BIRDS29 } from './more-birds29'
import { MORE_BIRDS30 } from './more-birds30'
import { MORE_BIRDS31 } from './more-birds31'
import { MORE_BIRDS32 } from './more-birds32'
import { MORE_BIRDS33 } from './more-birds33'
import { MORE_BIRDS34 } from './more-birds34'
import { MORE_BIRDS35 } from './more-birds35'
import { MORE_BIRDS36 } from './more-birds36'
import { MORE_BIRDS37 } from './more-birds37'
import { MORE_BIRDS38 } from './more-birds38'
import { MORE_BIRDS39 } from './more-birds39'
import { MORE_BIRDS40 } from './more-birds40'
import { MORE_BIRDS41 } from './more-birds41'
import { MORE_BIRDS42 } from './more-birds42'
import { MORE_BIRDS43 } from './more-birds43'
import { MORE_BIRDS44 } from './more-birds44'
import { MORE_PLANTS3 } from './more-plants3'
import { MORE_INSECTS2 } from './more-insects2'
import { SEED_IMAGE_BY_SLUG, SEED_IMAGES } from './media-images'
import { SEED_VIDEOS } from './media-videos'
import { WEB_VIDEOS } from './media-web-videos'
import { withDetails, DETAILS_COUNT } from './details'
import { CHECKLIST_PLANTS_1 } from './checklist-plants-1'
import { CHECKLIST_PLANTS_2 } from './checklist-plants-2'
import { CHECKLIST_PLANTS_3 } from './checklist-plants-3'
import { CHECKLIST_PLANTS_4 } from './checklist-plants-4'
import { CHECKLIST_INSECTS_1 } from './checklist-insects-1'
import { CHECKLIST_INSECTS_2 } from './checklist-insects-2'
import { CHECKLIST_MERGES } from './checklist-merges'

/**
 * পুরোনো/উত্তরাধিকারসূত্রে পাওয়া রেকর্ডে `group` না থাকলে বিভাগ থেকে অনুমান করা হয়।
 * কোনো রেকর্ড অসম্পূর্ণ থাকলে সেটি `dataStatus: 'partial'` দিয়ে চিহ্নিত থাকে —
 * কখনোই সম্পূর্ণ বলে দাবি করা হয় না।
 */
export function inferGroup(s: Pick<Species, 'type' | 'category'>): GroupId {
  const c = String(s.category || '').replace(/য়/g, 'য়')
  if (s.type === 'sthan' || s.type === 'sahitto') return s.type === 'sthan' ? 'nadi' : 'sahitto'
  if (s.type === 'udbhid') {
    if (/ছত্রাক|শৈবাল|লাইকেন/.test(c)) return 'chhatrak'
    if (/অণুজীব|ব্যাকটেরিয়া|ব্যাকটেরিয়া/.test(c)) return 'onujib'
    if (/বন|ম্যানগ্রোভ|তাল|বট|ঔষধি|ঘাস/.test(c)) return 'gachhbon'
    return 'udbhidful'
  }
  if (/পাখি/.test(c)) return 'pakhi'
  if (/মাছ/.test(c)) return 'machh'
  if (/স্তন্যপা/.test(c)) return 'stanapayi'
  if (/সরীসৃপ/.test(c)) return 'sarisrip'
  if (/উভচর/.test(c)) return 'ubhochor'
  if (/পতঙ্গ|কীট/.test(c)) return 'kitpotongo'
  if (/অমেরুদণ্ডী|মোলাস্ক|আর্থ্রোপড|ক্রাস্টেশিয়ান/.test(c)) return 'ameruddondi'
  return 'pranijogot'
}

function normalize(s: SpeciesSeed): Species {
  const group = s.group || inferGroup(s)
  const category = normalizeCategoryName(s.category, group)
  return {
    ...s,
    group,
    category,
    dataStatus: s.dataStatus || 'partial',
    updatedAt: s.updatedAt || new Date('2026-01-01').toISOString(),
  }
}

/**
 * একই প্রজাতির একাধিক রেকর্ড (ডুপ্লিকেট) এলে সেগুলো এক করে দেয় —
 * প্রথম রেকর্ডটি মূল ধরা হয়, বাকিগুলোর তথ্য দিয়ে ফাঁকা ঘর পূরণ করা হয় এবং
 * বাদ পড়া স্লাগ `synonyms`-এ রাখা হয়। কোনো তথ্য ফেলা হয় না।
 */
const SCI_RE = /^[A-Z][a-z]+ [a-z][A-Za-z-]+( [A-Za-z.]+)?$/

function mergeKey(s: Species, kind: 'sci' | 'name'): string | null {
  if (kind === 'sci') {
    const v = (s.scientificName || '').trim()
    if (!v || v === '—' || !SCI_RE.test(v)) return null
    return 'sci:' + v.toLowerCase()
  }
  return `name:${s.type}:${s.group || ''}:${(s.nameBn || '').trim()}`
}

function fillFrom(target: Species, src: Species) {
  const t = target as unknown as Record<string, unknown>
  const f = src as unknown as Record<string, unknown>
  for (const k of Object.keys(f)) {
    if (k === 'slug' || k === 'synonyms') continue
    // ছবি/গ্যালারি/মিডিয়া নিচে আলাদা করে এক করা হয় — কোনো ছবি হারাবে না
    if (k === 'image' || k === 'gallery' || k === 'media') continue
    const v = f[k]
    const cur = t[k]
    const empty = (x: unknown) => x === undefined || x === null || x === '' || (Array.isArray(x) && x.length === 0)
    if (empty(v)) continue
    if (empty(cur)) {
      t[k] = v
    } else if (k === 'sources' && Array.isArray(cur) && Array.isArray(v)) {
      const seen = new Set((cur as { title: string }[]).map((x) => x.title))
      t[k] = [...(cur as unknown[]), ...(v as { title: string }[]).filter((x) => !seen.has(x.title))]
    } else if (k === 'otherNames' && Array.isArray(cur) && Array.isArray(v)) {
      t[k] = [...new Set([...(cur as string[]), ...(v as string[])])]
    } else if (typeof v === 'string' && typeof cur === 'string' && v.length > cur.length * 1.6) {
      // একাধিক বড় লেখা থাকলে বেশি বিস্তারিতটি রাখা হয়
      t[k] = v
    }
  }
  // একাধিক ছবি সংরক্ষণ: প্রধান ছবি প্রথম রেকর্ডেরটাই থাকে,
  // ডুপ্লিকেট রেকর্ডের আলাদা প্রধান ছবি ও গ্যালারি এক হয়ে গ্যালারিতে যায় —
  // যাতে প্রজাতির পাতায় একাধিক ছবি দেখানো যায়।
  if (!target.image && src.image) target.image = src.image
  const gallery = new Set<string>([...(target.gallery || []), ...(src.gallery || [])])
  if (src.image && src.image !== target.image) gallery.add(src.image)
  if (target.image) gallery.delete(target.image)
  if (gallery.size) target.gallery = [...gallery].slice(0, 8)
  if (src.media?.length) {
    const urls = new Set((target.media || []).map((m) => m.url))
    const additions = src.media.filter((m) => m.url && !urls.has(m.url))
    if (additions.length) target.media = [...(target.media || []), ...additions]
  }

  if (src.slug !== target.slug) {
    target.synonyms = [...new Set([...(target.synonyms || []), src.slug])]
  }
}

/** চেকলিস্ট-ভিত্তিক নতুন রেকর্ড (cv-/ci-) কি না */
const isChecklistSeed = (s: Species) => s.slug.startsWith('cv-') || s.slug.startsWith('ci-')

function dedupe(list: Species[]): Species[] {
  const byKey = new Map<string, Species>()
  const out: Species[] = []
  for (const s of list) {
    const keys = [mergeKey(s, 'sci'), mergeKey(s, 'name')].filter(Boolean) as string[]
    let target: Species | undefined
    for (const k of keys) {
      const got = byKey.get(k)
      if (got) {
        target = got
        break
      }
    }
    // চেকলিস্ট-ভিত্তিক রেকর্ড কখনোই যাচাইকৃত সিড-রেকর্ডের ভেতরে গলে যায় না — সিডে ওই প্রজাতি
    // থাকলে বিল্ডার তা আগেই বাদ দেয় (কেবল তালিকা-১-এর নাম পাঠায়); এখানে যে ক্ষেত্রটি বাকি থাকে
    // তা হলো সিডের গণ-স্তরের রেকর্ড (যেমন বাঁশ, Bambusa spp.) — সেটির পাশে প্রজাতি-স্তরের রেকর্ডটি
    // আলাদা থাকে, আর যাচাইকৃত রেকর্ডে অ-যাচাইকৃত লেখা ঢোকে না।
    if (target && isChecklistSeed(s) && !isChecklistSeed(target)) target = undefined
    if (!target) {
      const copy: Species = { ...s }
      out.push(copy)
      for (const k of keys) byKey.set(k, copy)
    } else {
      fillFrom(target, s)
      for (const k of keys) if (!byKey.has(k)) byKey.set(k, target)
    }
  }
  return out
}

const ALL_SPECIES_SEED: Species[] = [
  ...BIRDS, ...ANIMALS, ...PLANTS, ...FISH, ...REPTILES, ...AMPHIBIANS,
  ...INSECTS, ...INVERTEBRATES, ...FUNGI_ALGAE, ...MICROBES, ...PLACES, ...HILLS_AND_FORESTS, ...LITERATURE,
  ...EXTRA_SPECIES, ...MORE_PLANTS, ...MORE_ANIMALS, ...MORE_BIRDS, ...MORE_FISH, ...MORE_FISH2, ...MORE_FISH3, ...MORE_FISH4, ...MORE_FISH5, ...MORE_FISH6, ...MORE_FISH7, ...MORE_FISH8, ...MORE_FISH9, ...MORE_FISH10, ...MORE_FISH11, ...MORE_FISH12, ...MORE_FISH13, ...MORE_FISH14, ...MORE_FISH15, ...MORE_FISH16, ...MORE_FISH17, ...MORE_FISH18, ...MORE_FISH19, ...MORE_FISH20, ...MORE_FISH21, ...MORE_FISH22, ...MORE_FISH23, ...MORE_FISH24, ...MORE_FISH25, ...MORE_FISH26, ...ILLUSTRATED_FISH1, ...ILLUSTRATED_FISH2, ...MORE_HERPS, ...MORE_REPTILES, ...MORE_REPTILES2, ...MORE_REPTILES3, ...MORE_REPTILES4, ...MORE_REPTILES5, ...MORE_REPTILES6, ...MORE_REPTILES7, ...MORE_REPTILES8, ...MORE_REPTILES9, ...MORE_REPTILES10, ...MORE_REPTILES11, ...MORE_AMPHIBIANS1, ...MORE_AMPHIBIANS2, ...MORE_AMPHIBIANS3, ...MORE_AMPHIBIANS4, ...MORE_MAMMALS, ...MORE_MAMMALS2, ...MORE_PLANTS2, ...MORE_INSECTS, ...MORE_BIRDS2, ...MORE_BIRDS3, ...MORE_BIRDS4, ...MORE_BIRDS5, ...MORE_BIRDS6, ...MORE_BIRDS7, ...MORE_BIRDS8, ...MORE_BIRDS9, ...MORE_BIRDS10, ...MORE_BIRDS11, ...MORE_BIRDS12, ...MORE_BIRDS13, ...MORE_BIRDS14, ...MORE_BIRDS15, ...MORE_BIRDS16, ...MORE_BIRDS17, ...MORE_BIRDS18, ...MORE_BIRDS19, ...MORE_BIRDS20, ...MORE_BIRDS21, ...MORE_BIRDS22, ...MORE_BIRDS23, ...MORE_BIRDS24, ...MORE_BIRDS25, ...MORE_BIRDS26, ...MORE_BIRDS27, ...MORE_BIRDS28, ...MORE_BIRDS29, ...MORE_BIRDS30, ...MORE_BIRDS31, ...MORE_BIRDS32, ...MORE_BIRDS33, ...MORE_BIRDS34, ...MORE_BIRDS35, ...MORE_BIRDS36, ...MORE_BIRDS37, ...MORE_BIRDS38, ...MORE_BIRDS39, ...MORE_BIRDS40, ...MORE_BIRDS41, ...MORE_BIRDS42, ...MORE_BIRDS43, ...MORE_BIRDS44, ...MORE_PLANTS3, ...MORE_INSECTS2,
  // ইউজার-অনুরোধে যাচাইকৃত ঘরের প্রাণী, নদী-খাল ও সুন্দর গ্রাম (data/seed/familiar.ts)
  ...FAMILIAR,
  // চেকলিস্ট-ভিত্তিক নতুন রেকর্ড সবার শেষে — একই প্রজাতির পুরোনো রেকর্ড থাকলে সেটিই মূল থাকে
  ...CHECKLIST_PLANTS_1, ...CHECKLIST_PLANTS_2, ...CHECKLIST_PLANTS_3, ...CHECKLIST_PLANTS_4,
  ...CHECKLIST_INSECTS_1, ...CHECKLIST_INSECTS_2,
].map(normalize)

/** আস্থা কম (low) এমন সিড-ছবি গ্যালারিতে অতিরিক্ত হিসেবে বসানো হয় না */
const LOW_CONFIDENCE_SEED_SLUGS = new Set(
  SEED_IMAGES.filter((i) => i.confidence === 'low').map((i) => i.slug),
)

/** §12 — স্ক্রিপ্টে সংগৃহীত ছবি (data/seed/media-images.ts) যুক্ত করা */
function withSeedImages(list: Species[]): Species[] {
  return list.map((s) => {
    const file = SEED_IMAGE_BY_SLUG[s.slug]
    if (!file) return s
    if (!s.image) return { ...s, image: file }
    // প্রধান ছবি অন্য (যেমন Wikimedia) URL হলে সংগৃহীত স্থানীয় ছবিটি ফেলে না দিয়ে
    // গ্যালারিতে দ্বিতীয় ছবি হিসেবে রাখা হয় — প্রজাতি চিনতে বাড়তি সুবিধা।
    if (file !== s.image && !LOW_CONFIDENCE_SEED_SLUGS.has(s.slug) && !(s.gallery || []).includes(file)) {
      return { ...s, gallery: [...(s.gallery || []), file].slice(0, 8) }
    }
    return s
  })
}

/** Commons-এর যাচাইকৃত মুক্ত ভিডিও প্রজাতির media[]-তে যোগ করা হয়; একই URL দুবার নয়। */
function withSeedVideos(list: Species[]): Species[] {
  return list.map((s) => {
    const videos = [...(SEED_VIDEOS[s.slug] || []), ...(WEB_VIDEOS[s.slug] || [])]
    if (!videos.length) return s
    const current = s.media || []
    const urls = new Set(current.map((m) => m.url))
    const additions = videos.filter((m) => m.kind === 'video' && m.url && !urls.has(m.url))
    return additions.length ? { ...s, media: [...current, ...additions] } : s
  })
}

/**
 * চেকলিস্ট-ভিত্তিক সংযোজন: সিডে আগে থেকেই থাকা প্রজাতির রেকর্ডে তালিকা-১-এর নাম (otherNames) এবং
 * রেকর্ডে ছবি না থাকলে একটি Wikimedia Commons ছবি যোগ করে। রেকর্ডের যাচাই-অবস্থা বা অন্য কোনো
 * তথ্য বদলায় না; কোনো নতুন রেকর্ড তৈরি হয় না।
 */
function withChecklistMerges(list: Species[]): Species[] {
  if (!CHECKLIST_MERGES.length) return list
  const bySlug = new Map(CHECKLIST_MERGES.map((m) => [m.slug, m]))
  return list.map((s) => {
    const m = bySlug.get(s.slug)
    if (!m) return s
    const names = [...new Set([...(s.otherNames || []), ...(m.otherNames || [])])].filter(
      (n) => n && n.trim() !== (s.nameBn || '').trim(),
    )
    const image = s.image || m.image || ''
    if (names.length === (s.otherNames || []).length && image === (s.image || '')) return s
    return { ...s, otherNames: names, image }
  })
}

export const SPECIES: Species[] = withDetails(
  withSeedVideos(withSeedImages(withChecklistMerges(dedupe(ALL_SPECIES_SEED)))),
).map(verifySpeciesRecord)

/** কতগুলো রেকর্ড ডুপ্লিকেট হিসেবে এক করা হয়েছে (স্বচ্ছতার জন্য) */
export const SPECIES_STATS = {
  raw: ALL_SPECIES_SEED.length,
  unique: SPECIES.length,
  merged: ALL_SPECIES_SEED.length - SPECIES.length,
  details: DETAILS_COUNT,
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'রূপসী বাংলা',
  siteNameEn: 'Ruposhi Bangla',
  tagline: 'বাংলাদেশের প্রকৃতি ও জীববৈচিত্র্যের ডিজিটাল মিলনমেলা',
  logoUrl: '/brand/logo-mark.png',
  headerNotice: 'বাংলাদেশের প্রাণী ও উদ্ভিদের তথ্য জানুন, ছবি শেয়ার করুন — সব এক জায়গায়।',
  headerNoticeActive: true,
  about:
    'রূপসী বাংলা বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, গ্রাম-প্রকৃতি ও মানুষের এক জীবন্ত ডিজিটাল আর্কাইভ। এখানে দেশের জীববৈচিত্র্য সম্পর্কে তথ্য পাবেন, নিজের তোলা ছবি-ভিডিও শেয়ার করতে পারবেন এবং দেশ ও প্রকৃতি নিয়ে কাজ করা মানুষদের সাথে যুক্ত হতে পারবেন।',
  socials: [
    { label: 'Facebook', url: 'https://facebook.com/', icon: 'facebook' },
    { label: 'YouTube', url: 'https://youtube.com/', icon: 'youtube' },
    { label: 'X', url: 'https://x.com/', icon: 'x' },
    { label: 'Instagram', url: 'https://instagram.com/', icon: 'instagram' },
  ],
  contactEmail: 'hello@ruposhibangla.org',
  aiName: 'রূপসী সহচর',
  aiIntro:
    'আমি এই সাইটের নিজস্ব সহচর। বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, গ্রামবাংলা ও প্রকৃতি-সংরক্ষণ — যেকোনো বিষয়ে জিজ্ঞেস করুন।',
  footerNote: 'রূপসী বাংলা — বাংলাদেশের প্রকৃতি ও জীববৈচিত্র্যের জন্য একটি উন্মুক্ত উদ্যোগ।',
}

/** মূল চ্যানেল — রূপসী বাংলা (ব্লু-টিক যাচাইকৃত, আমাদের নিজস্ব চ্যানেল) */
export const CHANNEL_USER = {
  id: 'user-ruposhibangla',
  username: 'ruposhibangla',
  name: 'রূপসী বাংলা',
  role: 'partner' as const,
  verified: true,
  avatar: '/brand/logo-mark.png',
  bio: 'রূপসী বাংলা — দেশের প্রকৃতি, মানুষ ও গ্রামের গল্প। রূপসী বাংলার মূল চ্যানেল।',
  location: 'বাংলাদেশ',
  createdAt: '2026-01-01T00:00:00.000Z',
  followers: 1284,
  following: 0,
  passwordHash: '',
  email: 'channel@ruposhibangla.org',
}

export const SEED_USERS: UserRecord[] = [
  CHANNEL_USER,
  {
    id: 'user-nature-bd',
    username: 'naturebd',
    name: 'নেচার বাংলাদেশ',
    role: 'partner' as const,
    verified: true,
    avatar: '',
    bio: 'সুন্দরবন ও হাওর নিয়ে কাজ করা ফটোগ্রাফারদের দল।',
    location: 'খুলনা, বাংলাদেশ',
    createdAt: '2026-01-04T00:00:00.000Z',
    followers: 421,
    following: 0,
    passwordHash: '',
    email: 'naturebd@example.org',
  },
]

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()

export const SEED_POSTS: Post[] = [
  {
    id: 'post-1',
    kind: 'photo',
    category: 'grambangla',
    title: 'সকালের কুয়াশায় ধানখেত',
    body:
      'ভোরের আলো ফুটতেই কুয়াশার নিচে হারিয়ে যাওয়া ধানখেত। গ্রামের এই দৃশ্য না দেখলে বোঝা যায় না আমাদের দেশ কতটা সুন্দর।',
    mediaUrl: '/seed/village/paddy-2.jpg',
    mediaType: 'image',
    location: 'ময়মনসিংহ',
    tags: ['ধানখেত', 'কুয়াশা', 'গ্রামবাংলা'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 248,
    comments: 12,
    featured: true,
    createdAt: daysAgo(1),
  },
  {
    id: 'post-2',
    kind: 'photo',
    category: 'prani',
    title: 'আমাদের দোয়েল',
    body:
      'জাতীয় পাখি দোয়েল। সকালে বাগানের ডালে বসে সুর ছড়ায় — এই দৃশ্য যেন বাংলার প্রতিদিনের শুরুর সুর।',
    mediaUrl: '/seed/prani/doyel.jpg',
    mediaType: 'image',
    speciesSlug: 'doyel',
    location: 'ঢাকা',
    tags: ['দোয়েল', 'জাতীয় পাখি'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 512,
    comments: 34,
    featured: true,
    createdAt: daysAgo(2),
  },
  {
    id: 'post-3',
    kind: 'photo',
    category: 'grambangla',
    title: 'নদীর নৌকো, জেলের হাতের জাল',
    body: 'নদীমাতৃক দেশের নিত্যদিনের ছবি। সকালের বাজারে তাজা মাছ নিয়ে ভিড় — এখানেই গ্রামের হাট শুরু।',
    mediaUrl: '/seed/village/nouka.jpg',
    mediaType: 'image',
    location: 'চাঁদপুর',
    tags: ['নদী', 'জেলে', 'নৌকো'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 189,
    comments: 8,
    createdAt: daysAgo(3),
  },
  {
    id: 'post-4',
    kind: 'photo',
    category: 'prani',
    title: 'সুন্দরবনের রাজা',
    body:
      'বাংলার বাঘ — আমাদের জাতীয় প্রাণী, আবার ম্যানগ্রোভ বনের সবচেয়ে বড় অভিভাবক। এদের টিকিয়ে রাখতে হবে আমাদেরই।',
    mediaUrl: '/seed/prani/bagh.jpg',
    mediaType: 'image',
    speciesSlug: 'bagh',
    location: 'সুন্দরবন',
    tags: ['বাঘ', 'সুন্দরবন', 'বিপন্ন প্রজাতি'],
    authorName: 'নেচার বাংলাদেশ',
    authorId: 'user-nature-bd',
    authorKey: 'seed-naturebd',
    status: 'approved',
    likes: 733,
    comments: 41,
    featured: true,
    createdAt: daysAgo(4),
  },
  {
    id: 'post-5',
    kind: 'photo',
    category: 'grambangla',
    title: 'মাটির ঘর, বাঁশের বেড়া',
    body: 'বাঁশ আর মাটির তৈরি গ্রামের ঘর — গরমে ঠান্ডা, বৃষ্টিতে আশ্রয়। সহজ সরল মানুষের হাতের কারিগরি।',
    mediaUrl: '/seed/village/homestead.jpg',
    mediaType: 'image',
    location: 'সিলেট',
    tags: ['গ্রামের ঘর', 'বাঁশ'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 312,
    comments: 19,
    createdAt: daysAgo(5),
  },
  {
    id: 'post-6',
    kind: 'photo',
    category: 'udbhid',
    title: 'বৈশাখের আগুন — কৃষ্ণচূড়া',
    body: 'রাস্তার ধারে কৃষ্ণচূড়া ফুটলে বোঝা যায় বৈশাখ এসে গেছে। লাল রঙের এই বিস্ফোরণ আমাদের ঋতুচেতনার অংশ।',
    mediaUrl: '/seed/udbhid/krishnochura.jpg',
    mediaType: 'image',
    speciesSlug: 'krishnochura',
    location: 'ঢাকা',
    tags: ['কৃষ্ণচূড়া', 'বৈশাখ'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 421,
    comments: 22,
    createdAt: daysAgo(6),
  },
  {
    id: 'post-7',
    kind: 'photo',
    category: 'grambangla',
    title: 'হাটে যাওয়ার পথ',
    body: 'সাপ্তাহিক হাটের দিন। মাথায় ঝুড়ি, হাতে কাঁথা — গ্রামের মানুষের ছোট্ট যাত্রা।',
    mediaUrl: '/seed/village/haat.jpg',
    mediaType: 'image',
    location: 'নেত্রকোনা',
    tags: ['হাট', 'গ্রামের মানুষ'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 167,
    comments: 6,
    createdAt: daysAgo(7),
  },
  {
    id: 'post-8',
    kind: 'photo',
    category: 'prani',
    title: 'মাছরাঙা — নীল বিদ্যুৎ',
    body: 'পুকুরের ধারে শুকনো ডালে বসে থাকে, আর ঝটিকা মেরে জলে ডুব দেয়। প্রকৃতির সবচেয়ে সুন্দর শিকারি।',
    mediaUrl: '/seed/prani/machranga.jpg',
    mediaType: 'image',
    speciesSlug: 'machranga',
    location: 'টাঙ্গাইল',
    tags: ['মাছরাঙা', 'পাখি'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 289,
    comments: 15,
    createdAt: daysAgo(8),
  },
  {
    id: 'post-9',
    kind: 'photo',
    category: 'udbhid',
    title: 'শাপলা — আমাদের জাতীয় ফুল',
    body: 'পুকুরের বুকে ভেসে থাকা সাদা শাপলা। বর্ষার পর হাওরে এদের রাজত্ব শুরু।',
    mediaUrl: '/seed/udbhid/shapla.jpg',
    mediaType: 'image',
    speciesSlug: 'shapla',
    location: 'সুনামগঞ্জ',
    tags: ['শাপলা', 'জাতীয় ফুল', 'হাওর'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 356,
    comments: 17,
    createdAt: daysAgo(9),
  },
  {
    id: 'post-10',
    kind: 'photo',
    category: 'grambangla',
    title: 'সন্ধ্যায় গ্রামের পথ',
    body: 'খেজুর-তালের দিগন্ত আর গরু ফেরার পথ — গ্রামের সন্ধ্যা নিজেই একটা কবিতা।',
    mediaUrl: '/seed/village/paddy-2.jpg',
    mediaType: 'image',
    location: 'ফরিদপুর',
    tags: ['সন্ধ্যা', 'গ্রাম'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 203,
    comments: 9,
    createdAt: daysAgo(10),
  },
  {
    id: 'post-11',
    kind: 'photo',
    category: 'udbhid',
    group: 'gachhbon',
    title: 'সুন্দরবনের সুন্দরী গাছ',
    body: 'যে গাছের নামেই সুন্দরবনের নাম। লোনা জলে টিকে থাকা এই গাছ বনের প্রথম প্রতিরক্ষা।',
    mediaUrl: '/seed/udbhid/shundori.jpg',
    mediaType: 'image',
    speciesSlug: 'shundori',
    speciesHref: '/udbhid/shundori',
    location: 'সুন্দরবন',
    tags: ['সুন্দরী', 'ম্যানগ্রোভ', 'উদ্ভিদ'],
    authorName: 'নেচার বাংলাদেশ',
    authorId: 'user-nature-bd',
    authorKey: 'seed-naturebd',
    status: 'approved',
    likes: 274,
    comments: 11,
    createdAt: daysAgo(11),
  },
  {
    id: 'post-12',
    kind: 'photo',
    category: 'prani',
    title: 'শুশুক — নদীর হাসি',
    body: 'সুন্দরবনের খালে মাঝে মাঝে জলের ওপরে ভেসে ওঠে শুশুক। এদের দেখা মানেই নদী এখনো বেঁচে আছে।',
    mediaUrl: '/seed/prani/shushuk.jpg',
    mediaType: 'image',
    speciesSlug: 'shushuk',
    location: 'সুন্দরবন',
    tags: ['শুশুক', 'ডলফিন', 'বিপন্ন'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 398,
    comments: 26,
    createdAt: daysAgo(12),
  },
  {
    id: 'post-13',
    kind: 'note',
    category: 'grambangla',
    title: 'আমাদের গ্রাম, আমাদের মানুষ',
    body:
      'খুব ভোরে উঠে মাঠে যাওয়া কৃষক, পুকুরে জাল ফেলা জেলে, স্কুলে যাওয়া শিশু — এই সহজ সরল মানুষের হাতেই আসলে দেশ চলে। তাদের ছবি আর গল্প এই পাতায় জমা হোক।',
    tags: ['গ্রামের মানুষ', 'গল্প'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 145,
    comments: 13,
    createdAt: daysAgo(13),
  },
  {
    id: 'post-14',
    kind: 'photo',
    category: 'grambangla',
    title: 'ম্যানগ্রোভের সকাল',
    body: 'সুন্দরবনের ভেতর দিয়ে খাল বেয়ে যাওয়া — কুয়াশা, পাখির ডাক আর লোনা হাওয়ার গন্ধ।',
    mediaUrl: '/seed/village/sundarban.jpg',
    mediaType: 'image',
    location: 'সুন্দরবন',
    tags: ['সুন্দরবন', 'কুয়াশা'],
    authorName: 'নেচার বাংলাদেশ',
    authorId: 'user-nature-bd',
    authorKey: 'seed-naturebd',
    status: 'approved',
    likes: 331,
    comments: 14,
    createdAt: daysAgo(14),
  },
  {
    id: 'post-15',
    kind: 'photo',
    category: 'prani',
    title: 'নীলকণ্ঠ — আকাশের নীল ঝলক',
    body: 'মাঠের তারে বসে থাকে ধূসর পাখি, আর উড়লে ডানায় ধরা পড়ে নীল বিদ্যুৎ।',
    mediaUrl: '/seed/prani/nilkantha.jpg',
    mediaType: 'image',
    speciesSlug: 'nilkantha',
    location: 'রাজশাহী',
    tags: ['নীলকণ্ঠ', 'পাখি'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 256,
    comments: 10,
    createdAt: daysAgo(15),
  },
  {
    id: 'post-16',
    kind: 'photo',
    category: 'grambangla',
    title: 'পুকুরপাড়ের শৈশব',
    body: 'গ্রামের শিশুরা জলে নেমে মাছ ধরে — খেলা আর জীবিকা একসাথে মিশে আছে।',
    mediaUrl: '/seed/village/children.jpg',
    mediaType: 'image',
    location: 'লালমনিরহাট',
    tags: ['শিশু', 'গ্রাম'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 222,
    comments: 18,
    createdAt: daysAgo(16),
  },
  {
    id: 'post-17',
    kind: 'photo',
    category: 'udbhid',
    title: 'শিমুল ফুল — শীতের শেষ আগুন',
    body: 'পাতা ঝরিয়ে শিমুল গাছে লাল ফুল ফোটে। এরপর আসে সাদা তুলার ঝড় — বসন্তের আগমনী।',
    mediaUrl: '/seed/udbhid/shimul.jpg',
    mediaType: 'image',
    speciesSlug: 'shimul',
    location: 'মুন্সীগঞ্জ',
    tags: ['শিমুল', 'ফুল'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 187,
    comments: 7,
    createdAt: daysAgo(17),
  },
  {
    id: 'post-18',
    kind: 'photo',
    category: 'grambangla',
    title: 'মাঠে নারী শ্রমিকের হাত',
    body: 'ধান রোপণ থেকে মাড়াই — গ্রামের নারীরা কৃষির মূল চালিকাশক্তি। তাদের পরিশ্রমেই ফসল ঘরে আসে।',
    mediaUrl: '/seed/village/woman.jpg',
    mediaType: 'image',
    location: 'রংপুর',
    tags: ['কৃষি', 'নারী', 'গ্রাম'],
    authorName: 'রূপসী বাংলা',
    authorId: 'user-ruposhibangla',
    authorKey: 'seed-channel',
    status: 'approved',
    likes: 405,
    comments: 24,
    createdAt: daysAgo(18),
  },
]

export const SEED_NEWS: News[] = [
  {
    id: 'news-1',
    slug: 'sundarban-tiger-survey-2026',
    title: 'সুন্দরবনে বাঘের নতুন জরিপ: সংখ্যা স্থিতিশীল, চ্যালেঞ্জ কমেনি',
    excerpt:
      'বন বিভাগের সর্বশেষ ক্যামেরা-ট্র্যাপ জরিপে সুন্দরবনে বাঘের উপস্থিতি আগের মতোই রয়েছে, তবে বাঘ-মানুষ সংঘাত ও জলবায়ু পরিবর্তন নতুন হুমকি।',
    body:
      'সুন্দরবনের বাঘ নিয়ে সর্বশেষ জরিপে দেখা গেছে, ম্যানগ্রোভ বনে বাঘের উপস্থিতি সামগ্রিকভাবে স্থিতিশীল রয়েছে। ক্যামেরা-ট্র্যাপ চিত্র ও পদচিহ্ন বিশ্লেষণ করে বন বিভাগ জানিয়েছে, পশ্চিম ও দক্ষিণ ব্লকে বাঘের বিচরণ বেশি।\n\nতবে উদ্বেগের বিষয়ও আছে। জলবায়ু পরিবর্তনে লবণাক্ততা বাড়ছে, সুন্দরী গাছের "টপ ডাইং" রোগ ছড়াচ্ছে, আর জোয়ার-ভাটার ধরন বদলাচ্ছে। অন্যদিকে বনের প্রান্তে মানুষের চাপ ও মাছ ধরার নৌকায় বাঘের সংঘর্ষের ঘটনা বাড়ছে।\n\nবিশেষজ্ঞদের মতে বাঘ বাঁচাতে হলে চিত্রা হরিণ ও বুনো শূকরের মতো শিকার-প্রাণীর সংখ্যা ঠিক রাখা, করিডোর সংরক্ষণ এবং স্থানীয় মানুষকে সহনশীলতা-প্রকল্পে যুক্ত করা — এই তিনটি একসাথে করার বিকল্প নেই।',
    cover: '/seed/prani/bagh.jpg',
    tags: ['বাঘ', 'সুন্দরবন', 'সংরক্ষণ'],
    published: true,
    pinned: true,
    views: 1240,
    createdAt: daysAgo(2),
  },
  {
    id: 'news-2',
    slug: 'haor-bird-count-2026',
    title: 'হাওরে শীতের অতিথি: এবার রেকর্ড সংখ্যক পরিযায়ী পাখি',
    excerpt:
      'হাকালুকি ও টাঙ্গুয়ার হাওরে এবার আগের চেয়ে বেশি পরিযায়ী পাখি দেখা গেছে। স্থানীয়দের সচেতনতা ও জলাশয় রক্ষায় এটি বড় সাফল্য।',
    body:
      'সিলেট-সুনামগঞ্জের হাওরগুলোতে এবারের শীতে অস্বাভাবিক সংখ্যক পরিযায়ী পাখি দেখা গেছে। স্থানীয় পর্যবেক্ষক ও স্বেচ্ছাসেবীরা জানিয়েছেন, সরালি হাঁস, পানকৌড়ি, সাদা বক ও বিভিন্ন প্রজাতির জলচর পাখির ঝাঁক আগের বছরের তুলনায় বেশি।\n\nহাওরের মাছ শিকারে নিষিদ্ধ মৌসুম যথাযথ পালন, স্থানীয় যুবদের পাহারা এবং জলাশয় ভরাট রোধে উদ্যোগ — এসবই এর পেছনে বড় কারণ।\n\nতবে উদ্বেগ আছে: জলবায়ু পরিবর্তনে অসময়ে বন্যা ও খরা, কীটনাশকের ব্যবহার এবং বিদ্যুতের তারে পাখির মৃত্যু এখনো বড় হুমকি।',
    cover: '/seed/prani/shada-bok.jpg',
    tags: ['পাখি', 'হাওর', 'পরিযায়ী'],
    published: true,
    pinned: false,
    views: 860,
    createdAt: daysAgo(6),
  },
  {
    id: 'news-3',
    slug: 'shal-bon-rokkha-udjog',
    title: 'মধুপুর শালবন: স্থানীয়দের হাতে বন রক্ষার নতুন উদ্যোগ',
    excerpt:
      'মধুপুরে শালবন রক্ষায় এবার সামনে এলেন স্থানীয় যুব সমাজ। বনায়ন, পাহারা ও বিকল্প জীবিকা — তিন মুখে কাজ শুরু।',
    body:
      'টাঙ্গাইলের মধুপুর শালবন দীর্ঘদিন ধরে দখল ও অবৈধ কাটার চাপে আছে। এবার উদ্যোগ নিয়েছে স্থানীয় যুব সংগঠন ও স্কুল-কলেজের শিক্ষার্থীরা।\n\nতাদের পরিকল্পনায় আছে: বনের প্রান্তে শাল, মেহগনি ও দেশীয় প্রজাতির চারা রোপণ; নিয়মিত পাহারা; এবং বনের ওপর নির্ভরশীল পরিবারের জন্য বিকল্প জীবিকা (মৌচাষ, নার্সারি, ইকো-ট্যুর গাইড) তৈরি।\n\nবন বিভাগের কর্মকর্তারা জানিয়েছেন, স্থানীয় মানুষ সামনে না এলে কোনো বনই বাঁচানো সম্ভব নয়। এই উদ্যোগকে তারা "আশার খবর" বলছেন।',
    cover: '/seed/udbhid/shal.jpg',
    tags: ['শালবন', 'বনায়ন', 'মধুপুর'],
    published: true,
    pinned: false,
    views: 540,
    createdAt: daysAgo(11),
  },
]
