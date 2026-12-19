/**
 * প্রজাতি-রেকর্ড থেকে ক্ষেত্রভিত্তিক তথ্য বের করা — উত্তর তৈরির মূল উপকরণ।
 * রেকর্ডে যা নেই, তা কখনোই অনুমান করে বসানো হয় না।
 */
import type { DataStatus, Species } from '@/lib/types'
import { iucnInfo } from '@/lib/utils'
import { CATEGORY_MAP, normalizeCategoryName, speciesPath, typeLabel } from '@/lib/categories'
import type { FieldKey, Origin } from './lexicon'


export const ORIGIN_LABEL: Record<Origin, string> = {
  native: 'দেশি',
  domestic: 'গৃহপালিত',
  cultivated: 'চাষকৃত',
  migratory: 'পরিযায়ী',
  exotic: 'বহিরাগত',
  invasive: 'আগ্রাসী',
}

export const DATA_STATUS_LABEL: Record<DataStatus, string> = {
  verified: 'যাচাইকৃত',
  review: 'পর্যালোচনাধীন',
  partial: 'আংশিক যাচাইকৃত',
  identity_uncertain: 'পরিচয় অনিশ্চিত',
  needs_correction: 'সংশোধন প্রয়োজন',
}

/** সব প্রজাতির নাম (র‍্যাঙ্কিংয়ের “নাম” অঞ্চল) */
export function namesOf(s: Species): string[] {
  const out = [s.nameBn, s.nameEn, s.scientificName, ...(s.otherNames || []), ...(s.synonyms || [])]
  return out.map((x) => (x || '').trim()).filter((x) => x && x !== '—' && x !== '-')
}

export function clean(v?: string | null): string {
  return (v || '').replace(/\s+/g, ' ').trim()
}

export function categoryOf(s: Species): string {
  return normalizeCategoryName(s.category, s.group)
}

export function groupLabelOf(s: Species): string {
  return CATEGORY_MAP[s.group]?.label || typeLabel(s.type)
}

export function hrefOf(s: Species): string {
  return speciesPath(s)
}

/** আকারের ঘরে স্পষ্টভাবে লেখা বৃদ্ধির ধরন; অন্য উদ্ভিদের উল্লেখকে নিজের রূপ ধরা হয় না। */
export function plantFormOf(s: Species): 'vine' | 'shrub' | undefined {
  if (s.type !== 'udbhid') return undefined
  const size = clean(s.sizeOrHeight)
  if (/^(লতা|লতানো|আরোহী)(?:[\s:—–-]|$)/.test(size)) return 'vine'
  if (/^গুল্ম(?:[\s:—–-]|$)/.test(size)) return 'shrub'
  // আকারের ঘর ফাঁকা থাকলে কেবল স্পষ্ট শ্রেণিবর্ণনা নেওয়া হয়।
  if (!size) {
    if (/লতানো উদ্ভিদ/.test(s.summary || '')) return 'vine'
    if (/গুল্ম উদ্ভিদ/.test(s.summary || '')) return 'shrub'
  }
  return undefined
}

/** রেকর্ডের সব তথ্য — ক্ষেত্র অনুযায়ী সাজানো */
export function speciesFacts(s: Species): Partial<Record<FieldKey, string>> {
  const f: Partial<Record<FieldKey, string>> = {}
  const info = iucnInfo(s.conservation)
  const about = [clean(s.summary), clean(s.description)].filter(Boolean).join(' ')
  if (about) f.about = about
  const sci = clean(s.scientificName)
  if (sci && sci !== '—') f.scientificName = sci
  if (clean(s.nameEn)) f.nameEn = clean(s.nameEn)
  const others = [...(s.otherNames || []), ...(s.synonyms || [])].map(clean).filter(Boolean)
  if (others.length) f.otherNames = [...new Set(others)].join(', ')
  const tax = s.taxonomy
  if (tax) {
    const parts = [tax.kingdom, tax.phylum, tax.class, tax.order, tax.family, tax.genus].filter((x) => x && x !== '—')
    if (parts.length) f.taxonomy = parts.join(' › ')
  }
  f.conservation = `${info.code} — ${info.en} (${info.meaning})${clean(s.conservationBn) ? ` · ${clean(s.conservationBn)}` : ''}`
  const direct: [FieldKey, string | undefined][] = [
    ['threats', s.threats],
    ['conservationActions', s.conservationActions],
    ['habitat', s.habitat],
    ['whereToSee', s.sensitive ? whereToSeeOf(s) : s.whereToSee],
    ['distribution', s.distribution],
    ['diet', s.diet],
    ['sizeOrHeight', s.sizeOrHeight],
    ['season', s.season],
    ['physical', s.physical],
    ['identification', s.identification],
    ['behavior', s.behavior],
    ['reproduction', s.reproduction],
    ['ecologicalRole', s.ecologicalRole],
  ]
  for (const [k, v] of direct) if (clean(v)) f[k] = clean(v)
  const colors = (s.colorTags || []).filter((c) => c && !c.startsWith('#'))
  if (colors.length) f.colorTags = colors.join(', ')
  if (s.origin) f.origin = ORIGIN_LABEL[s.origin] || ''
  if (s.type === 'sahitto') {
    const poets = [...new Set((s.poetViews || []).map((p) => clean(p.poet)).filter(Boolean))]
    if (poets.length) f.author = poets.join(', ')
  }
  return f
}

/** কোন ক্ষেত্রগুলো ভারী (lite রেকর্ডে থাকে না) */
export const HEAVY_FIELDS: FieldKey[] = [
  'threats',
  'conservationActions',
  'whereToSee',
  'distribution',
  'season',
  'physical',
  'identification',
  'behavior',
  'reproduction',
  'ecologicalRole',
]

/** তথ্য-ক্ষেত্রগুলোর প্রদর্শন-ক্রম */
export const FACT_ORDER: FieldKey[] = [
  'about',
  'scientificName',
  'nameEn',
  'otherNames',
  'taxonomy',
  'conservation',
  'threats',
  'conservationActions',
  'habitat',
  'whereToSee',
  'distribution',
  'diet',
  'sizeOrHeight',
  'season',
  'physical',
  'identification',
  'behavior',
  'reproduction',
  'ecologicalRole',
  'colorTags',
  'origin',
  'author',
]

/** সংরক্ষণ-অবস্থার পূর্ণ বাংলা ব্যাখ্যা */
export function conservationDetail(code: string): string {
  const info = iucnInfo(code)
  return `${info.code} — ${info.en} (${info.meaning})। ${info.detailBn}`
}

/** রেকর্ডের তথ্য-অবস্থা নিয়ে সতর্কবার্তা দরকার কি না */
export function statusNote(s: Species): string {
  const st = s.dataStatus
  if (st === 'identity_uncertain') return 'পরিচয় অনিশ্চিত — এই রেকর্ডের শনাক্তকরণ এখনো যাচাইধীন।'
  if (st === 'needs_correction') return 'এই রেকর্ডে সংশোধন প্রয়োজন বলে চিহ্নিত।'
  if (st === 'review') return 'এই রেকর্ডটি পর্যালোচনাধীন।'
  if (clean(s.conflictingInfo)) return `উৎসভেদে তথ্যে পার্থক্য আছে: ${clean(s.conflictingInfo)}`
  return ''
}

/** বিপন্ন প্রজাতির অবস্থান গোপন রাখা */
export function whereToSeeOf(s: Species): string {
  const w = clean(s.whereToSee)
  if (s.sensitive) return 'অবস্থান গোপন রাখা হয়েছে (বিপন্ন প্রজাতি — সুরক্ষার কারণে নির্দিষ্ট স্থান দেওয়া হয় না)।'
  return w
}
