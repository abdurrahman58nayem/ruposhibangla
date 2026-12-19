/**
 * স্থানীয় এআই সহচরের “মস্তিষ্ক” — ইনডেক্স, প্রশ্ন বিশ্লেষণ ও অনুসন্ধান।
 *
 * কোনো ভাষা-মডেল নেই। যা করা হয়:
 *  ১. প্রতিটি রেকর্ডকে নাম / মূলশব্দ / পাঠ্য — তিনটি অঞ্চলে ভেঙে ইনভার্টেড ইনডেক্স বানানো
 *  ২. প্রশ্ন থেকে উদ্দেশ্য (intent), ধারণা (যেমন “পাখি”, “বিপন্ন”), তথ্য-ক্ষেত্র (“খাদ্য”) ও নাম বের করা
 *  ৩. BM25-ধাঁচের স্কোর + নামের সরাসরি মিল + বানানভেদ/টাইপো সহনশীলতা দিয়ে র‍্যাঙ্ক করা
 *
 * সব স্কোর তুলনামূলক — নির্দিষ্ট কোনো একক নেই।
 */
import type { Conservation, DataStatus, GroupId, Species, SpeciesType } from '@/lib/types'
import { IUCN_ORDER } from '@/lib/utils'
import { BN_COLORS } from './colors'
import { FuzzyIndex, WORD_SPLIT, bnLocative, expandWord, loose, norm, resolveStem, stemCandidates, words, type Stem } from './text'
import {
  ALL_TERMS,
  ANAPHORA_TERMS,
  BYE_TERMS,
  COMPARE_TERMS,
  CONCEPTS,
  COUNT_EXCLUDE_AFTER,
  COUNT_TERMS,
  FIELDS,
  GREETING_TERMS,
  HELP_TERMS,
  IDENTITY_TERMS,
  JOIN_TERMS,
  LIST_TERMS,
  LITERATURE_TERMS,
  AMONG_TERMS,
  MEANING_TERMS,
  MORE_TERMS,
  NEWS_TERMS,
  POST_TERMS,
  STOP,
  THANKS_TERMS,
  WHY_TERMS,
  hasTerm,
  matchInside,
  matchSpans,
  type Concept,
  type Span,
  type Term,
} from './lexicon'
import { categoryOf, namesOf, plantFormOf } from './facts'
import { sizeOf } from './size'
import type { ChatTurn, Doc, DocType, Entity, EntityKind, HeadGroup, Hit, Key, KeyGroup, Plan, PlanFlags, SearchResult, SpeciesRow } from './types'

/** অঞ্চলভিত্তিক ওজন — নামের মিল সবচেয়ে জোরালো */
const NAME_W = 6
const KW_W = 2.5
const K1 = 1.2
const B_NAME = 0.3
const B_KW = 0.5
const B_TEXT = 0.75

const TYPE_PRIOR: Record<DocType, number> = { species: 1.15, poet: 1, news: 1, post: 0.9, static: 0.9 }

/** নাম কীভাবে মিলেছে তার ওপর বোনাস */
const ENTITY_BONUS: Record<EntityKind, number> = { exact: 40, stem: 32, loose: 25, head: 22, fuzzy: 18, carried: 30 }

type SpanHit = { start: number; end: number; ids: number[]; kind: EntityKind; matched: string }

const SEVERITY: Record<string, number> = Object.fromEntries(IUCN_ORDER.map((c, i) => [c, i]))

export type Entry = {
  doc: Doc
  idx: number
  isSpecies: boolean
  species?: Species
  type?: SpeciesType
  group?: GroupId
  category?: string
  conservation?: Conservation
  origin?: string
  status?: DataStatus
  hasImage: boolean
  hasVideo: boolean
  hasPoet: boolean
  nameWords: string[]
  priority: number
  lenName: number
  lenKw: number
  lenText: number
}

type Filters = {
  types: SpeciesType[]
  groups: GroupId[]
  categories: string[]
  conservation: Conservation[]
  origins: string[]
  statuses: DataStatus[]
  flags: string[]
  /** স্থান-নির্দিষ্ট প্রশ্নে ধরন বা দল না বললে কেবল প্রাণী ও উদ্ভিদ */
  organismsOnly: boolean
  /** স্থান-ধারণার প্রশ্নে (“নদী”, “দ্বীপ”) কেবল স্থান-রেকর্ড */
  placesOnly: boolean
  /** নামের মূল শব্দ দিয়ে গঠিত দল (“পেঁচা”, “বক”) — ওই রেকর্ডগুলোই */
  headIds?: Set<string>
  /** দলের সূক্ষ্ম শব্দের শ্রেণিবিন্যাসগত শর্ত (“সাপ” → সাপের গোত্রগুলো) */
  taxa: TaxonRule[]
  forms: ('vine' | 'shrub')[]
  similar?: Species
}

/** শ্রেণিবিন্যাসের শর্ত — `strict` হলে নামে শব্দটি থাকলেও শ্রেণিবিন্যাস মিলতে হয় */
type TaxonRule = { rank: 'order' | 'class' | 'family'; re: RegExp; key: string; strict: boolean }


function push(map: Map<string, number[]>, key: string, i: number): void {
  const arr = map.get(key)
  if (!arr) {
    map.set(key, [i])
    return
  }
  if (arr[arr.length - 1] !== i) arr.push(i)
}

/** শেষে ভুল করে জুড়ে যাওয়া যুক্তাক্ষর বাদ দেওয়া (“বাঘ্গ” → “বাঘ”); না থাকলে খালি স্ট্রিং */
function bareWord(w: string): string {
  if (w.length < 4 || !/্[ক-হ]$/.test(w)) return ''
  const b = w.slice(0, -2)
  return b.length >= 2 ? b : ''
}

/** স্বাভাবিকীকৃত লেখা থেকে ইনডেক্সযোগ্য শব্দ (এক অক্ষরের শব্দ বাদ) */
function tokens(normText: string): string[] {
  const out: string[] = []
  for (const w of normText.split(WORD_SPLIT)) if (w.length >= 2) out.push(w)
  return out
}

/** সহায়িকার শব্দ ও তথ্য-ক্ষেত্রের শব্দ — এগুলো একা প্রজাতির নাম হিসেবে জোরালো নয় */
const FIELD_TOKENS = new Set(FIELDS.flatMap((f) => f.t.tokens))
const HELP_TOKENS = new Set(HELP_TERMS.flatMap((t) => t.tokens))
/** সর্বনাম-জাতীয় শব্দ (“এর”, “এখানে”) — পাঠ্য-শর্ত হিসেবে অর্থহীন */
const ANAPHORA_TOKENS = new Set(ANAPHORA_TERMS.filter((t) => t.tokens.length === 1).map((t) => t.tokens[0]))
/** বহু-শব্দের স্থান-নামের প্রথম শব্দ হিসেবে যেসব সাধারণ শব্দ ধরা হয় না */
const PLACE_FIRST_DENY = new Set(
  ['চর', 'বগা', 'শেখ', 'বিল', 'হাওর', 'নদী', 'পাহাড়', 'দ্বীপ', 'উদ্যান', 'জলাবন', 'বন', 'সমুদ্র', 'উপকূল', 'খাল', 'পুকুর', 'মাঠ', 'গ্রাম', 'শহর', 'বাগান', 'জঙ্গল', 'জাতীয়', 'অভয়ারণ্য', 'বন্যপ্রাণী', 'লেক', 'উপত্যকা', 'হ্রদ'].map(norm),
)

/** প্রাণী-দলগুলো — উদ্ভিদের নামের সাথে এগুলো মিললে নামটি প্রজাতির নাম নয় */
const ANIMAL_GROUPS = new Set<GroupId>(['pranijogot', 'pakhi', 'machh', 'stanapayi', 'sarisrip', 'ubhochor', 'kitpotongo', 'ameruddondi'])
/** রঙের নাম — দল/বিভাগের আগে এলে গুণবাচক শব্দ (“নীল পাখি”, “হলুদ ফুল”), প্রজাতির নাম নয় */
const COLOR_WORDS = new Set(
  [...BN_COLORS.map((c) => c.name), 'খয়েরি', 'নীলচে', 'লালচে', 'সবুজে', 'কালচে', 'সোনালী', 'বাদামী', 'রুপালি', 'গোলাপী', 'ধূসর'].map(norm),
)
/** উদ্ভিদ-দলগুলো — “সবচেয়ে বড় গাছ” প্রশ্নে উচ্চতা মাপা হয় */
const PLANT_GROUPS = new Set<GroupId>(['udbhidful', 'gachhbon', 'chhatrak', 'onujib'])
/** “সবচেয়ে”, “সর্বোচ্চ” — পরের বিশেষণটির মাত্রা বোঝায় */
const SUPERLATIVE = new Set(['সবচেয়ে', 'সর্বোচ্চ', 'সর্বনিম্ন', 'সর্বাধিক', 'সর্ববৃহৎ', 'সর্বক্ষুদ্র'].map(norm))
/** আকার-বোঝক বিশেষণ — [শব্দ, মাপের ধরন, দিক] */
const SIZE_WORDS: Record<string, { metric: 'len' | 'height' | 'wt'; dir: 1 | -1 }> = Object.fromEntries(
  (
    [
      ['বড়', 'len', 1], ['বৃহৎ', 'len', 1], ['বিশাল', 'len', 1], ['দীর্ঘ', 'len', 1], ['লম্বা', 'len', 1], ['বড়ো', 'len', 1],
      ['উঁচু', 'height', 1], ['উচ্চ', 'height', 1],
      ['ছোট', 'len', -1], ['ক্ষুদ্র', 'len', -1], ['খাটো', 'len', -1], ['বেঁটে', 'len', -1], ['ছোটো', 'len', -1],
      ['ভারী', 'wt', 1], ['ভারীতম', 'wt', 1],
      ['হালকা', 'wt', -1],
    ] as [string, 'len' | 'height' | 'wt', 1 | -1][]
  ).map(([w, metric, dir]) => [norm(w), { metric, dir }]),
)
/** স্থানের বিকল্প নাম — একই জায়গার দুই রূপ (“চিটাগাং” = “চট্টগ্রাম”) */
const PLACE_ALIASES: Record<string, string> = Object.fromEntries(
  [['চিটাগাং', 'চট্টগ্রাম'], ['চিটাগাঙ্গ', 'চট্টগ্রাম'], ['চিটাগ্রাম', 'চট্টগ্রাম'], ['চিটাগাংয়', 'চট্টগ্রাম'], ['চিটাগাঙ্গয়', 'চট্টগ্রাম']].map(([a, b]) => [norm(a), norm(b)]),
)

const REGIONS = new Set(['ঢাকা', 'চট্টগ্রাম', 'সিলেট', 'খুলনা', 'বরিশাল', 'রাজশাহী', 'রংপুর', 'ময়মনসিংহ', 'বঙ্গোপসাগর'].map(norm))

/**
 * যেসব দল-শব্দে নামের উদাহরণই যথেষ্ট নয় — শ্রেণিবিন্যাসের নিয়ম হাতে দেওয়া।
 * `strict`: নামে শব্দটি থাকলেও শ্রেণিবিন্যাস মিলতে হবে (“সাপ-চোখ টিকটিকি” সাপ নয়)।
 */
const KEY_TAXON: Record<string, { rank: 'family' | 'order' | 'class'; re: RegExp; strict?: boolean }> = Object.fromEntries(
  (
    [
      ['পোকা', 'class', /^Insecta$/],
      ['প্রজাপতি', 'family', /^(Papilionidae|Nymphalidae|Pieridae|Lycaenidae|Hesperiidae|Riodinidae)$/],
      ['সাপ', 'family', /^(Colubridae|Elapidae|Viperidae|Pythonidae|Boidae|Homalopsidae|Natricidae|Typhlopidae|Xenopeltidae|Calamariidae|Pseudaspididae|Psammophiidae|Sibynophiidae|Pareidae|Pseudoxenodontidae|Acrochordidae)$/, true],
      ['টিকটিকি', 'family', /^(Gekkonidae|Eublepharidae)$/],
      ['গিরগিটি', 'family', /^(Agamidae|Chamaeleonidae)$/],
      ['মৌমাছি', 'family', /^(Apidae|Megachilidae|Halictidae|Colletidae|Andrenidae|Melittidae)$/],
      ['মশা', 'family', /^Culicidae$/],
      ['পিঁপড়া', 'family', /^Formicidae$/],
      ['ফড়িং', 'order', /^(Odonata|Orthoptera)$/],
      ['মাছি', 'order', /^Diptera$/],
      ['হাঙ্গর', 'order', /^(Carcharhiniformes|Lamniformes|Orectolobiformes|Squaliformes|Hexanchiformes|Heterodontiformes|Squatiniformes|Pristiophoriformes)$/],
      ['হাঙর', 'order', /^(Carcharhiniformes|Lamniformes|Orectolobiformes|Squaliformes|Hexanchiformes|Heterodontiformes|Squatiniformes|Pristiophoriformes)$/],
      ['কুমির', 'order', /^(Crocodilia|Crocodylia)$/],
      ['হরিণ', 'family', /^Cervidae$/],
    ] as [string, 'family' | 'order' | 'class', RegExp, boolean?][]
  ).map(([w, rank, re, strict]) => [norm(w), { rank, re, strict: !!strict }]),
)

function isOrganism(c: Concept): boolean {
  if (c.kind === 'type') return c.type === 'prani' || c.type === 'udbhid'
  if (c.kind === 'form') return true
  if (c.kind === 'group' || c.kind === 'category') return !c.place
  return false
}

function tfNorm(tf: number, len: number, avg: number, b: number): number {
  return tf / (tf + K1 * (1 - b + b * (len / (avg || 1))))
}

export class Engine {
  readonly docs: Doc[]
  readonly entries: Entry[]
  readonly speciesEntries: Entry[]
  readonly vocab: Set<string>
  readonly nameVocab: Set<string>
  readonly speciesCount: number

  private postName = new Map<string, number[]>()
  private postKw = new Map<string, number[]>()
  private postText = new Map<string, number[]>()
  private df = new Map<string, number>()
  private nameIndex = new Map<string, number[]>()
  private nameStemIndex = new Map<string, number[]>()
  private nameLooseIndex = new Map<string, number[]>()
  private nameWords = new Map<string, { idx: number; head: boolean }[]>()
  private nameLooseWords = new Map<string, { idx: number; head: boolean }[]>()
  /** প্রজাতির মূল নাম (উপনাম নয়) — “শকুন” বললে প্রজাতিটি, “পেঁচা” বললে দল */
  private primaryNames = new Set<string>()
  /** দলের সূক্ষ্ম শব্দের শ্রেণিবিন্যাসগত শর্ত */
  private keyTaxa = new Map<string, TaxonRule>()
  private placeFirst = new Map<string, number[]>()
  private placePrefix = new Map<string, number[]>()
  private fuzzy = new FuzzyIndex()
  private avgName = 1
  private avgKw = 1
  private avgText = 1
  private byId = new Map<string, Entry>()
  private bySlug = new Map<string, Entry>()
  private linkedPoets = new Map<string, { doc: Doc; index: number }[]>()
  private static cache = new WeakMap<Doc[], Engine>()

  /** একই ডক-তালিকার জন্য ইনডেক্স একবারই বানানো হয় */
  static forDocs(docs: Doc[]): Engine {
    let e = Engine.cache.get(docs)
    if (!e) {
      e = new Engine(docs)
      Engine.cache.set(docs, e)
    }
    return e
  }

  constructor(docs: Doc[]) {
    this.docs = docs
    const n = docs.length
    const vocab = new Set<string>()
    const nameVocab = new Set<string>()
    const nameStr: string[] = new Array(n)
    const kwStr: string[] = new Array(n)
    const textStr: string[] = new Array(n)
    const allNames: string[][] = new Array(n)

    // ---- ১ম পাস: স্বাভাবিকীকরণ (একবার) ও শব্দভাণ্ডার ----
    for (let i = 0; i < n; i++) {
      const d = docs[i]
      const sp = d.type === 'species' ? d.species : undefined
      const names = sp ? namesOf(sp) : [d.title]
      const textSrc = sp ? Object.values(d.facts || {}).join(' ') || d.text : d.text
      const ns = norm(names.join(' '))
      const ks = norm(d.keywords || '')
      const ts = norm(textSrc)
      nameStr[i] = ns
      kwStr[i] = ks
      textStr[i] = ts
      for (const w of ns.split(WORD_SPLIT)) {
        if (w.length >= 2) {
          vocab.add(w)
          nameVocab.add(w)
        }
      }
      for (const w of ks.split(WORD_SPLIT)) if (w.length >= 2) vocab.add(w)
      for (const w of ts.split(WORD_SPLIT)) if (w.length >= 2) vocab.add(w)
      allNames[i] = sp ? names.map(norm).filter(Boolean) : []
    }
    this.vocab = vocab
    this.nameVocab = nameVocab

    // ---- ২য় পাস: পোস্টিং তালিকা, নাম-ইনডেক্স, ছাঁকনির তথ্য ----
    const entries: Entry[] = new Array(n)
    let sumName = 0
    let sumKw = 0
    let sumText = 0
    for (let i = 0; i < n; i++) {
      const d = docs[i]
      const name = tokens(nameStr[i])
      const kw = tokens(kwStr[i])
      const text = tokens(textStr[i])
      this.addZone(this.postName, i, name)
      this.addZone(this.postKw, i, kw)
      this.addZone(this.postText, i, text)
      sumName += name.length
      sumKw += kw.length
      sumText += text.length
      const sp = d.type === 'species' ? d.species : undefined
      const e: Entry = {
        doc: d,
        idx: i,
        isSpecies: !!sp,
        species: sp,
        nameWords: sp ? words(sp.nameBn) : [],
        hasImage: !!sp?.image,
        hasVideo: !!sp?.media?.some((m) => m.kind === 'video' && m.url),
        hasPoet: !!sp?.poetViews?.length,
        priority: sp ? (sp.featured ? 2 : sp.dataStatus === 'verified' ? 1 : 0) : 0,
        lenName: name.length,
        lenKw: kw.length,
        lenText: text.length,
      }
      if (sp) {
        e.type = sp.type
        e.group = sp.group
        e.category = norm(categoryOf(sp))
        e.conservation = sp.conservation
        e.origin = sp.origin
        e.status = sp.dataStatus
        this.bySlug.set(sp.slug, e)
        for (const nm of allNames[i]) this.addName(i, nm)
        this.primaryNames.add(words(sp.nameBn).join(' '))
        if (sp.type === 'sahitto') {
          ;(sp.poetViews || []).forEach((pv, index) => {
            for (const slug of pv.speciesSlugs || []) {
              const arr = this.linkedPoets.get(slug)
              if (arr) arr.push({ doc: d, index })
              else this.linkedPoets.set(slug, [{ doc: d, index }])
            }
          })
        }
      }
      entries[i] = e
      this.byId.set(d.id, e)
    }
    this.entries = entries
    this.speciesEntries = entries.filter((e) => e.isSpecies)
    this.speciesCount = this.speciesEntries.length
    this.buildKeyTaxa()
    this.avgName = sumName / (n || 1)
    this.avgKw = sumKw / (n || 1)
    this.avgText = sumText / (n || 1)
    this.buildDf()
    // বহু-শব্দের স্থান-নামের প্রথম শব্দ (“ভাওয়াল” → “ভাওয়াল জাতীয় উদ্যান”, “রাতারগুল” → “রাতারগুল জলাবন”)
    for (const e of this.speciesEntries) {
      if (e.type !== 'sthan' || e.nameWords.length < 2) continue
      const w = e.nameWords[0]
      if (w.length < 3 || STOP.has(w) || PLACE_FIRST_DENY.has(w) || this.isCommonWord(w)) continue
      const arr = this.placeFirst.get(w)
      if (arr) arr.push(e.idx)
      else this.placeFirst.set(w, [e.idx])
    }
    // বহু-শব্দের স্থান-নামের শুরুর অংশ (“সেন্ট মার্টিন” → “সেন্ট মার্টিন দ্বীপ”, “সুন্দরবন পূর্ব” → “সুন্দরবন পূর্ব বন্যপ্রাণী অভয়ারণ্য”)
    for (const e of this.speciesEntries) {
      if (e.type !== 'sthan' || e.nameWords.length < 3) continue
      for (let n = 2; n <= Math.min(3, e.nameWords.length - 1); n++) {
        const key = e.nameWords.slice(0, n).map((w) => resolveStem(w, this.nameVocab)).join(' ')
        const arr = this.placePrefix.get(key)
        if (arr) arr.push(e.idx)
        else this.placePrefix.set(key, [e.idx])
      }
    }
  }

  /** একটি ডকের একটি অঞ্চলের শব্দগুলো ইনডেক্সে তোলে (নিজস্ব রূপ ১, স্টেম ০.৮/০.৬ ওজনে) */
  private addZone(post: Map<string, number[]>, i: number, toks: string[]): void {
    const tf = new Map<string, number>()
    for (const w of toks) {
      tf.set(w, (tf.get(w) || 0) + 1)
      for (const c of stemCandidates(w)) {
        const wt = this.vocab.has(c.s) ? 0.8 : c.safe ? 0.6 : 0
        if (wt) tf.set(c.s, (tf.get(c.s) || 0) + wt)
      }
    }
    for (const [k, v] of tf) {
      const arr = post.get(k)
      if (arr) arr.push(i, v)
      else post.set(k, [i, v])
    }
  }

  private addName(i: number, nm: string): void {
    const ws = words(nm)
    if (!ws.length || ws.length > 7) return
    const raw = ws.join(' ')
    push(this.nameIndex, raw, i)
    // বিভক্তিযুক্ত রূপ (“টাঙ্গুয়ার হাওরে”, “পদ্মায়”) মেলানোর জন্য স্টেম-রূপটি সবসময়ই রাখা হয়
    push(this.nameStemIndex, ws.map((w) => resolveStem(w, this.nameVocab)).join(' '), i)
    push(this.nameLooseIndex, loose(raw), i)
    ws.forEach((w, j) => {
      const lw = loose(w)
      if (lw.length < 2) return
      const head = j === ws.length - 1
      for (const [map, key] of [
        [this.nameWords, w],
        [this.nameLooseWords, lw],
      ] as [Map<string, { idx: number; head: boolean }[]>, string][]) {
        let arr = map.get(key)
        if (!arr) {
          arr = []
          map.set(key, arr)
        }
        if (!arr.some((x) => x.idx === i && x.head === head)) arr.push({ idx: i, head })
      }
      this.fuzzy.add(w)
    })
  }

  /** প্রতিটি শব্দ কয়টি ডকে আছে (যেকোনো অঞ্চলে) */
  private buildDf(): void {
    const n = this.entries.length
    const stamp = new Int32Array(n)
    let round = 0
    const keys = new Set<string>([...this.postName.keys(), ...this.postKw.keys(), ...this.postText.keys()])
    for (const k of keys) {
      round++
      let count = 0
      for (const post of [this.postName, this.postKw, this.postText]) {
        const arr = post.get(k)
        if (!arr) continue
        for (let j = 0; j < arr.length; j += 2) {
          const i = arr[j]
          if (stamp[i] !== round) {
            stamp[i] = round
            count++
          }
        }
      }
      this.df.set(k, count)
    }
  }

  private idf(k: string): number {
    const df = this.df.get(k)
    if (!df) return 0
    const n = this.entries.length
    return Math.log(1 + (n - df + 0.5) / (df + 0.5))
  }

  /** প্রশ্নের শব্দগুলোর সাপেক্ষে প্রতিটি ডকের পাঠ্য-স্কোর */
  scoreKeys(keys: Key[]): Float64Array {
    const out = new Float64Array(this.entries.length)
    for (const { k, w } of keys) {
      const idf = this.idf(k)
      if (idf <= 0) continue
      const pn = this.postName.get(k)
      if (pn) {
        for (let j = 0; j < pn.length; j += 2) {
          const e = this.entries[pn[j]]
          out[e.idx] += w * idf * NAME_W * tfNorm(pn[j + 1], e.lenName, this.avgName, B_NAME)
        }
      }
      const pk = this.postKw.get(k)
      if (pk) {
        for (let j = 0; j < pk.length; j += 2) {
          const e = this.entries[pk[j]]
          out[e.idx] += w * idf * KW_W * tfNorm(pk[j + 1], e.lenKw, this.avgKw, B_KW)
        }
      }
      const pt = this.postText.get(k)
      if (pt) {
        for (let j = 0; j < pt.length; j += 2) {
          const e = this.entries[pt[j]]
          out[e.idx] += w * idf * tfNorm(pt[j + 1], e.lenText, this.avgText, B_TEXT)
        }
      }
    }
    return out
  }

  /** কোনো ডকে শব্দটি আছে কি না (যেকোনো অঞ্চলে) */
  hasKey(idx: number, k: string): boolean {
    for (const post of [this.postName, this.postKw, this.postText]) {
      const arr = post.get(k)
      if (!arr) continue
      let lo = 0
      let hi = arr.length / 2 - 1
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        const v = arr[mid * 2]
        if (v === idx) return true
        if (v < idx) lo = mid + 1
        else hi = mid - 1
      }
    }
    return false
  }

  /** ডকের পাঠ্য (ছাপ ও বাক্য-অনুসন্ধানের জন্য) — ক্যাশ করা হয় না */
  plainOf(doc: Doc): string {
    if (doc.type === 'species' && doc.facts) return Object.values(doc.facts).join(' ')
    return doc.text
  }

  entryOf(doc: Doc): Entry | undefined {
    return this.byId.get(doc.id)
  }

  entryBySlug(slug: string): Entry | undefined {
    return this.bySlug.get(slug)
  }

  /** সাহিত্য-রেকর্ড থেকে এই প্রজাতির সাথে যুক্ত “কবির চোখে” অংশ */
  poetLinks(slug: string): { doc: Doc; index: number }[] {
    return this.linkedPoets.get(slug) || []
  }

  /** খুব সাধারণ শব্দ (অনেক রেকর্ডের লেখায় আছে) — একা এলে নাম হিসেবে ধরা হয় না */
  private isCommonWord(w: string): boolean {
    const arr = this.postText.get(w)
    const df = arr ? arr.length / 2 : 0
    return df > Math.max(5, 0.15 * this.speciesCount)
  }

  // ------------------------------------------------------------------
  // প্রশ্ন বিশ্লেষণ
  // ------------------------------------------------------------------

  private hasCount(seq: string[], cands: Stem[][]): boolean {
    for (const t of COUNT_TERMS) {
      if (!hasTerm(seq, cands, t)) continue
      if (t.tokens.length === 1 && t.tokens[0] === 'কত') {
        // “কত বড় / কত দিন” গণনা নয়
        for (let i = 0; i < seq.length; i++) {
          if (seq[i] === 'কত' && !COUNT_EXCLUDE_AFTER.has(seq[i + 1] || '')) return true
        }
        continue
      }
      return true
    }
    return false
  }

  /**
   * প্রশ্নে থাকা নামগুলো খুঁজে বের করে। `specific` মানে প্রশ্নে কোনো নির্দিষ্ট তথ্য চাওয়া হয়েছে
   * (“কুমিরের খাদ্য কী?”); না হলে দলের নাম (“কুমির”, “তাল”) প্রজাতির নামের চেয়ে এগিয়ে থাকে।
   * `wantsList` মানে তালিকা বা গণনা চাওয়া হয়েছে — তখন দলের নামই শর্ত, প্রজাতির নাম নয়।
   * `groups` দিলে একাধিক প্রজাতির নামের মূল শব্দ (“পেঁচা”, “বক”) প্রজাতির বদলে দল হিসেবে জমা হয়।
   */
  private findSpans(seq: string[], cands: Stem[][], specific = false, wantsList = false, groups?: HeadGroup[], ranked = false): SpanHit[] {
    const out: SpanHit[] = []
    const used = new Array<boolean>(seq.length).fill(false)
    const covered = new Array<boolean>(seq.length).fill(false)
    const orgCovered = new Array<boolean>(seq.length).fill(false)
    /** শব্দটি কত শব্দের প্রাণী/উদ্ভিদ-ধারণায় আছে (“তাল-জাতীয়” → ২, “বাদুড়” → ১) */
    const orgSpanLen = new Array<number>(seq.length).fill(0)
    for (const sp of matchSpans(seq, cands, CONCEPTS)) {
      const org = isOrganism(sp.value)
      for (let j = sp.start; j < sp.end; j++) {
        covered[j] = true
        if (org) {
          orgCovered[j] = true
          orgSpanLen[j] = Math.max(orgSpanLen[j], sp.end - sp.start)
        }
      }
    }
    const free = (i: number, n: number): boolean => {
      for (let j = i; j < i + n; j++) if (used[j]) return false
      return true
    }
    const take = (i: number, n: number, ids: number[], kind: EntityKind, matched: string): void => {
      for (let j = i; j < i + n; j++) used[j] = true
      out.push({ start: i, end: i + n, ids, kind, matched })
    }
    const nameOf = (span: string[], pre: Stem[][]): { ids: number[]; kind: EntityKind; rawKey: string } | null => {
      const rawKey = span.join(' ')
      let ids = this.nameIndex.get(rawKey)
      let kind: EntityKind = 'exact'
      if (!ids) {
        ids = this.nameStemIndex.get(span.map((w, j) => resolveStem(w, this.nameVocab, pre[j])).join(' '))
        kind = 'stem'
      }
      if (!ids) {
        ids = this.nameLooseIndex.get(loose(rawKey))
        kind = 'loose'
      }
      return ids ? { ids, kind, rawKey } : null
    }
    const fullName = (i: number, n: number) => nameOf(seq.slice(i, i + n), cands.slice(i, i + n))
    /** শব্দটি যেসব প্রজাতির নামের শেষ শব্দ — “পেঁচা” → ১৬টি পেঁচা */
    const headIds = (i: number): number[] => {
      const ids = new Set<number>()
      for (const f of [seq[i], resolveStem(seq[i], this.nameVocab, cands[i]), bareWord(seq[i])]) {
        if (!f) continue
        for (const x of this.nameWords.get(f) || []) if (x.head) ids.add(x.idx)
      }
      return [...ids]
    }

    // ১) বহু-শব্দের পূর্ণ নাম (“নোনা কুমির”, “ঘরের মাছি”)
    const maxN = Math.min(6, seq.length)
    for (let n = maxN; n >= 2; n--) {
      for (let i = 0; i + n <= seq.length; i++) {
        if (!free(i, n)) continue
        const m = fullName(i, n)
        if (m) take(i, n, m.ids, m.kind, m.rawKey)
      }
    }
    // ১খ) বহু-শব্দের স্থান-নামের শুরুর অংশ (“সেন্ট মার্টিনে পাখি” → “সেন্ট মার্টিন দ্বীপ”)
    for (let n = Math.min(3, seq.length); n >= 2; n--) {
      for (let i = 0; i + n <= seq.length; i++) {
        if (!free(i, n)) continue
        const ids = this.placePrefix.get(seq.slice(i, i + n).map((w, j) => resolveStem(w, this.nameVocab, cands[i + j])).join(' '))
        if (ids) take(i, n, ids, 'stem', seq.slice(i, i + n).join(' '))
      }
    }
    // ২) এক-শব্দের পূর্ণ নাম (“দোয়েল”, “শাপলা”) — সর্বনাম (“তারা”, “এখানে”) কখনো নাম নয়;
    //    দলের নামও (“কুমির”, “তাল”) আলাদা প্রজাতির নাম হয় না, যদি না নির্দিষ্ট তথ্য চাওয়া হয়
    for (let i = 0; i < seq.length; i++) {
      const w = seq[i]
      if (used[i] || STOP.has(w) || ANAPHORA_TOKENS.has(w) || w.length < 2 || this.isCommonWord(w)) continue
      const primary = [w, resolveStem(w, this.nameVocab, cands[i])].some((f) => this.primaryNames.has(f))
      if (covered[i]) {
        // শব্দটি কোনো ধারণার অংশ (“তাল”, “বাদুড়”, “নদী”, “বিল”): হুবহু কোনো রেকর্ডের মূল নাম হলে সেটিই উত্তর দেয় —
        // কিন্তু তালিকা বা ক্রম চাইলে (“বাদুড়ের নাম বলুন”, “সবচেয়ে বড় নদী”) ধারণাটিই শর্ত;
        // “তাল-জাতীয়” বা “তাল জাতীয় গাছ” প্রশ্নে বিভাগটিই শর্ত, প্রজাতির নাম নয়
        const exact = this.nameIndex.has(w) || this.nameStemIndex.has(resolveStem(w, this.nameVocab, cands[i]))
        const groupWord = [w, ...cands[i].map((c) => c.s)].some((k) => this.keyTaxa.has(k))
        const asRecord = primary && exact && !wantsList && !ranked && (!groupWord || specific) && (orgCovered[i] ? orgSpanLen[i] === 1 : specific)
        if (!asRecord) continue
      }
      // দলের নাম (“পেঁচা”, “শকুন”, “বক”) — একাধিক প্রজাতির নামের শেষ শব্দ হলে তালিকাই উত্তর;
      // হুবহু কোনো প্রজাতির মূল নাম হলে (“শকুন”, “তাল”) সেই প্রজাতি, তবে তালিকা বা ক্রম চাইলে দল
      const hIds = headIds(i)
      if (hIds.length >= 2) {
        const placeish = !this.placeFirst.has(w) && cands[i].some((c) => this.placeFirst.has(c.s)) && hIds.every((id) => this.entries[id].type !== 'sthan')
        if (!placeish && (wantsList || ranked || !primary)) {
          used[i] = true
          groups?.push({ word: resolveStem(w, this.nameVocab, cands[i]) || w, docs: hIds.map((idx) => this.entries[idx].doc), start: i, end: i + 1 })
          continue
        }
      }
      const m = fullName(i, 1) || (bareWord(w) ? nameOf([bareWord(w)], [stemCandidates(bareWord(w))]) : null)
      if (!m) continue
      // স্থান-নামের প্রথম শব্দের বিভক্তি-রূপ (“সিংড়ায়”, “সাজেকে”) প্রজাতির নামের চেয়ে এগিয়ে — পরের ধাপে ধরা হয়
      if (!this.placeFirst.has(w) && cands[i].some((c) => this.placeFirst.has(c.s)) && m.ids.every((id) => this.entries[id].type !== 'sthan')) continue
      take(i, 1, m.ids, m.kind, m.rawKey)
    }
    // ৩খ) বহু-শব্দের স্থান-নামের প্রথম শব্দ (“ভাওয়ালে” → “ভাওয়াল জাতীয় উদ্যান”, “রাতারগুলে” → “রাতারগুল জলাবন”)
    for (let i = 0; i < seq.length; i++) {
      const w = seq[i]
      if (used[i] || covered[i] || STOP.has(w) || ANAPHORA_TOKENS.has(w) || w.length < 3 || this.isCommonWord(w)) continue
      let ids = this.placeFirst.get(w)
      if (!ids) {
        const stem = resolveStem(w, this.nameVocab, cands[i])
        if (stem !== w) ids = this.placeFirst.get(stem)
        // “সাজেকে” → “সাজেক”: শব্দভাণ্ডারে থাকা অন্য রূপ (“সাজে”) বাদ দিয়ে স্থান-নামের রূপটি
        if (!ids) for (const c of [...cands[i]].sort((a, b) => Number(b.safe) - Number(a.safe))) {
          const hit = this.placeFirst.get(c.s)
          if (hit) {
            ids = hit
            break
          }
        }
      }
      if (!ids?.length) continue
      take(i, 1, ids, 'head', w)
    }
    // ৩) বহু-শব্দের নামের মূল শব্দ (“বাঘ” → “বাংলার বাঘ”, “বাঘের” → “বাঘ”)
    //    “পাখি”, “সাপ”, “তাল-জাতীয়” — ধারণা-শব্দ হলে প্রজাতির নাম ধরা হয় না
    for (let i = 0; i < seq.length; i++) {
      const w = seq[i]
      if (used[i] || covered[i] || STOP.has(w) || ANAPHORA_TOKENS.has(w) || w.length < 2 || this.isCommonWord(w)) continue
      const stem = resolveStem(w, this.nameVocab, cands[i])
      const bare = bareWord(w)
      const heads = (form: string) => (this.nameWords.get(form) || []).filter((x) => x.head)
      let hits = heads(w)
      if (!hits.length && stem !== w) hits = heads(stem)
      // “বাঘ্গ” → “বাঘ”: শেষে ভুল করে জুড়ে যাওয়া যুক্তাক্ষর বাদ দিয়ে দেখা
      if (!hits.length && bare) hits = heads(bare)
      // বানানভেদ কেবল তখনই, যখন শব্দটি হুবহু কোনো নামে নেই (“বাঘ” যেন “বাগ” না হয়)
      if (!hits.length && loose(w).length >= 4) hits = (this.nameLooseWords.get(loose(w)) || []).filter((x) => x.head)
      if (!hits.length) continue
      const ids = [...new Set(hits.map((x) => x.idx))]
      if (ids.length >= 2) {
        // একাধিক প্রজাতির নামের মূল শব্দ (“পেঁচা”, “বক”, “লতা”) — কোনো একটি প্রজাতি নয়, দল
        used[i] = true
        groups?.push({ word: stem || w, docs: ids.map((idx) => this.entries[idx].doc), start: i, end: i + 1 })
        continue
      }
      take(i, 1, ids, 'head', w)
    }
    // ৪) টাইপো: যেসব শব্দ শব্দভাণ্ডারে নেই, তার কাছাকাছি নামের শব্দ খোঁজা
    for (let i = 0; i < seq.length; i++) {
      if (used[i]) continue
      const w = seq[i]
      if (STOP.has(w) || ANAPHORA_TOKENS.has(w) || w.length < 2 || this.vocab.has(w)) continue
      const maxD = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0
      if (!maxD) continue
      const pool = new Set<number>()
      for (const [lw] of this.fuzzy.lookup(w, maxD).slice(0, 3)) {
        for (const x of this.nameLooseWords.get(lw) || []) if (x.head) pool.add(x.idx)
      }
      if (pool.size) take(i, 1, [...pool], 'fuzzy', w)
    }
    return out.sort((a, b) => a.start - b.start)
  }

  private makeEntity(doc: Doc, kind: EntityKind, matched: string, start: number, end: number, alternatives: Doc[]): Entity {
    return { doc, species: doc.species, slug: doc.species?.slug || '', name: doc.species?.nameBn || doc.title, matched, kind, start, end, alternatives, isPlace: false }
  }

  /** আগের ব্যবহারকারীর প্রশ্নগুলোর মধ্যে সর্বশেষ তালিকা-প্রশ্নের বিশ্লেষণ (“এর মধ্যে …” ধরার জন্য) */
  private lastListPlan(history: ChatTurn[]): Plan | undefined {
    let seen = 0
    for (let i = history.length - 1; i >= 0 && seen < 3; i--) {
      const turn = history[i]
      if (!turn || turn.role !== 'user' || typeof turn.content !== 'string' || !turn.content.trim()) continue
      seen++
      const p = this.analyze(turn.content.slice(0, 500), history.slice(0, i))
      if (p.intent === 'list' || p.intent === 'count' || p.intent === 'overview') return p
    }
    return undefined
  }

  /** প্রশ্নে থাকা রেকর্ডগুলো (নাম/উপনাম/বানানভেদ/টাইপোসহ) */
  private findEntities(seq: string[], cands: Stem[][], specific = false, wantsList = false, groups?: HeadGroup[], ranked = false): Entity[] {
    const spans = this.findSpans(seq, cands, specific, wantsList, groups, ranked)
    if (!spans.length) return []
    const inSpan = new Array<boolean>(seq.length).fill(false)
    for (const s of spans) for (let j = s.start; j < s.end; j++) inSpan[j] = true
    // একই নামে একাধিক রেকর্ড থাকলে বাকি প্রশ্নের প্রসঙ্গ দিয়ে সঠিকটি বেছে নেওয়া
    const ctx: Key[] = []
    const seen = new Set<string>()
    for (let i = 0; i < seq.length; i++) {
      if (inSpan[i] || STOP.has(seq[i]) || seq[i].length < 2) continue
      for (const [k, w] of expandWord(seq[i], this.vocab, cands[i])) {
        if (seen.has(k)) continue
        seen.add(k)
        ctx.push({ k, w, soft: false })
      }
    }
    const base = ctx.length ? this.scoreKeys(ctx) : null
    return spans.map((s) => {
      const ranked = s.ids
        .map((idx) => ({ e: this.entries[idx], score: (base ? base[idx] : 0) + this.entries[idx].priority * 0.5 }))
        .sort((a, b) => b.score - a.score)
      const best = ranked[0].e
      const alternatives = ranked.slice(1, 4).map((r) => r.e.doc)
      return this.makeEntity(best.doc, s.kind, s.matched, s.start, s.end, alternatives)
    })
  }

  /** পূর্বের বার্তা থেকে সর্বশেষ প্রজাতি (“এর খাদ্য কী”-র জন্য) — আগে ব্যবহারকারীর প্রশ্ন, পরে উত্তর */
  private lastEntity(history: ChatTurn[]): Entity | undefined {
    for (const role of ['user', 'ai']) {
      for (let i = history.length - 1; i >= 0; i--) {
        const turn = history[i]
        if (!turn || turn.role !== role || typeof turn.content !== 'string') continue
        const seq = words(turn.content.slice(0, 400))
        if (!seq.length) continue
        const found = this.findEntities(seq, seq.map((w) => stemCandidates(w)))
        if (found.length) return found[0]
      }
    }
    return undefined
  }

  analyze(query: string, history: ChatTurn[] = []): Plan {
    history = history.slice(-6)
    const raw = (query || '').trim().slice(0, 500)
    const seq = words(raw)
    const flags: PlanFlags = {
      list: false, count: false, compare: false, literature: false, why: false, all: false, more: false, meaning: false,
      help: false, news: false, post: false, greeting: false, thanks: false, identity: false, bye: false,
    }
    const plan: Plan = {
      raw, norm: norm(raw), seq, cands: [], keys: [], concepts: [], fieldSpans: [], fields: [], codes: [], flags,
      intent: 'empty', entities: [], places: [], echo: '', terms: [], hardConcepts: [], placeKeys: [], keyGroups: [], headGroups: [],
    }
    if (!seq.length) return plan
    const cands = seq.map((w) => stemCandidates(w))
    plan.cands = cands
    const has = (list: Term[]) => list.some((t) => hasTerm(seq, cands, t))
    flags.greeting = has(GREETING_TERMS)
    flags.thanks = has(THANKS_TERMS)
    flags.identity = has(IDENTITY_TERMS)
    flags.bye = has(BYE_TERMS)
    flags.list = has(LIST_TERMS)
    flags.count = this.hasCount(seq, cands)
    flags.compare = has(COMPARE_TERMS)
    flags.literature = has(LITERATURE_TERMS)
    flags.why = has(WHY_TERMS)
    flags.all = has(ALL_TERMS)
    flags.more = has(MORE_TERMS)
    flags.meaning = has(MEANING_TERMS)
    flags.help = has(HELP_TERMS)
    flags.news = has(NEWS_TERMS)
    flags.post = has(POST_TERMS)

    const fieldSpans = matchSpans(seq, cands, FIELDS)
    plan.fieldSpans = fieldSpans
    plan.fields = [...new Set(fieldSpans.map((s) => s.value))]
    // “তাল-জাতীয় গাছের উচ্চতা কত” — নির্দিষ্ট তথ্য-ক্ষেত্র থাকলে “কত” গণনা নয়
    if (fieldSpans.some((s) => s.value !== 'about')) flags.count = false

    // নির্দিষ্ট তথ্য চাওয়া হলে (“কুমিরের খাদ্য কী?”) দলের নামও প্রজাতির নাম হিসেবে ধরা হয়
    // “সবচেয়ে বড় প্রাণী কোনটি?” — আকার / উচ্চতা / ওজন অনুযায়ী ক্রম
    let rankAt = -1
    for (let i = 0; i < seq.length && rankAt < 0; i++) {
      if (!SUPERLATIVE.has(seq[i]) && !cands[i].some((c) => SUPERLATIVE.has(c.s))) continue
      for (let j = i + 1; j < Math.min(seq.length, i + 3); j++) {
        if (STOP.has(seq[j]) && !SIZE_WORDS[seq[j]]) continue
        const hit = SIZE_WORDS[seq[j]] ?? cands[j].map((c) => SIZE_WORDS[c.s]).find(Boolean)
        if (hit) {
          plan.rank = { ...hit, word: seq[j] }
          rankAt = j
        }
        break
      }
    }
    const specific = plan.fields.some((f) => f !== 'about') || flags.why || flags.literature
    const wantsList = flags.list || flags.count || flags.all
    const headGroups: HeadGroup[] = []
    let found = this.findEntities(seq, cands, specific, wantsList, headGroups, !!plan.rank)
    const entMask = new Array<boolean>(seq.length).fill(false)
    for (const e of found) for (let j = e.start; j < e.end; j++) entMask[j] = true
    // নামের সাথে মিলে যাওয়া ধারণা-শব্দ বাদ (যেমন “কুমির” একই সাথে নাম ও দল)
    const conceptSpans = matchSpans(seq, cands, CONCEPTS).filter((sp) => {
      for (let j = sp.start; j < sp.end; j++) if (entMask[j]) return false
      return true
    })
    // বড় ধারণা-বাক্যাংশের ভেতরে থাকা প্রাণী/উদ্ভিদ-ধারণাও ধরা হয় (“শীতের পাখি” → পরিযায়ী + পাখি)
    const outer = conceptSpans.filter((sp) => !isOrganism(sp.value))
    for (const sp of matchInside(seq, cands, CONCEPTS, isOrganism)) {
      if (conceptSpans.some((x) => x.value === sp.value)) continue
      if (!outer.some((o) => sp.start >= o.start && sp.end <= o.end)) continue
      let clash = false
      for (let j = sp.start; j < sp.end; j++) if (entMask[j]) clash = true
      if (!clash) conceptSpans.push(sp)
    }
    // এক-শব্দের নাম যদি প্রশ্নের দল/ধরনের সাথে না মেলে, তবে সেটি নাম নয় — সাধারণ শব্দ
    // (“নীল পাখি” প্রশ্নে “নীল” উদ্ভিদের নাম হলেও এখানে পাখির রঙ)
    const orgConcepts = conceptSpans.filter((sp) => isOrganism(sp.value))
    found = found.filter((e) => {
      const sp = e.doc.species
      if (!sp || sp.type === 'sthan' || e.end - e.start !== 1) return true
      if (!orgConcepts.length) return true
      const colored = COLOR_WORDS.has(e.matched) || cands[e.start].some((c) => COLOR_WORDS.has(c.s))
      // বিভক্তি-যুক্ত রূপ (“শাপলার ফুল”, “বাঘের মতো পাখি”) নামটিকেই বিষয়বস্তু বোঝায়;
      // তবে রঙের নাম প্রাণী-দলের আগে এলে গুণবাচক (“নীলের পাখি” = নীল পাখি)
      if (cands[e.start]?.length) return !colored || !orgConcepts.some((c) => c.value.kind === 'group' && ANIMAL_GROUPS.has(c.value.group))
      // রঙের নাম (“নীল পাখি”, “হলুদ ফুল”, “কালো মাছ”) গুণবাচক শব্দ
      if (colored) return false
      return !orgConcepts.some((c) => {
        const v = c.value
        // উদ্ভিদের নাম উদ্ভিদ-দল/বিভাগের সাথে সবসময় মেলে (“জাম গাছ”, “শাপলা ফুল”)
        if (v.kind === 'group') return sp.type === 'prani' ? sp.group !== v.group : ANIMAL_GROUPS.has(v.group)
        if (v.kind === 'type') return sp.type !== v.type
        if (v.kind === 'category') return sp.type === 'prani' && norm(categoryOf(sp)) !== norm(v.category)
        return false
      })
    })
    // ---- “এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?” — আগের তালিকার স্থান/দল/ধরন ধরে নেওয়া ----
    const among = has(AMONG_TERMS) || (flags.more && !found.length && !conceptSpans.length) || (!!plan.rank && !found.length && !conceptSpans.length && !headGroups.length)
    const carried: Entity[] = []
    let listContext: Plan | undefined
    if (among) {
      const lp = this.lastListPlan(history)
      listContext = lp
      if (lp) {
        for (const sp of lp.concepts) if (!conceptSpans.some((x) => x.value === sp.value)) conceptSpans.push({ ...sp, start: -1, end: -1 })
        for (const g of lp.headGroups || []) if (!headGroups.some((x) => x.word === g.word)) headGroups.push({ ...g, start: -1, end: -1 })
        for (const e of [...lp.places, ...lp.entities]) {
          if (found.some((x) => x.doc.id === e.doc.id)) continue
          const c: Entity = { ...e, kind: 'carried', start: -1, end: -1, isPlace: e.isPlace }
          found.push(c)
          carried.push(c)
        }
      }
    }
    // “সবচেয়ে বিপন্ন” — সবচেয়ে ঝুঁকিপূর্ণ শ্রেণি, অর্থাৎ অত্যন্ত সংকটাপন্ন (CR)
    for (let i = 0; i < conceptSpans.length; i++) {
      const sp = conceptSpans[i]
      const v = sp.value
      if (v.kind !== 'conservation' || v.codes === '*' || v.codes.length < 3) continue
      if (!seq.slice(Math.max(0, sp.start - 2), sp.start).some((w) => SUPERLATIVE.has(w))) continue
      conceptSpans[i] = { ...sp, value: { kind: 'conservation', codes: ['CR'], label: 'অত্যন্ত সংকটাপন্ন (CR)' } }
    }
    // একই ধারণা দুবার এলে (“শাক-সবজি”) সবচেয়ে লম্বা বাক্যাংশটি রাখা হয়
    const widest = new Map<string, Span<Concept>>()
    for (const sp of conceptSpans) {
      const c = sp.value
      const keys = c.kind === 'group' ? (c.keys || []).filter((k) => k === sp.raw || cands[sp.start]?.some((x) => x.s === k)) : []
      const key = `${c.kind}:${c.label}:${keys.join(',')}`
      const cur = widest.get(key)
      if (!cur || sp.end - sp.start > cur.end - cur.start) widest.set(key, sp)
    }
    conceptSpans.splice(0, conceptSpans.length, ...widest.values())
    plan.concepts = conceptSpans
    for (const sp of conceptSpans) {
      if (sp.value.kind !== 'conservation') continue
      const codes = sp.value.codes === '*' ? [sp.raw.toUpperCase() as Conservation] : sp.value.codes
      for (const c of codes) if (!plan.codes.includes(c)) plan.codes.push(c)
    }

    // ---- বিষয়বস্তু (subject) নাকি পরিপ্রেক্ষিত (place) ----
    const organism =
      found.some((e) => e.doc.species && e.doc.species.type !== 'sthan') ||
      conceptSpans.some((sp) => isOrganism(sp.value)) ||
      headGroups.some((g) => g.docs.some((d) => d.species && d.species.type !== 'sthan'))
    const otherContent = seq.some((w, i) => !entMask[i] && !STOP.has(w) && w.length >= 2)
    for (const e of found) {
      const sp = e.doc.species
      if (sp?.type !== 'sthan') continue
      if (e.kind === 'carried') {
        e.isPlace = true
        continue
      }
      const inflected = e.matched !== norm(sp.nameBn)
      e.isPlace = organism || flags.list || flags.count || (inflected && otherContent)
    }
    let subjects = found.filter((e) => !e.isPlace)
    plan.places = found.filter((e) => e.isPlace)

    // ---- “এর খাদ্য কী” — পূর্বের প্রশ্নের প্রজাতি ----
    const anaphora = has(ANAPHORA_TERMS)
    let contextFound = carried.length > 0 || conceptSpans.some((sp) => sp.start < 0) || headGroups.some((g) => g.start < 0)
    if (!subjects.length && (anaphora || flags.more) && !contextFound) {
      const prev = this.lastEntity(history)
      if (prev) {
        prev.kind = 'carried'
        prev.start = -1
        prev.end = -1
        plan.carried = prev
        contextFound = true
        if (prev.doc.species?.type === 'sthan') {
          prev.isPlace = true
          plan.places = [...plan.places, prev]
        } else subjects = [prev]
      }
    }
    // Help vocabulary can collide with names (“ছবি” is also a butterfly; “শেয়ার” fuzzily matches a falcon).
    // Remove weak subjects before building keys, otherwise the separate help index receives an empty query.
    if (flags.help && !conceptSpans.length && !headGroups.length && subjects.every((e) => this.weakSubject(e, seq))) {
      found = found.filter((e) => e.isPlace)
      subjects = []
    }
    plan.entities = subjects
    plan.headGroups = headGroups
    if (plan.rank) {
      // ক্রম-প্রশ্ন কেবল দল/ধরনের জন্য — কোনো নির্দিষ্ট প্রজাতির নাম থাকলে সেটিই বিষয়বস্তু
      // (“সুন্দরবনের সবচেয়ে বড় প্রাণী” — স্থানের ভেতরে ক্রম চলে)
      const kinds = conceptSpans.map((sp) => sp.value)
      const placeOnly = kinds.length > 0 && kinds.every((c) => c.kind === 'place' || ((c.kind === 'group' || c.kind === 'category') && c.place))
      if (subjects.length) plan.rank = undefined
      else if (placeOnly) {
        // স্থানের মধ্যে কেবল নদীর দৈর্ঘ্য তুলনীয়; পাহাড়ের উচ্চতার তথ্য অসম্পূর্ণ
        const river = kinds.some((c) => c.kind === 'category' && norm(c.category) === norm('নদী'))
        if (!(river && plan.rank.metric === 'len')) {
          plan.rankNote = plan.rank.word
          plan.rank = undefined
        }
      } else if (kinds.length && !kinds.some((c) => isOrganism(c)) && !headGroups.length) plan.rank = undefined
      // দল/ধরন বা নামের মূল শব্দের দল না থাকলে (“সবচেয়ে বড় কোনটি”) সব প্রাণী ও উদ্ভিদের মধ্যে ক্রম
    }
    if (plan.rank && plan.rank.metric === 'len') {
      const kinds = conceptSpans.map((sp) => sp.value)
      const plant = kinds.some(
        (c) =>
          (c.kind === 'type' && c.type === 'udbhid') ||
          (c.kind === 'form' && c.type === 'udbhid') ||
          (c.kind === 'group' && PLANT_GROUPS.has(c.group)) ||
          (c.kind === 'category' && !c.place),
      )
      const animal = kinds.some((c) => (c.kind === 'type' && c.type === 'prani') || (c.kind === 'group' && ANIMAL_GROUPS.has(c.group)))
      const headPlant = headGroups.length > 0 && headGroups.every((g) => g.docs.every((d) => d.species?.type === 'udbhid'))
      const vine = kinds.some((c) => c.kind === 'form' && c.keys.includes(norm('লতা')))
      if (!vine && ((plant && !animal) || (headPlant && !animal))) plan.rank.metric = 'height'
    }

    // Flower/fruit size is not the height of its plant. Ask for the plant explicitly to rank height.
    if (plan.rank && !seq.some((w) => [norm('গাছ'), norm('উদ্ভিদ'), norm('বৃক্ষ')].includes(w)) &&
        conceptSpans.some((sp) => sp.value.kind === 'category' && [norm('ফুল'), norm('ফল')].includes(sp.raw))) {
      plan.rankNote = plan.rank.word
      plan.rank = undefined
    }

    // ---- অনুসন্ধানের শব্দ ----
    const subjectMask = new Array<boolean>(seq.length).fill(false)
    for (const e of found) for (let j = e.start; j < e.end; j++) subjectMask[j] = true
    // স্থানের নামটি বাদ যায় না — “সুন্দরবনে কী প্রাণী” প্রশ্নে স্থানটি পাঠ্য-শর্ত হিসেবে কাজ করে
    const placeMask = new Array<boolean>(seq.length).fill(false)
    for (const e of plan.places) for (let j = e.start; j < e.end; j++) if (j >= 0) placeMask[j] = true
    // বহুশব্দের স্থান-নামে প্রথম শব্দটিই মূল শর্ত (“টাঙ্গুয়ার হাওর” → “টাঙ্গুয়ার”); বাকিগুলো সাধারণ শব্দ
    const placeFirst = new Set<number>()
    for (const e of plan.places) if (e.start >= 0) placeFirst.add(e.start)
    const conceptMask = new Array<boolean>(seq.length).fill(false)
    for (const sp of conceptSpans) for (let j = sp.start; j < sp.end; j++) conceptMask[j] = true
    for (const g of headGroups) for (let j = Math.max(0, g.start); j < g.end; j++) conceptMask[j] = true
    const keyMap = new Map<string, Key>()
    const groups: KeyGroup[] = []
    let buf: string[] = []
    const put = (k: string, w: number, soft: boolean) => {
      const cur = keyMap.get(k)
      if (!cur) keyMap.set(k, { k, w, soft })
      else {
        if (w > cur.w) cur.w = w
        if (!soft) cur.soft = false
      }
      buf.push(k)
    }
    const putWord = (w: string, weight: number, soft: boolean, pre?: Stem[]) => {
      if (w.length < 2 || w.includes(' ')) return
      for (const [k, wt] of expandWord(w, this.vocab, pre)) put(k, weight * wt, soft)
    }
    /** নতুন শর্ত-গোষ্ঠী শুরু করে — `into` দিলে আগের গোষ্ঠীতেই যোগ হয় (“পদ্মা ও মেঘনা”) */
    const group = (place: boolean, into?: string[]): string[] => {
      if (into) {
        buf = into
        return into
      }
      const g: string[] = []
      groups.push({ keys: g, place })
      buf = g
      return g
    }
    const placeKey = (w: string, pre?: Stem[]): void => {
      const stem = resolveStem(w, this.nameVocab, pre)
      // স্থান-নামের প্রথম শব্দটিই মূল শর্ত; বিভক্তি-রূপের আগে সেটি খোঁজা হয় (“সাজেকে” → “সাজেক”, “সিংড়ায়” → “সিংড়া”)
      const forms = [w, stem, ...(pre || []).filter((c) => c.safe).map((c) => c.s), ...(pre || []).map((c) => c.s)]
      const key = forms.find((k) => this.placeFirst.has(k)) ?? stem
      put(key, 1, false)
      // শুধু স্বীকৃত বিভক্তি/স্থান-অনুসর্গ; অসংলগ্ন ছোট স্টেম নয়।
      for (const c of this.placeCompounds([key])) put(c, 0.8, false)
      plan.placeKeys.push(key)
    }
    // যোজক শব্দ দিয়ে যুক্ত শর্ত একই গোষ্ঠীতে থাকে — “পদ্মা ও মেঘনার মাছ”-এ যেকোনো একটি মিললেই চলবে
    let lastAt = -1
    let lastGroup: string[] | null = null
    const joinedGroup = (i: number): string[] | undefined => {
      // মাঝখানে অন্তত একটি যোজক শব্দ (“ও”, “এবং”) থাকতে হয় — পাশাপাশি দুটি শব্দ আলাদা শর্ত
      if (!lastGroup || i - lastAt < 2) return undefined
      for (let j = lastAt + 1; j < i; j++) if (!JOIN_TERMS.has(seq[j])) return undefined
      return lastGroup
    }
    const fieldMask = new Array<boolean>(seq.length).fill(false)
    for (const sp of fieldSpans) for (let j = sp.start; j < sp.end; j++) fieldMask[j] = true
    for (let i = 0; i < seq.length; i++) {
      if (conceptMask[i] || (subjectMask[i] && !placeMask[i])) continue
      const w = seq[i]
      // বিভক্তি-যুক্ত রূপও (“প্রজাতির”, “ধরনের”, “সংখ্যায়”) স্টপ-ওয়ার্ড
      if (w.length < 2 || ANAPHORA_TOKENS.has(w) || STOP.has(w) || cands[i].some((c) => STOP.has(c.s))) continue
      // “সবচেয়ে বড় প্রাণী” — বিশেষণটি ছাঁকনি নয়, ক্রমের নির্দেশ
      if (i === rankAt) continue
      // স্থানের নামটি বাদ যায় না — “সুন্দরবনে কী প্রাণী” প্রশ্নে স্থানটি পাঠ্য-শর্ত হিসেবে কাজ করে
      if (placeMask[i] && !placeFirst.has(i)) continue
      // দলের প্রশ্নে তথ্য-ক্ষেত্রের শব্দ (“পাখির বাসস্থান কী”) ছাঁকনি নয় — কেবল র‍্যাঙ্কিংয়ে সাহায্য করে
      if (fieldMask[i] && !subjects.length) {
        const keep = buf
        buf = []
        putWord(w, 0.7, true, cands[i])
        buf = keep
        continue
      }
      const into = joinedGroup(i)
      const alias = [w, ...cands[i].map((c) => c.s)].map((k) => PLACE_ALIASES[k]).find(Boolean)
      const region = alias || [w, ...cands[i].map((c) => c.s)].find((k) => REGIONS.has(k))
      const g = group(placeMask[i] || !!region, into)
      if (placeMask[i]) {
        placeKey(w, cands[i])
      } else if (region) {
        put(region, 1, false)
        for (const k of this.placeCompounds([region])) put(k, 0.8, false)
        plan.placeKeys.push(region)
        plan.terms.push(bnLocative(region))
      } else {
        putWord(w, 1, false, cands[i])
        // স্থানের বিকল্প নাম (“চিটাগাংয়ে” → “চট্টগ্রাম”)
        const alias = PLACE_ALIASES[w] ?? PLACE_ALIASES[w.replace(/[ের]$/, '').replace(/ে$/, '')] ?? cands[i].map((c) => PLACE_ALIASES[c.s]).find(Boolean)
        if (alias) put(alias, 1, false)
        const color = [w, ...cands[i].map((c) => c.s)].find((x) => COLOR_WORDS.has(x))
        plan.terms.push(alias ? bnLocative(alias) : color || w)
      }
      if (!into) {
        lastGroup = g
        lastAt = i
      }
    }
    // পূর্বের বার্তা থেকে বহন করা স্থান (“এখানে কী কী প্রাণী আছে?”)
    for (const e of plan.places) {
      if (e.start >= 0) continue
      const nm = e.doc.species ? norm(e.doc.species.nameBn) : ''
      const first = nm.split(WORD_SPLIT).find((x) => x.length >= 2)
      if (!first) continue
      group(true)
      placeKey(first)
    }
    // নির্দিষ্ট স্থান-রেকর্ডের শব্দের সাথে মিলে যাওয়া সাধারণ স্থান-ধারণা আগেই বাদ পড়ে (ধারণা-শব্দ ও নাম একই শব্দে নয়)
    let priorConcept: { end: number; keys: string[] } | undefined
    for (const sp of conceptSpans) {
      const conceptGroup = () => {
        const between = priorConcept && sp.start >= priorConcept.end ? seq.slice(priorConcept.end, sp.start) : []
        const into = between.length > 0 && between.every((w) => JOIN_TERMS.has(w)) ? priorConcept?.keys : undefined
        const keys = group(false, into)
        priorConcept = { end: sp.end, keys }
      }
      const c = sp.value
      const hitKeys = (keys: string[]): string[] => keys.filter((k) => k === sp.raw || ((cands[sp.start] || stemCandidates(sp.raw)).some((x) => x.s === k)))
      if (c.kind === 'place') {
        group(false)
        for (const k of c.keys || [sp.raw]) putWord(k, 1, false)
        plan.hardConcepts.push(sp.raw)
      } else if (c.kind === 'form') {
        // বৃদ্ধির রূপ আলাদা ছাঁকনি; শব্দের উল্লেখ একা যথেষ্ট নয়।
        buf = []
        for (const k of c.keys) putWord(k, 0.7, true)
        plan.hardConcepts.push(sp.raw)
      } else if (c.kind === 'group' || c.kind === 'category') {
        if (c.place && (organism || c.narrow)) {
          // প্রাণী/উদ্ভিদের প্রশ্নে “নদী”, “পাহাড়”, “বন” ছাঁকনি নয় — পাঠ্য-শব্দ
          const keys = c.keys || sp.raw.split(' ').filter((x) => x.length >= 2 && !JOIN_TERMS.has(x))
          let hit = keys
          if (c.narrow) {
            // “হাওরে পাখি” → কেবল “হাওর”; “জলাভূমির পাখি” → সব কটি
            const label = !sp.raw.includes(' ') && resolveStem(sp.raw, this.nameVocab, cands[sp.start]) === norm(c.label)
            const own = label ? keys : hitKeys(keys)
            hit = own.length ? own : keys
          }
          if (hit.length) conceptGroup()
          else buf = []
          for (const k of keys) putWord(k, hit.includes(k) ? 1 : 0.7, !hit.includes(k))
          if (hit.length) plan.hardConcepts.push(sp.raw)
        } else if (c.kind === 'group') {
          // দলের ভেতরে সূক্ষ্ম শব্দ (“সাপ”, “প্রজাপতি”) — প্রশ্নে যে শব্দটি আছে কেবল সেটিই ছাঁকনির শর্ত;
          // বাকি শব্দগুলো কেবল র‍্যাঙ্কিংয়ে সাহায্য করে (“সাপ” প্রশ্নে কুমির বা কচ্ছপ আসে না)
          const hit = hitKeys(c.keys || [])
          if (hit.length) conceptGroup()
          else buf = []
          for (const k of c.keys || []) putWord(k, hit.includes(k) ? 1 : 0.7, !hit.includes(k))
          if (hit.length) plan.hardConcepts.push(sp.raw)
        } else {
          // বিভাগের নিজস্ব ছাঁকনি আছে; `keys` কেবল র‍্যাঙ্কিংয়ের জন্য
          buf = []
          for (const k of c.keys || []) putWord(k, 0.7, true)
        }
      }
    }
    // আগের তালিকার রঙ/অঞ্চল/অন্য পাঠ্য-শর্তও থাকে; কেবল দল বহন করলে “লাল পাখি” থেকে লাল হারিয়ে যায়।
    if (listContext) {
      for (const k of listContext.keys) if (!keyMap.has(k.k)) keyMap.set(k.k, { ...k })
      for (const g of listContext.keyGroups) groups.push({ place: g.place, keys: [...g.keys] })
      for (const k of listContext.placeKeys) if (!plan.placeKeys.includes(k)) plan.placeKeys.push(k)
      for (const t of listContext.terms) if (!plan.terms.includes(t)) plan.terms.push(t)
    }
    plan.keys = [...keyMap.values()]
    plan.keyGroups = groups

    // ---- উদ্দেশ্য ----
    const smallTalk = (flag: boolean, list: Term[]): boolean => {
      if (!flag || subjects.length || conceptSpans.length) return false
      const covered = new Array<boolean>(seq.length).fill(false)
      for (const t of list) {
        for (let i = 0; i + t.tokens.length <= seq.length; i++) {
          if (t.tokens.every((tok, j) => seq[i + j] === tok)) for (let j = i; j < i + t.tokens.length; j++) covered[j] = true
        }
      }
      // “ধন্যবাদ ভাই” — অচেনা শব্দ থাকলেও ছোট কথা; কিন্তু “হ্যালো বাঘ” নয়
      return seq.every((w, i) => covered[i] || STOP.has(w) || w.length < 2 || !this.vocab.has(w))
    }
    const joined =
      subjects.length >= 2 && seq.some((w, i) => JOIN_TERMS.has(w) && i >= subjects[0].end && i <= subjects[1].start)
    const similar = conceptSpans.some((sp) => sp.value.kind === 'similar')
    const specificFields = plan.fields.filter((f) => f !== 'about')
    const placeScoped =
      plan.places.length > 0 && (organism || conceptSpans.length > 0 || plan.keys.some((k) => !k.soft) || plan.placeKeys.length > 0)
    if (flags.identity && !subjects.length) plan.intent = 'identity'
    else if (smallTalk(flags.thanks, THANKS_TERMS)) plan.intent = 'thanks'
    else if (smallTalk(flags.bye, BYE_TERMS)) plan.intent = 'bye'
    else if (smallTalk(flags.greeting, GREETING_TERMS)) plan.intent = 'greeting'
    // “এর খাদ্য কী?” — আগের প্রশ্নেও কোনো প্রজাতি/স্থান নেই
    else if (!subjects.length && (anaphora || flags.more || plan.rank) && !contextFound && !conceptSpans.length && !headGroups.length) plan.intent = 'clarify'
    else if (subjects.length >= 2 && (flags.compare || joined)) plan.intent = 'compare'
    else if (flags.literature) plan.intent = 'literature'
    else if (similar && subjects.length) plan.intent = 'list'
    else if (flags.help && !conceptSpans.length && !plan.headGroups.length && subjects.every((e) => this.weakSubject(e, seq))) plan.intent = 'help'
    else if (!subjects.length && flags.meaning) plan.intent = 'meaning'
    else if (!subjects.length && flags.count && (conceptSpans.length || plan.places.length || plan.headGroups.length)) plan.intent = 'count'
    else if (!subjects.length && (flags.list || placeScoped || (flags.more && plan.places.length > 0) || plan.rank)) plan.intent = 'list'
    else if (subjects.length && flags.why) plan.intent = 'why'
    else if (subjects.length && (flags.news || flags.post)) plan.intent = 'news'
    else if (subjects.length) plan.intent = specificFields.length ? 'field' : 'about'
    else if (conceptSpans.length || plan.headGroups.length) plan.intent = conceptSpans.every((sp) => sp.value.kind === 'place') && !plan.headGroups.length ? 'list' : 'overview'
    else if (flags.news || flags.post) plan.intent = 'news'
    else if (plan.keys.length) plan.intent = 'search'
    else plan.intent = 'unknown'

    // ---- প্রশ্নের বাকি অংশ (শিরোনামে দেখানোর জন্য) ----
    plan.echo = this.echoOf(plan.norm, subjects.filter((e) => e.start >= 0))
    return plan
  }

  /**
   * প্রশ্নের বিষয়টি সত্যিই কোনো রেকর্ড কি না — “ছবি শেয়ার করব কীভাবে?” প্রশ্নে “ছবি” নামের
   * প্রজাপতি যেন সহায়িকার উত্তর আটকে না দেয়।
   */
  private weakSubject(e: Entity, seq: string[]): boolean {
    if (e.start < 0) return false
    for (let j = e.start; j < e.end; j++) {
      const w = seq[j]
      if (STOP.has(w) || FIELD_TOKENS.has(w) || HELP_TOKENS.has(w) || this.isCommonWord(w)) continue
      return false
    }
    return true
  }

  /** নাম বাদ দিয়ে প্রশ্নের বাকি অংশ */
  private echoOf(normRaw: string, subjects: Entity[]): string {
    if (!subjects.length) return normRaw
    const re = /[^\s\u0964,.;:!?()[\]"'`~*|\\<>{}।\-–—/]+/g
    const offs: { start: number; end: number }[] = []
    let m: RegExpExecArray | null
    while ((m = re.exec(normRaw))) offs.push({ start: m.index, end: m.index + m[0].length })
    const drop = new Array<boolean>(offs.length).fill(false)
    for (const e of subjects) for (let j = e.start; j < e.end; j++) if (j >= 0 && j < drop.length) drop[j] = true
    let out = ''
    let pos = 0
    offs.forEach((o, j) => {
      if (drop[j]) {
        out += normRaw.slice(pos, o.start)
        pos = o.end
      }
    })
    out += normRaw.slice(pos)
    return out.replace(/\s+/g, ' ').replace(/^[\s,;:.!?।\-–—]+/, '').trim()
  }

  // ------------------------------------------------------------------
  // অনুসন্ধান
  // ------------------------------------------------------------------

  private filtersOf(plan: Plan): Filters {
    const F: Filters = { types: [], groups: [], categories: [], conservation: [], origins: [], statuses: [], flags: [], organismsOnly: false, placesOnly: false, taxa: [], forms: [] }
    // প্রাণী/উদ্ভিদের প্রশ্নে “নদী”, “পাহাড়”, “বন” ছাঁকনি নয় — পাঠ্য-শব্দ (নদীর মাছ, বনের পাখি)
    const organism =
      plan.entities.some((e) => e.doc.species && e.doc.species.type !== 'sthan') ||
      plan.concepts.some((sp) => isOrganism(sp.value)) ||
      plan.headGroups.some((g) => g.docs.some((d) => d.species && d.species.type !== 'sthan'))
    for (const sp of plan.concepts) {
      const c = sp.value
      if (c.kind === 'type' || c.kind === 'form') {
        F.types.push(c.type)
        if (c.kind === 'form') F.forms.push(c.keys.includes(norm('লতা')) ? 'vine' : 'shrub')
      }
      else if (c.kind === 'group') {
        if (!(c.place && organism)) F.groups.push(c.group)
      } else if (c.kind === 'category') {
        if (!(c.place && organism)) F.categories.push(norm(c.category))
      } else if (c.kind === 'conservation') F.conservation.push(...plan.codes)
      else if (c.kind === 'origin') F.origins.push(c.origin)
      else if (c.kind === 'status') F.statuses.push(c.status)
      else if (c.kind === 'flag') F.flags.push(c.flag)
      else if (c.kind === 'similar' && plan.entities[0]?.doc.species) F.similar = plan.entities[0].doc.species
    }
    // দলের সূক্ষ্ম শব্দের শ্রেণিবিন্যাসগত শর্ত — “সাপ” প্রশ্নে টিকটিকি বা গিরগিটি আসে না
    for (const sp of plan.concepts) {
      const c = sp.value
      if (c.kind !== 'group' || c.place || !c.keys) continue
      const hit = c.keys.filter((k) => k === sp.raw || ((plan.cands[sp.start] || stemCandidates(sp.raw)).some((x) => x.s === k)))
      for (const k of hit) {
        const t = this.keyTaxa.get(k)
        if (t) F.taxa.push(t)
      }
    }
    if (plan.headGroups.length) F.headIds = new Set(plan.headGroups.flatMap((g) => g.docs.map((d) => d.id)))
    if (F.types.length) return F
    const placeConcepts = plan.concepts.some((sp) => {
      const c = sp.value
      return c.kind === 'place' || ((c.kind === 'group' || c.kind === 'category') && c.place)
    })
    // স্থান-নির্দিষ্ট প্রশ্নে ধরন বা দল না বললে প্রাণী ও উদ্ভিদই ধরা হয় — স্থান বা সাহিত্য-রেকর্ড নিজেরাই তালিকায় আসে না
    if (plan.placeKeys.length > 0) F.organismsOnly = true
    // কেবল স্থান-ধারণা (“নদী”, “দ্বীপ”, “সবচেয়ে বড় নদী”) — স্থান-রেকর্ডগুলোই তালিকা
    else if (placeConcepts && !organism) F.placesOnly = true
    // “সবচেয়ে বড় কোনটি” — দল না বললে সব প্রাণী ও উদ্ভিদের মধ্যে ক্রম
    else if (plan.rank && !F.groups.length && !F.categories.length && !F.headIds) F.organismsOnly = true
    return F
  }

  /**
   * দলের সূক্ষ্ম শব্দের (“সাপ”, “প্রজাপতি”, “হরিণ”) শ্রেণিবিন্যাসগত শর্ত বানায়।
   * নামে ওই শব্দ থাকা প্রজাতিগুলো যে বর্গে (order) বা শ্রেণিতে (class) আছে, পাঠ্যে শব্দটি থাকা
   * অন্য রেকর্ডকেও সেই বর্গের মধ্যে থাকতে হয় — “প্রজাপতি” প্রশ্নে ফড়িং বা ম্যান্টিস আসে না।
   */
  private buildKeyTaxa(): void {
    const wordRe = (v: string): RegExp => new RegExp(`(^|[^A-Za-z])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`)
    const seen = new Map<string, GroupId>()
    for (const { v: c } of CONCEPTS) if (c.kind === 'group' && !c.place) for (const k of c.keys || []) if (!seen.has(k)) seen.set(k, c.group)
    for (const [k, group] of seen) {
      const fixed = KEY_TAXON[k]
      if (fixed) {
        this.keyTaxa.set(k, { rank: fixed.rank, re: fixed.re, key: k, strict: !!fixed.strict })
        continue
      }
      const members = this.speciesEntries.filter((e) => e.group === group && e.nameWords.includes(k))
      if (!members.length) continue
      for (const rank of ['order', 'class'] as const) {
        const vals = [...new Set(members.map((e) => e.species?.taxonomy?.[rank]).filter((v): v is string => !!v))]
        let best = ''
        let bestN = 0
        for (const v of vals) {
          const re = wordRe(v)
          const n = members.filter((e) => re.test(e.species?.taxonomy?.[rank] || '')).length
          if (n > bestN) {
            best = v
            bestN = n
          }
        }
        if (best && bestN / members.length >= 0.9) {
          this.keyTaxa.set(k, { rank, re: wordRe(best), key: k, strict: false })
          break
        }
      }
    }
  }

  /** স্থান-রেকর্ড বা সাধারণ স্থান-ধারণা (“হাওর”, “সমুদ্র”) দিয়ে প্রশ্ন সীমাবদ্ধ কি না */
  private isPlaceScoped(plan: Plan): boolean {
    return (
      plan.placeKeys.length > 0 ||
      plan.concepts.some((sp) => {
        const c = sp.value
        return c.kind === 'place' || ((c.kind === 'group' || c.kind === 'category') && !!c.place)
      })
    )
  }

  private passes(e: Entry, F: Filters): boolean {
    if (F.headIds && !F.headIds.has(e.doc.id)) return false
    if (F.placesOnly && e.type !== 'sthan') return false
    // ধরন / দল / বিভাগ — একই ধরনের একাধিক শর্ত থাকলে যেকোনো একটিতে মিললেই হয়
    // (“পাখি ও মাছ”, “ফুল ও ফল গাছ”); আলাদা ধরনের শর্ত একসাথে লাগে (“তাল-জাতীয় গাছ”)
    if (F.types.length && !F.types.includes(e.type!)) return false
    if (F.groups.length && !F.groups.includes(e.group!)) return false
    if (F.categories.length && !F.categories.includes(e.category!)) return false
    if (F.organismsOnly && e.type !== 'prani' && e.type !== 'udbhid') return false
    if (F.conservation.length && !F.conservation.includes(e.conservation!)) return false
    if (F.origins.length && (!e.origin || !F.origins.includes(e.origin))) return false
    if (F.statuses.length && (e.status || 'partial') !== F.statuses[0]) return false
    for (const f of F.flags) {
      if (f === 'hasImage' && !e.hasImage) return false
      if (f === 'noImage' && e.hasImage) return false
      if (f === 'hasVideo' && !e.hasVideo) return false
      if (f === 'hasPoet' && !e.hasPoet) return false
    }
    if (F.forms.length && (!e.species || !F.forms.includes(plantFormOf(e.species)!))) return false
    if (F.similar) {
      const a = F.similar
      if (a.slug === e.species!.slug) return false
      if (!this.relatedness(a, e.species!) && e.category !== categoryOf(a)) return false
    }
    return true
  }

  /** শ্রেণিবিন্যাসগত নৈকট্য — ০ হলে সম্পর্ক নেই */
  private relatedness(a: Species, b: Species): number {
    const ta = a.taxonomy || {}
    const tb = b.taxonomy || {}
    if (ta.genus && ta.genus === tb.genus) return 4
    if (ta.family && ta.family === tb.family) return 3
    if (ta.order && ta.order === tb.order) return 2
    if (ta.class && ta.class === tb.class) return 1
    return 0
  }

  /** স্কোরে ধরন, নাম ও বাক্যাংশের বোনাস যোগ */
  private boost(plan: Plan, base: Float64Array): Float64Array {
    const n = this.entries.length
    const scores = new Float64Array(n)
    const qWords = new Set<string>()
    plan.seq.forEach((w, i) => {
      qWords.add(w)
      for (const c of plan.cands[i]) qWords.add(c.s)
    })
    for (let i = 0; i < n; i++) {
      const e = this.entries[i]
      let s = base[i] * TYPE_PRIOR[e.doc.type]
      if (plan.intent === 'news') {
        if (e.doc.type === 'news') s *= 2.5
        else if (e.doc.type === 'post') s *= 1.2
      } else if (plan.intent === 'literature' && e.doc.type === 'poet') s *= 3
      if (e.isSpecies && s > 0 && e.nameWords.length >= 2) {
        const head = e.nameWords[e.nameWords.length - 1]
        if (qWords.has(head)) s += 8
        if (qWords.has(e.nameWords[0])) s += 3
        if (e.nameWords.every((w) => qWords.has(w))) s += 12
      }
      scores[i] = s
    }
    for (const e of [...plan.entities, ...plan.places]) {
      const entry = this.byId.get(e.doc.id)
      if (entry) scores[entry.idx] += ENTITY_BONUS[e.kind] * (e.isPlace ? 0.5 : 1)
    }
    // বাক্যাংশ বোনাস: “লাল পাখি” যেন “লাল পাখি” লেখাই এগিয়ে থাকে
    const hard = plan.keys.filter((k) => !k.soft).map((k) => k.k)
    if (hard.length >= 2) {
      const bigrams: string[] = []
      for (let i = 0; i + 1 < plan.seq.length; i++) {
        const a = plan.seq[i]
        const b = plan.seq[i + 1]
        if (hard.includes(a) && hard.includes(b)) bigrams.push(` ${a} ${b} `)
      }
      if (bigrams.length) {
        const order = [...scores.keys()].filter((i) => scores[i] > 0).sort((a, b) => scores[b] - scores[a]).slice(0, 60)
        for (const i of order) {
          const text = ` ${norm(this.plainOf(this.entries[i].doc))} `
          let bonus = 0
          for (const bg of bigrams) if (text.includes(bg)) bonus += 3
          scores[i] += Math.min(bonus, 6)
        }
      }
    }
    return scores
  }

  /**
   * ছাঁকনি পাস করা রেকর্ডগুলো — `must` দিলে প্রতিটি গোষ্ঠীর অন্তত একটি শব্দ রেকর্ডে থাকতে হয়
   * (“মিঠা পানির মাছ” → “মিঠা” এবং “পানি” দুটোই); `null` হলে কোনো পাঠ্য-শর্ত নেই।
   */
  private rowsOf(F: Filters, scores: Float64Array, must: KeyGroup[] | null): SpeciesRow[] {
    const rows: SpeciesRow[] = []
    for (const e of this.speciesEntries) {
      if (!this.passes(e, F)) continue
      if (must && !must.every((g) => {
        // কোনো উদ্ভিদের নামই যদি স্থানের নাম হয় (“সিংড়া”), শুধু নামের মিল উপস্থিতির প্রমাণ নয়।
        const collision = g.place && g.keys.some((k) => e.nameWords.includes(k))
        const geo = collision && e.species ? new Set(words([e.species.habitat, e.species.distribution, e.species.sensitive ? '' : e.species.whereToSee].join(' '))) : undefined
        return g.keys.some((k) => {
          const taxon = F.taxa.find((t) => t.key === k)
          if (taxon) {
            const v = e.species?.taxonomy?.[taxon.rank]
            const fits = v ? taxon.re.test(v) : !taxon.strict && e.nameWords.includes(k)
            // Derived taxa are a guard, not evidence that every member has the requested common name.
            // Decapoda alone does not make a shrimp a crab. Explicit mappings may expand the set.
            return fits && (!!KEY_TAXON[k] || this.hasKey(e.idx, k))
          }
          return geo ? geo.has(k) : this.hasKey(e.idx, k)
        })
      })) continue
      const s = scores[e.idx] + (F.similar ? this.relatedness(F.similar, e.species!) : 0)
      rows.push({ doc: e.doc, species: e.species!, score: s, idx: e.idx })
    }
    const bySeverity = F.conservation.length > 0
    const danger = (c: string): boolean => (SEVERITY[c] ?? 9) < 3
    rows.sort((a, b) => {
      if (Math.abs(b.score - a.score) > 1e-9) return b.score - a.score
      // “সবচেয়ে বিপন্ন” — একই স্কোরে সংকটাপন্ন (CR/EN/VU) রেকর্ড আগে
      if (bySeverity && danger(a.species.conservation) !== danger(b.species.conservation)) return danger(a.species.conservation) ? -1 : 1
      if (bySeverity && a.species.conservation !== b.species.conservation) {
        return (SEVERITY[a.species.conservation] ?? 9) - (SEVERITY[b.species.conservation] ?? 9)
      }
      const pa = this.entries[a.idx].priority
      const pb = this.entries[b.idx].priority
      if (pa !== pb) return pb - pa
      return a.species.nameBn.localeCompare(b.species.nameBn, 'bn') || a.species.slug.localeCompare(b.species.slug)
    })
    return rows
  }

  /**
   * স্থান-নামের শুরুতে থাকা যৌগিক শব্দ — পরের অংশটি নিজে একটি পরিচিত শব্দ হলে
   * (“সুন্দরবনসংলগ্ন”, “সুন্দরবনসহ”, “পদ্মাপাড়”); “বিলুপ্ত” বা “বিলি” রকম শব্দ এভাবে ধরা পড়ে না।
   */
  private placeCompounds(bases: string[]): string[] {
    const out = new Set<string>()
    for (const p of bases) {
      if (p.length < 3) continue
      for (const t of this.vocab) {
        if (t.length <= p.length || t.length > p.length + 14 || !t.startsWith(p)) continue
        const rest = t.slice(p.length)
        if (/^(ে|ের|র|তে|\u09DF|\u09DFে|\u09DFের|কে|সহ|সংলগ্ন|সংলগ্নে|পাড়|পাড়ে|তীর|তীরে|অঞ্চল|অঞ্চলে)$/.test(rest)) out.add(t)
      }
    }
    return [...out]
  }

  /** ছাঁকনি-ভিত্তিক তালিকা (list / count / overview) — প্রয়োজনে ধাপে ধাপে শিথিল করে */
  private searchSet(plan: Plan, limit: number): { rows: SpeciesRow[]; total: number; relaxed: string[]; measured?: number; filtered?: number } {
    const F = this.filtersOf(plan)
    const relaxed: string[] = []
    const keys = [...plan.keys]
    const hard = new Set(keys.filter((k) => !k.soft).map((k) => k.k))
    const all = plan.keyGroups.map((g) => ({ place: g.place, keys: g.keys.filter((k) => hard.has(k)) })).filter((g) => g.keys.length)
    const dfOf = (g: { keys: string[] }): number => Math.min(...g.keys.map((k) => this.df.get(k) ?? 0))
    let must: KeyGroup[] | null = all.length ? all : null
    const run = () => this.rowsOf(F, this.boost(plan, this.scoreKeys(keys)), must)
    let rows = run()
    if (!rows.length && all.length > 1) {
      // সব শব্দ একসাথে মেলেনি — স্থান বাদে সবচেয়ে নির্দিষ্ট শব্দটি ধরে রাখা হয়
      const places = all.filter((g) => g.place)
      const terms = all.filter((g) => !g.place)
      if (terms.length) {
        const rarest = terms.reduce((a, b) => (dfOf(b) < dfOf(a) ? b : a))
        must = [...places, rarest]
        relaxed.push('সব শব্দের মিল')
        rows = run()
      } else if (places.length > 1) {
        must = [{ place: true, keys: places.flatMap((g) => g.keys) }]
        relaxed.push('সব স্থানের মিল')
        rows = run()
      }
    }
    // ছাঁকনি শিথিল করলে সেই শব্দটি কেবল র‍্যাঙ্কিংয়ে থাকে, নতুন শর্ত হয় না।
    // নির্দিষ্ট স্থানের প্রশ্নে (“সিংড়ায় পাখি”) দল বা বিভাগ শিথিল হয় না — অন্য দলের প্রজাতি দেখানো বিভ্রান্তিকর
    const named = plan.placeKeys.length > 0
    if (!rows.length && F.categories.length && !named) {
      keys.push(...F.categories.map((c) => ({ k: c, w: 0.7, soft: true })))
      F.categories = []
      relaxed.push('বিভাগ')
      rows = run()
    }
    if (!rows.length && F.groups.length && !named) {
      const labels = F.groups.map((g) => {
        const sp = plan.concepts.find((x) => x.value.kind === 'group' && x.value.group === g)
        return sp && sp.value.kind === 'group' ? norm(sp.value.label) : g
      })
      keys.push(...labels.map((k) => ({ k, w: 0.7, soft: true })))
      F.groups = []
      F.taxa = []
      relaxed.push('দল')
      rows = run()
    }
    // স্থান-নির্দিষ্ট প্রশ্নে প্রাণী/উদ্ভিদের বদলে স্থান-রেকর্ড দেখানো হয় না
    if (!rows.length && (F.types.length || F.organismsOnly) && !this.isPlaceScoped(plan)) {
      F.types = []
      F.organismsOnly = false
      relaxed.push('ধরন')
      rows = run()
    }
    if (!rows.length && (F.conservation.length || F.origins.length || F.statuses.length || F.flags.length)) {
      F.conservation = []
      F.origins = []
      F.statuses = []
      F.flags = []
      relaxed.push('সংরক্ষণ/উৎপত্তি')
      rows = run()
    }
    if (!plan.rank) return { rows: rows.slice(0, limit), total: rows.length, relaxed }
    // “সবচেয়ে বড়” — মাপ পাওয়া রেকর্ডগুলো মাপ অনুযায়ী সাজানো
    const { metric, dir } = plan.rank
    const measured = rows
      .map((r) => ({ r, m: sizeOf(r.species, metric) }))
      .filter((x) => x.m)
      .sort((a, b) => (b.m!.value - a.m!.value) * dir || a.r.species.nameBn.localeCompare(b.r.species.nameBn, 'bn') || a.r.species.slug.localeCompare(b.r.species.slug))
    // কোনো রেকর্ডে মাপ নেই — ক্রম দেওয়া যায় না, সাধারণ তালিকাই থাকে
    if (measured.length < 2) return { rows: rows.slice(0, limit), total: rows.length, relaxed, measured: measured.length, filtered: rows.length }
    return { rows: measured.slice(0, limit).map((x) => x.r), total: measured.length, relaxed, measured: measured.length, filtered: rows.length }
  }

  private othersFrom(scores: Float64Array, limit: number, filter?: (d: Doc) => boolean): Hit[] {
    const hits: Hit[] = []
    for (const e of this.entries) {
      if (e.isSpecies || scores[e.idx] <= 0) continue
      if (filter && !filter(e.doc)) continue
      hits.push({ doc: e.doc, score: scores[e.idx] })
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit)
  }

  /** কোনো ডকে প্রশ্নের মূল শব্দগুলোর কতটা আছে (০–১) */
  coverageOf(doc: Doc, keys: Key[]): number {
    const e = this.byId.get(doc.id)
    return e ? this.coverage(e.idx, keys) : 0
  }

  private coverage(idx: number, keys: Key[]): number {
    const hard = keys.filter((k) => !k.soft)
    if (!hard.length) return 1
    let hit = 0
    for (const k of hard) if (this.hasKey(idx, k.k)) hit++
    return hit / hard.length
  }

  search(plan: Plan, limit = 12): SearchResult {
    const keyCount = plan.keys.length
    const empty: SearchResult = { species: [], total: 0, others: [], hits: [], relaxed: [], matched: 0, keyCount }
    if (['empty', 'clarify', 'greeting', 'thanks', 'bye', 'identity'].includes(plan.intent)) return empty
    const scores = this.boost(plan, this.scoreKeys(plan.keys))
    const asHit = (r: SpeciesRow): Hit => ({ doc: r.doc, score: r.score })

    if (plan.intent === 'list' || plan.intent === 'count' || plan.intent === 'overview') {
      const { rows, total, relaxed, measured, filtered } = this.searchSet(plan, this.speciesCount)
      const others = this.othersFrom(scores, 4)
      return {
        species: rows,
        total,
        others,
        hits: [...rows.slice(0, limit).map(asHit), ...others],
        relaxed,
        measured,
        filtered,
        matched: 1,
        keyCount,
      }
    }

    if (plan.intent === 'help') {
      const others = this.othersFrom(scores, 3, (d) => d.topic === 'help')
      return { ...empty, others, hits: others, matched: others.length ? this.coverage(this.entryOf(others[0].doc)!.idx, plan.keys) : 0 }
    }

    if (plan.intent === 'about' || plan.intent === 'field' || plan.intent === 'why' || plan.intent === 'compare' || plan.intent === 'literature') {
      const seen = new Set<number>()
      const species: SpeciesRow[] = []
      for (const e of plan.entities) {
        const entry = this.byId.get(e.doc.id)
        if (!entry || seen.has(entry.idx)) continue
        seen.add(entry.idx)
        species.push({ doc: e.doc, species: entry.species!, score: scores[entry.idx], idx: entry.idx })
      }
      const related = this.speciesEntries
        .filter((e) => !seen.has(e.idx) && scores[e.idx] > 0)
        .sort((a, b) => scores[b.idx] - scores[a.idx])
        .slice(0, Math.max(0, limit - species.length))
      for (const e of related) species.push({ doc: e.doc, species: e.species!, score: scores[e.idx], idx: e.idx })
      const others = this.othersFrom(scores, 6)
      const matched = species.length ? this.coverage(species[0].idx, plan.keys) : 0
      return { species, total: species.length, others, hits: [...species.map(asHit), ...others], relaxed: [], matched, keyCount }
    }

    // “সাম্প্রতিক খবর কী?” — কোনো নির্দিষ্ট শব্দ নেই: সব খবর ও পোস্ট দেখানো
    if (plan.intent === 'news' && !keyCount) {
      const others: Hit[] = this.entries
        .filter((e) => e.doc.type === 'news' || e.doc.type === 'post')
        .slice(0, limit)
        .map((e) => ({ doc: e.doc, score: 1 }))
      return { ...empty, others, hits: others, matched: 1 }
    }

    // search / news — সব ধরনের ডক একসাথে
    const all: Hit[] = []
    for (const e of this.entries) {
      if (scores[e.idx] <= 0) continue
      all.push({ doc: e.doc, score: scores[e.idx] })
    }
    all.sort((a, b) => b.score - a.score)
    const top = all.slice(0, limit)
    const species: SpeciesRow[] = []
    const others: Hit[] = []
    for (const h of top) {
      const e = this.byId.get(h.doc.id)!
      if (e.isSpecies) species.push({ doc: h.doc, species: e.species!, score: h.score, idx: e.idx })
      else others.push(h)
    }
    const matched = top.length ? this.coverage(this.byId.get(top[0].doc.id)!.idx, plan.keys) : 0
    if (plan.intent === 'news') {
      const news = others.filter((h) => h.doc.type === 'news' || h.doc.type === 'post')
      const picked = news.length ? news : others
      return { species, total: species.length, others: picked, hits: [...species.map(asHit), ...picked], relaxed: [], matched, keyCount }
    }
    return { species, total: species.length, others, hits: top, relaxed: [], matched, keyCount }
  }
}
