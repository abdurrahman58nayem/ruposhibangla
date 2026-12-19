/**
 * বাংলা লেখার স্বাভাবিকীকরণ, শব্দ বিভাজন, বিভক্তি-ছাঁটাই (স্টেমিং) ও টাইপো-সহনশীল মেলানো।
 *
 * এআই সহচরের “ভাষা বোঝা” অংশ এখানে। কোনো ভাষা-মডেল নেই — তাই প্রশ্ন আর তথ্যভাণ্ডারের
 * লেখাকে একই রূপে আনতে এই নিয়মগুলোই ভরসা।
 *
 *  - `norm`            : ইউনিকোড রূপভেদ (য়/ড়/ঢ়), জিরো-ওয়াইড অক্ষর ও বড়-হাতের অক্ষর এক করে
 *  - `loose`           : বানানভেদ (ি/ী, ু/ূ, শ/ষ/স, ণ/ন …) এক করে — টাইপো ধরতে
 *  - `stemCandidates`  : বাংলা বিভক্তি/উপসর্গ (ের, কে, তে, গুলো, টি …) ছাঁটাই
 *  - `FuzzyIndex`      : এক অক্ষরের ভুল (অদলবদলসহ) ধরার SymSpell-ধাঁচের ইনডেক্স
 *  - `bnLocative/bnGenitive` : “পদ্মায়”, “পাখির” — বাংলা বিভক্তি জুড়ে বাক্য তৈরি
 */

/** জিরো-ওয়াইড স্পেস/জয়েনার/নন-জয়েনার — মোবাইল কীবোর্ডে প্রায়ই ঢুকে পড়ে */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g

/** শব্দের সীমানা — স্পেস, যতিচিহ্ন, হাইফেন, স্ল্যাশ, দাঁড়ি */
export const WORD_SPLIT = /[\s\u0964,.;:!?()[\]"'`~*|\\<>{}।\-–—/]+/

/**
 * যুক্তাক্ষরের রূপভেদ এক করা (য়/য়, ড়/ড়, ঢ়/ঢ়)।
 * মোবাইল কীবোর্ডে দুটি রকম কোডপয়েন্টই আসে; আগে এখানে মেলানো হতো না — “স্তন্যপায়ী”
 * লিখলে “স্তন্যপায়ী” পাওয়া যেত না।
 */
export function norm(s: string): string {
  return (s || '')
    .replace(ZERO_WIDTH, '')
    .normalize('NFC')
    .replace(/\u09AF\u09BC/g, '\u09DF')
    .replace(/\u09A1\u09BC/g, '\u09DC')
    .replace(/\u09A2\u09BC/g, '\u09DD')
    .toLowerCase()
    .trim()
}

/** বানানভেদ এক করার মানচিত্র — শুধু টাইপো/বানান মেলাতে, অর্থ বোঝার জন্য নয় */
const LOOSE_MAP: [RegExp, string][] = [
  [/[\u09BC\u09CD\u0981]/g, ''], // ় (নুক্তা), ্ (হসন্ত), ঁ (চন্দ্রবিন্দু)
  [/\u09BF/g, '\u09C0'], // ি → ী
  [/\u09C1/g, '\u09C2'], // ু → ূ
  [/\u09C7/g, '\u09C8'], // ে → ৈ
  [/\u09CB/g, '\u09CC'], // ো → ৌ
  [/\u0987/g, '\u0988'], // ই → ঈ
  [/\u0989/g, '\u098A'], // উ → ঊ
  [/[\u09B6\u09B7]/g, '\u09B8'], // শ, ষ → স
  [/\u09A3/g, '\u09A8'], // ণ → ন
  [/\u09CE/g, '\u09A4'], // ৎ → ত
  [/\u0998/g, '\u0997'], // ঘ → গ
  [/\u09DC/g, '\u09A1'], // ড় → ড
  [/\u09DD/g, '\u09A2'], // ঢ় → ঢ
]

/** বানানভেদ-সহনশীল রূপ (শিরীষ/শিরিষ, দূর্বা/দুর্বা, বাঘ/বাগ … এক হয়ে যায়) */
export function loose(s: string): string {
  let t = norm(s)
  for (const [re, to] of LOOSE_MAP) t = t.replace(re, to)
  return t
}

/** স্বাভাবিকীকৃত শব্দগুলো (স্টপ-ওয়ার্ড বাদ দেওয়া হয় না) */
export function words(s: string): string[] {
  const out: string[] = []
  for (const w of norm(s).split(WORD_SPLIT)) if (w) out.push(w)
  return out
}

export function isLatin(w: string): boolean {
  return /^[a-z][a-z0-9.]*$/.test(w)
}

/** বাংলা স্বরচিহ্ন (কার) — এর পরে ‘র’ যুক্ত হলে সেটি বিভক্তি (পাখির, নদীর, পদ্মার) */
const VOWEL_SIGN = /[\u09BE-\u09C4\u09C7-\u09CC\u09D7]/
const NOT_VOWEL_SIGN = /[^\u09BE-\u09C4\u09C7-\u09CC\u09D7]/

type SuffixRule = {
  s: string
  /** ছাঁটাইয়ের পর ন্যূনতম অক্ষর */
  min: number
  /** শব্দভাণ্ডারে না থাকলেও নিরাপদ কি না (না হলে কেবল শব্দভাণ্ডারে থাকা রূপই গ্রহণযোগ্য) */
  safe: boolean
  /** উপসর্গের ঠিক আগের অক্ষর কেমন হতে হবে */
  after?: RegExp
}

/**
 * বাংলা বিভক্তি ও উপসর্গ। লম্বা উপসর্গ আগে, যাতে “গুলোতে” পুরোটাই ছাঁটে।
 *
 * কারক-চিহ্নের আগের অক্ষরের শর্ত বাংলা ব্যাকরণ অনুযায়ী:
 *  - ব্যঞ্জনান্ত শব্দে ষষ্ঠী ‘ের’ (বাঘের), সপ্তমী ‘ে’ (বনে)
 *  - স্বরান্ত শব্দে ষষ্ঠী ‘র’ (পাখির), সপ্তমী ‘তে’ (পাখিতে)
 * এতে “ঘাটে” → “ঘা” বা “কুমির” → “কুমি” রকম ভুল ছাঁটাই হয় না।
 */
const RULES: SuffixRule[] = [
  // বহুবচন ও সমষ্টিবাচক
  { s: 'গুলোতে', min: 2, safe: true },
  { s: 'গুলোকে', min: 2, safe: true },
  { s: 'গুলোর', min: 2, safe: true },
  { s: 'গুলো', min: 2, safe: true },
  { s: 'গুলিতে', min: 2, safe: true },
  { s: 'গুলির', min: 2, safe: true },
  { s: 'গুলি', min: 2, safe: true },
  { s: 'সমূহকে', min: 3, safe: true },
  { s: 'সমূহের', min: 3, safe: true },
  { s: 'সমূহ', min: 3, safe: true },
  { s: 'বৃন্দের', min: 3, safe: true },
  { s: 'বৃন্দ', min: 3, safe: true },
  { s: 'দেরকে', min: 3, safe: true },
  { s: 'দেরা', min: 3, safe: true },
  { s: 'দের', min: 3, safe: true },
  { s: 'দিগকে', min: 3, safe: true },
  { s: 'এরা', min: 3, safe: true },
  { s: 'রা', min: 3, safe: true },
  // নির্দেশক ও পরিমাপবাচক
  { s: 'খানাকে', min: 3, safe: true },
  { s: 'খানার', min: 3, safe: true },
  { s: 'খানা', min: 3, safe: true },
  { s: 'খানি', min: 3, safe: true },
  { s: 'গাছা', min: 3, safe: true },
  { s: 'পিস', min: 3, safe: true },
  { s: 'টুকরো', min: 3, safe: true },
  { s: 'টুকু', min: 3, safe: true },
  { s: 'টির', min: 3, safe: true },
  { s: 'টিকে', min: 3, safe: true },
  { s: 'টিতে', min: 3, safe: true },
  { s: 'টি', min: 3, safe: true },
  { s: 'টার', min: 3, safe: true },
  { s: 'টাকে', min: 3, safe: true },
  { s: 'টায়', min: 3, safe: true },
  { s: 'টা', min: 3, safe: true },
  { s: 'জনকে', min: 3, safe: true },
  { s: 'জনের', min: 3, safe: true },
  { s: 'জন্য', min: 3, safe: true },
  { s: 'জন', min: 3, safe: true },
  // অনুসর্গ
  { s: 'সহিত', min: 3, safe: true },
  { s: 'সহ', min: 3, safe: true },
  { s: 'ছাড়া', min: 3, safe: true },
  { s: 'বিনা', min: 3, safe: true },
  { s: 'মতো', min: 3, safe: true },
  { s: 'মতন', min: 3, safe: true },
  { s: 'চেয়ে', min: 3, safe: true },
  // কারক
  { s: 'কেই', min: 2, safe: false },
  { s: 'কেও', min: 2, safe: false },
  { s: 'কে', min: 2, safe: false },
  { s: 'ের', min: 2, safe: true, after: NOT_VOWEL_SIGN },
  { s: 'তে', min: 2, safe: true, after: VOWEL_SIGN },
  { s: 'ে', min: 2, safe: true },
  // স্বরান্ত শব্দের সপ্তমী: বাংলায় → বাংলা, পদ্মায় → পদ্মা (য় = U+09DF; য + ় রূপটি norm() এক করে)
  { s: '\u09DF', min: 3, safe: true, after: /\u09BE/ },
  { s: '\u09DF', min: 3, safe: false, after: /[\u0987\u0989]/ }, // চড়ুইয়ের → চড়ুই
  // ব্যঞ্জনান্ত শব্দের ষষ্ঠী/সপ্তমী: ফড়িংয়ের → ফড়িং, ফড়িংয়ে → ফড়িং (শব্দভাণ্ডারে থাকলে তবেই নেওয়া হয়)
  { s: '\u09DF', min: 3, safe: false, after: NOT_VOWEL_SIGN },
  { s: 'র', min: 2, safe: false, after: VOWEL_SIGN }, // পাখির → পাখি
]

export type Stem = { s: string; safe: boolean }

/** স্টেম-প্রার্থীদের ক্যাশ — একই শব্দ বারবার ছাঁটাই না করার জন্য */
const STEM_CACHE = new Map<string, Stem[]>()
const STEM_CACHE_MAX = 400_000
const NO_STEMS: Stem[] = []

function stripOnce(w: string, skip?: string): Stem[] {
  const out: Stem[] = []
  for (const r of RULES) {
    if (r.s === skip) continue
    if (w.length - r.s.length < r.min) continue
    if (!w.endsWith(r.s)) continue
    if (r.after) {
      const before = w[w.length - r.s.length - 1]
      if (!before || !r.after.test(before)) continue
    }
    const s = w.slice(0, -r.s.length)
    if (s !== w && !out.some((o) => o.s === s)) out.push({ s, safe: r.safe })
  }
  return out
}

/** বিভক্তি/উপসর্গগুলোর প্রথম অক্ষর (ইংরেজি বহুবচনের ‘s’ সহ) */
const SUFFIX_START = new Set<string>([...RULES.map((r) => r.s[0]), 's', '\u0993', '\u0987'])

/**
 * সম্ভাব্য মূল শব্দগুলো — লম্বা উপসর্গ আগে; প্রতিটির পরে তার দ্বিতীয় ধাপের রূপও।
 * যেমন: “পাখিরজন্য” → “পাখির” → “পাখি”; “বাঘের” → “বাঘ”; “কুমির” → “কুমি” নয়।
 */
export function stemCandidates(w: string): Stem[] {
  // যুক্তাক্ষরের বিকল্প রূপ (য + ়) এলে আগে এক করে নেওয়া
  if (w.includes('\u09BC')) w = norm(w)
  // শেষ অক্ষর কোনো বিভক্তি/উপসর্গ দিয়ে শুরু না হলে ছাঁটাইয়ের কিছু নেই
  if (!SUFFIX_START.has(w[w.length - 1])) return NO_STEMS
  const hit = STEM_CACHE.get(w)
  if (hit) return hit
  const out = computeStemCandidates(w)
  // সীমা ছাড়ালে পুরোনো ক্যাশ ফেলে দেওয়া হয় — ফলাফল একই থাকে, শুধু সময় বাঁচে
  if (STEM_CACHE.size >= STEM_CACHE_MAX) STEM_CACHE.clear()
  STEM_CACHE.set(w, out)
  return out
}

/** ফলাফলের অ্যারে পরিবর্তন করা যাবে না (ক্যাশ করা থাকে) */
function computeStemCandidates(w: string): Stem[] {
  const out: Stem[] = []
  const push = (s: string, safe: boolean) => {
    if (s && s !== w && !out.some((o) => o.s === s)) out.push({ s, safe })
  }
  if (isLatin(w)) {
    if (w.endsWith('ies') && w.length > 4) push(w.slice(0, -3) + 'y', true)
    if (w.endsWith('es') && w.length > 4) push(w.slice(0, -2), true)
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) push(w.slice(0, -1), true)
    return out
  }
  // জোর দেওয়ার অব্যয়: সুন্দরবনেও → সুন্দরবনে → সুন্দরবন, পদ্মায়ও → পদ্মা, পাখিই → পাখি
  if (w.length >= 4 && (w.endsWith('\u0993') || w.endsWith('\u0987'))) {
    const base = w.slice(0, -1)
    push(base, true)
    const one = stripOnce(base)
    for (const c of one) push(c.s, c.safe)
    for (const c of one) for (const d of stripOnce(c.s, base.slice(-1))) push(d.s, c.safe && d.safe)
  }
  const first = stripOnce(w)
  for (const c of first) push(c.s, c.safe)
  for (const c of first) for (const d of stripOnce(c.s, w.slice(-1))) push(d.s, c.safe && d.safe)
  return out
}

/**
 * মূল শব্দ বেছে নেয়: শব্দভাণ্ডারে থাকা প্রথম প্রার্থী; না থাকলে নিরাপদ প্রথম প্রার্থী;
 * তাও না হলে শব্দটি যেমন আছে তেমনই রাখে।
 */
export function resolveStem(w: string, vocab?: Set<string>, pre?: Stem[]): string {
  const cands = pre || stemCandidates(w)
  if (!cands.length) return w
  if (vocab) for (const c of cands) if (vocab.has(c.s)) return c.s
  for (const c of cands) if (c.safe) return c.s
  return w
}

/** প্রশ্ন/লেখার শব্দের সম্ভাব্য রূপ: [রূপ, ওজন] — নিজস্ব রূপ সবার আগে */
export function expandWord(w: string, vocab?: Set<string>, pre?: Stem[]): [string, number][] {
  const out: [string, number][] = [[w, 1]]
  for (const c of pre || stemCandidates(w)) {
    if (vocab && vocab.has(c.s)) out.push([c.s, 0.8])
    else if (c.safe) out.push([c.s, 0.6])
  }
  return out
}

/**
 * Damerau–Levenshtein দূরত্ব (পাশের দুটি অক্ষর অদলবদলকে ১ ধরে)।
 * `max` এর বেশি হলে আগেই থেমে `max + 1` ফেরত দেয়।
 */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0
  const la = a.length
  const lb = b.length
  if (Math.abs(la - lb) > max) return max + 1
  if (!la) return lb
  if (!lb) return la
  let prev2: number[] = []
  let prev = new Array<number>(lb + 1)
  let cur = new Array<number>(lb + 1)
  for (let j = 0; j <= lb; j++) prev[j] = j
  for (let i = 1; i <= la; i++) {
    cur[0] = i
    let rowMin = cur[0]
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
    cur = new Array<number>(lb + 1)
  }
  return prev[lb]
}

/**
 * এক-অক্ষর-ভুল সহনশীল ইনডেক্স (SymSpell ধাঁচ)।
 * প্রতিটি শব্দকে তার “এক অক্ষর বাদ দেওয়া” রূপগুলোসহ রাখা হয়; প্রশ্নের শব্দকেও একইভাবে
 * ভেঙে মিল খোঁজা হয়, তারপর আসল দূরত্ব মেপে যাচাই করা হয়।
 */
export class FuzzyIndex {
  private map = new Map<string, Set<string>>()
  private count = 0

  get size(): number {
    return this.count
  }

  /** শব্দ যোগ করে (ভেতরে `loose` রূপ রাখা হয়) */
  add(word: string): void {
    const w = loose(word)
    if (w.length < 4 || w.includes(' ')) return
    this.count++
    this.key(w).add(w)
    for (let i = 0; i < w.length; i++) this.key(w.slice(0, i) + w.slice(i + 1)).add(w)
  }

  private key(k: string): Set<string> {
    let s = this.map.get(k)
    if (!s) {
      s = new Set<string>()
      this.map.set(k, s)
    }
    return s
  }

  /** প্রশ্নের শব্দের কাছাকাছি শব্দগুলো — [শব্দ, দূরত্ব], দূরত্ব অনুযায়ী সাজানো */
  lookup(token: string, maxDist = 1): [string, number][] {
    const t = loose(token)
    if (t.length < 4) return []
    const found = new Map<string, number>()
    const consider = (k: string) => {
      const set = this.map.get(k)
      if (!set) return
      for (const w of set) {
        if (found.has(w)) continue
        const d = editDistance(t, w, maxDist)
        if (d <= maxDist) found.set(w, d)
      }
    }
    consider(t)
    for (let i = 0; i < t.length; i++) consider(t.slice(0, i) + t.slice(i + 1))
    return [...found].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length)
  }
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'

/** ইংরেজি সংখ্যাকে বাংলা অঙ্কে */
export function toBn(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)])
}

/** বাংলা/ইংরেজি অঙ্ক মিশ্রিত লেখা থেকে সংখ্যা (না পেলে null) */
export function parseNumber(s: string): number | null {
  const ascii = norm(s).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
  const m = ascii.match(/\d[\d,]*/)
  if (!m) return null
  const n = Number(m[0].replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/** লেখার শেষে থাকা যতিচিহ্ন/দাঁড়ি সরিয়ে শুরুতে “।” জোড়া দেয় */
export function sentence(text: string): string {
  return text.replace(/[।\s,;]+$/, '').replace(/^[\s।,;]+/, '') + '।'
}

/** দীর্ঘ লেখা ছোট করে — শেষ বাক্য অর্ধেক রেখে “…” দেয় */
export function clip(text: string, max = 320): string {
  const t = text.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const stop = Math.max(cut.lastIndexOf('।'), cut.lastIndexOf(' '), cut.lastIndexOf(','))
  return (stop > max * 0.5 ? cut.slice(0, stop) : cut).replace(/[।\s,;]+$/, '') + '…'
}

/** সপ্তমী: পদ্মা → পদ্মায়, সুন্দরবন → সুন্দরবনে, পাখি → পাখিতে */
export function bnLocative(name: string): string {
  if (!name) return name
  if (name.endsWith('\u09BE')) return name.slice(0, -1) + '\u09BE\u09DF'
  if (VOWEL_SIGN.test(name[name.length - 1])) return name + 'তে'
  return name + 'ে'
}

/** ষষ্ঠী: পদ্মা → পদ্মার, সুন্দরবন → সুন্দরবনের, পাখি → পাখির */
export function bnGenitive(name: string): string {
  if (!name) return name
  if (name.endsWith('া') || /[িীুূ]/.test(name[name.length - 1])) return name + 'র'
  return name + 'ের'
}
