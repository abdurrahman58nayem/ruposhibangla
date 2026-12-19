/**
 * এআই সহচরের অভ্যন্তরীণ ধরন।
 */
import type { Conservation, DataStatus, GroupId, Species, SpeciesType } from '@/lib/types'
import type { Concept, FieldKey, Span } from './lexicon'
import type { SizeMetric } from './size'
import type { Stem } from './text'

export type DocType = 'species' | 'news' | 'post' | 'poet' | 'static'

/** অনুসন্ধানের একক — একটি প্রজাতি, একটি “কবির চোখে” অংশ, খবর, পোস্ট বা স্থায়ী তথ্য */
export type Doc = {
  id: string
  type: DocType
  title: string
  text: string
  keywords: string
  href: string
  /** প্রজাতির বাংলা নাম (শুধু species ডকে) — র‍্যাঙ্কিংয়ে পুরো নাম/মূল শব্দ মেলাতে লাগে */
  name?: string
  /** পূর্ণ বা lite রেকর্ড — উত্তর তৈরির সময় ক্ষেত্রভিত্তিক তথ্য এখান থেকে আসে */
  species?: Species
  /** ক্ষেত্রভিত্তিক তথ্য (species ডকে) */
  facts?: Partial<Record<FieldKey, string>>
  /** poet ডকে: species.poetViews-এর সূচক */
  poetIndex?: number
  /** static ডকে: সাহায্য-বিষয়ের চাবি (help), নাহলে অন্যান্য */
  topic?: string
}

export type Hit = { doc: Doc; score: number }

export type Intent =
  | 'empty'
  | 'greeting'
  | 'thanks'
  | 'identity'
  | 'bye'
  | 'help'
  | 'meaning'
  | 'compare'
  | 'literature'
  | 'count'
  | 'list'
  | 'why'
  | 'field'
  | 'about'
  | 'overview'
  | 'news'
  | 'search'
  /** “এর খাদ্য কী?” — কোন প্রজাতির কথা বলা হচ্ছে তা বোঝা যায়নি */
  | 'clarify'
  | 'unknown'

export type ChatTurn = { role: string; content: string }

export type EntityKind = 'exact' | 'stem' | 'loose' | 'head' | 'fuzzy' | 'carried'

/** প্রশ্নে পাওয়া একটি প্রজাতি/স্থান/সাহিত্য-রেকর্ড */
export type Entity = {
  doc: Doc
  /** রেকর্ড (থাকলে) — সরাসরি ব্যবহারের সুবিধার জন্য */
  species?: Species
  slug: string
  name: string
  /** প্রশ্নে যে রূপটি মিলেছে */
  matched: string
  kind: EntityKind
  start: number
  end: number
  /** একই নামে একাধিক রেকর্ড থাকলে বিকল্পগুলো */
  alternatives: Doc[]
  /** স্থান-রেকর্ড যা প্রশ্নের “পরিপ্রেক্ষিত” (যেমন: সুন্দরবনে কী প্রাণী আছে) */
  isPlace: boolean
}

/** নামের মূল শব্দ দিয়ে গঠিত দল (“পেঁচা”, “বক”, “লতা”) — ওই শব্দে শেষ হওয়া সব প্রজাতি */
// Plans also search the separate help/news index. Carry documents, never an engine's array offsets.
export type HeadGroup = { word: string; docs: Doc[]; start: number; end: number }

/** অনুসন্ধান-শব্দ: `soft` হলে এটি কেবল র‍্যাঙ্কিংয়ে সাহায্য করে, শর্ত নয় */
export type Key = { k: string; w: number; soft: boolean }
/** একটি উৎস (প্রশ্নের একটি শব্দ, স্থান বা ধারণা) থেকে আসা পাঠ্য-শর্তের শব্দসমূহ — তালিকায় সব কটি মিলতে হয় */
export type KeyGroup = { keys: string[]; place: boolean }

export type PlanFlags = {
  list: boolean
  count: boolean
  compare: boolean
  literature: boolean
  why: boolean
  all: boolean
  more: boolean
  meaning: boolean
  help: boolean
  news: boolean
  post: boolean
  greeting: boolean
  thanks: boolean
  identity: boolean
  bye: boolean
}

/** প্রশ্ন বিশ্লেষণের ফল */
export type Plan = {
  raw: string
  norm: string
  seq: string[]
  cands: Stem[][]
  keys: Key[]
  concepts: Span<Concept>[]
  fieldSpans: Span<FieldKey>[]
  fields: FieldKey[]
  codes: Conservation[]
  flags: PlanFlags
  intent: Intent
  entities: Entity[]
  places: Entity[]
  /** পূর্বের বার্তা থেকে বহন করা প্রজাতি (“এর খাদ্য কী”) */
  carried?: Entity
  /** নাম বাদ দিয়ে প্রশ্নের বাকি অংশ */
  echo: string
  /** পাঠ্য-শর্ত হিসেবে ব্যবহৃত প্রশ্নের মূল শব্দ (স্টেম-রূপ নয়, যেমন লেখা হয়েছে) */
  terms: string[]
  /** যেসব ধারণা-শব্দ পাঠ্য-শর্ত হিসেবে ব্যবহৃত হয়েছে (যেমন “নদীর মাছ”-এ “নদীর”, “সাপ”-এ “সাপ”) */
  hardConcepts: string[]
  /** স্থান-রেকর্ডের মূল শব্দ (স্টেম-রূপ) — “সুন্দরবনে কী প্রাণী” প্রশ্নে ছাঁকনির শর্ত */
  placeKeys: string[]
  /** পাঠ্য-শর্তগুলোর গোষ্ঠী — “মিঠা পানির মাছ”-এ “মিঠা” ও “পানি” আলাদা শর্ত */
  keyGroups: KeyGroup[]
  /** নামের মূল শব্দ দিয়ে গঠিত দল (“পেঁচা”, “বক”) — কোনো একটি প্রজাতির নাম নয়, তালিকার বিষয় */
  headGroups: HeadGroup[]
  /** “সবচেয়ে বড় প্রাণী কোনটি?” — আকার / উচ্চতা / ওজন অনুযায়ী ক্রম */
  rank?: { metric: SizeMetric; dir: 1 | -1; word: string }
  /** ক্রম চাওয়া হয়েছিল, কিন্তু তুলনীয় মাপ সব রেকর্ডে নেই বলে দেওয়া হয়নি (“সবচেয়ে উঁচু পর্বত”) */
  rankNote?: string
}

export type SpeciesRow = { doc: Doc; species: Species; score: number; idx: number }

export type SearchResult = {
  /** ছাঁকনি ও পাঠ্য-মিলের পর প্রজাতিগুলো — স্কোর অনুযায়ী সাজানো */
  species: SpeciesRow[]
  /** ছাঁকনি-সাপেক্ষ মোট প্রজাতি (সীমার আগে) */
  total: number
  /** প্রজাতি-বহির্ভূত ডক (খবর, পোস্ট, কবির চোখে, স্থায়ী তথ্য) */
  others: Hit[]
  /** সব ডক একত্রে — প্রদর্শনের ক্রমে (উৎস হিসেবে ব্যবহৃত) */
  hits: Hit[]
  /** ছাঁকনি শিথিল করা হলে কী কী বাদ দেওয়া হয়েছে */
  relaxed: string[]
  /** ক্রম-প্রশ্নে (“সবচেয়ে বড়”) যে কটি রেকর্ডে মাপ পাওয়া গেছে */
  measured?: number
  /** ক্রম-প্রশ্নে ছাঁকনির মোট রেকর্ডসংখ্যা (মাপ না থাকা রেকর্ডসহ) */
  filtered?: number
  /** প্রশ্নের কয়টি মূল শব্দ সেরা ডকে মিলেছে */
  matched: number
  keyCount: number
}

export type AskResult = {
  answer: string
  intent: Intent
  /** ০–১ */
  confidence: number
  lowConfidence: boolean
  missingInfo: string
  hits: Hit[]
  followUps: string[]
  plan: Plan
  result: SearchResult
}
