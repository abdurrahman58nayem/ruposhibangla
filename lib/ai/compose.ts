/**
 * উত্তর রচনা — প্রশ্ন বিশ্লেষণ ও অনুসন্ধানের ফল থেকে বাংলা উত্তর তৈরি।
 *
 * নীতি:
 *  - রেকর্ডে যা নেই, তা উত্তরে আসে না; বরং “উল্লেখ নেই” বলা হয়।
 *  - নির্ভরযোগ্য উত্তর না পাওয়া গেলে অনুমান নয় — `lowConfidence` দিয়ে বিশেষজ্ঞের কাছে পাঠানোর পথ খোলে।
 *  - উত্তর সাধারণ পাঠ্য (markdown নয়), কারণ চ্যাট-UI তা যেমন আছে তেমনই দেখায়।
 */
import { CATEGORY_MAP } from '@/lib/categories'
import type { Species } from '@/lib/types'
import { iucnInfo } from '@/lib/utils'
import type { Engine, Entry } from './engine'
import {
  DATA_STATUS_LABEL,
  FACT_ORDER,
  clean,
  conservationDetail,
  groupLabelOf,
  hrefOf,
  speciesFacts,
  statusNote,
  whereToSeeOf,
} from './facts'
import { FIELD_LABEL, STOP, type FieldKey } from './lexicon'
import { sizeOf } from './size'
import { bnGenitive, bnLocative, clip, norm, stemCandidates, toBn, words } from './text'
import type { AskResult, ChatTurn, Doc, Entity, EntityKind, Hit, Plan, SearchResult, SpeciesRow } from './types'

export type ComposeCtx = {
  engine: Engine
  /** খবর/পোস্ট/স্থায়ী তথ্যের আলাদা ইনডেক্স (ঐচ্ছিক) */
  extra?: Engine
  /** পূর্ণ রেকর্ড (slug → Species); না থাকলে ডকের রেকর্ডই ব্যবহৃত হয় */
  full?: Map<string, Species>
  aiName?: string
  intro?: string
  limit?: number
}

type Facts = Partial<Record<FieldKey, string>>
type Draft = { text: string; conf: number; missing?: string; hits?: Hit[]; follow?: string[]; low?: boolean }

const KIND_CONF: Record<EntityKind, number> = { exact: 0.95, stem: 0.9, loose: 0.85, head: 0.8, fuzzy: 0.65, carried: 0.75 }

export function fallbackText(): string {
  return [
    'এই প্রশ্নের নির্ভরযোগ্য উত্তর দিতে আরও যাচাই প্রয়োজন। আমার তথ্যভাণ্ডারে এ বিষয়ে এখনো যথেষ্ট তথ্য নেই — তাই অনুমান করে কোনো উত্তর তৈরি করব না।',
    '',
    'আপনি চাইলে প্রশ্নটি রূপসী বাংলার বিশেষজ্ঞ/অ্যাডমিন টিমের কাছে পাঠাতে পারেন।',
    '',
    'এর আগে আপনি—',
    '• প্রাণী বা উদ্ভিদের নাম (যেমন: দোয়েল, বাঘ, শাপলা) লিখে জিজ্ঞেস করতে পারেন',
    '• “কবির চোখে দোয়েল” লিখে সাহিত্যের দিকটি দেখতে পারেন',
    '• “জেনো” পাতা থেকে নতুন তথ্য পাঠাতে পারেন — আমরা যোগ করে দেব।',
  ].join('\n')
}

// ------------------------------------------------------------------
// সহায়ক
// ------------------------------------------------------------------

function speciesOf(doc: Doc, ctx: ComposeCtx): Species | undefined {
  const s = doc.species
  if (!s) return undefined
  return ctx.full?.get(s.slug) || s
}

function factsOf(sp: Species): Facts {
  const f = speciesFacts(sp)
  if (sp.sensitive) f.whereToSee = whereToSeeOf(sp)
  return f
}

function header(sp: Species): string {
  const en = clean(sp.nameEn)
  return en && en !== '—' ? `${sp.nameBn} (${en})` : sp.nameBn
}

/** লেখার শেষে দাঁড়ি না থাকলে জুড়ে দেয় */
function end(v: string): string {
  const t = v.trim()
  if (!t) return t
  if (/[।?!…]$/.test(t) || /https?:\/\//.test(t)) return t
  return `${t}।`
}

function conservationLine(sp: Species): string {
  const info = iucnInfo(sp.conservation)
  // স্থান ও সাহিত্য-রেকর্ডে IUCN শ্রেণি কেবল আনুষ্ঠানিক চিহ্ন
  if (sp.type === 'sthan' || sp.type === 'sahitto') return `${info.code} — ${info.meaning}`
  const note = clean(sp.conservationBn)
  const extra = note && !note.includes(info.meaning) && !note.includes(info.code) ? ` রেকর্ডের টীকা: ${note}।` : ''
  return `${conservationDetail(sp.conservation)}${extra}`
}

function valueOf(sp: Species, f: Facts, key: FieldKey, max = 420): string {
  switch (key) {
    case 'about':
      return f.about ? clip(f.about, max) : ''
    case 'conservation':
      return conservationLine(sp)
    case 'whereToSee':
      return f.whereToSee || (f.distribution ? `নির্দিষ্ট স্থানের উল্লেখ নেই। বিস্তৃতি: ${clip(f.distribution, 220)}` : '')
    case 'habitat':
      return f.habitat || f.distribution || ''
    case 'image':
      return sp.image || ''
    default:
      return f[key] ? clip(f[key] as string, max) : ''
  }
}

function fieldLines(sp: Species, f: Facts, keys: FieldKey[], max = 420): { lines: string[]; missing: FieldKey[] } {
  const lines: string[] = []
  const missing: FieldKey[] = []
  for (const k of keys) {
    const v = valueOf(sp, f, k, max)
    if (v) lines.push(`${FIELD_LABEL[k]}: ${end(v)}`)
    else missing.push(k)
  }
  return { lines, missing }
}

/** প্রশ্নের শব্দগুলোর সাথে সবচেয়ে বেশি মিলে এমন বাক্য খুঁজে বের করে (“কেন” প্রশ্নের জন্য) */
function bestSentences(f: Facts, keys: string[], max = 3): { label: string; text: string }[] {
  const want = new Set(keys)
  const out: { label: string; text: string; score: number }[] = []
  for (const k of FACT_ORDER) {
    const v = f[k]
    if (!v) continue
    for (const s of v.split(/(?<=[।!?])\s+|\n+/)) {
      const t = s.trim()
      if (t.length < 10) continue
      const ws = words(t)
      let score = 0
      const hit = new Set<string>()
      for (const w of ws) {
        if (want.has(w)) {
          score += 2
          hit.add(w)
          continue
        }
        for (const c of stemCandidates(w)) {
          if (want.has(c.s)) {
            score += 1.2
            hit.add(c.s)
            break
          }
        }
      }
      // প্রশ্নের সব শব্দ যে বাক্যে আছে, সেটি এগিয়ে থাকে
      if (want.size && hit.size === want.size) score += 3
      if (score > 0) out.push({ label: FIELD_LABEL[k], text: t, score: score / Math.sqrt(ws.length) })
    }
  }
  out.sort((a, b) => b.score - a.score)
  const seen = new Set<string>()
  return out
    .filter((x) => !seen.has(x.text) && !!seen.add(x.text))
    .slice(0, max)
    .map(({ label, text }) => ({ label, text }))
}

function nounOf(rows: SpeciesRow[]): string {
  const types = new Set(rows.map((r) => r.species.type))
  if (types.size === 1) {
    const t = [...types][0]
    if (t === 'prani' || t === 'udbhid') return 'প্রজাতি'
    if (t === 'sthan') return 'স্থান'
    return 'সাহিত্য-রেকর্ড'
  }
  return 'রেকর্ড'
}

/** “সবচেয়ে বড় প্রাণী কোনটি?” — রেকর্ডে থাকা মাপ অনুযায়ী ক্রম */
function answerRanked(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const { metric, word } = plan.rank!
  const rows = result.species
  const top = rows.slice(0, 5)
  const where = plan.places.map((p) => bnLocative(p.name)).join(' ')
  const what = filterPhrase(plan, false, true)
  const first = speciesOf(top[0].doc, ctx)!
  const vine = plan.concepts.some((c) => c.value.kind === 'form' && c.value.keys.includes(norm('লতা')))
  const unit = metric === 'wt' ? 'ওজন' : vine || first.type === 'sthan' ? 'দৈর্ঘ্য' : metric === 'height' ? 'উচ্চতা' : 'আকার'
  const lines: string[] = [
    `তথ্যভাণ্ডারে মাপ পাওয়া রেকর্ডগুলোর মধ্যে ${where ? `${where} ` : ''}সবচেয়ে ${word}${what ? ` ${what}` : ''} — ${first.nameBn}।`,
  ]
  if (result.relaxed.length) lines.push(`(${result.relaxed.join(', ')} ছাঁকনি শিথিল করা হয়েছে।)`)
  lines.push('')
  top.forEach((r, i) => {
    const sp = speciesOf(r.doc, ctx)!
    const s = clean(sp.sizeOrHeight)
    lines.push(`${toBn(i + 1)}. ${sp.nameBn}${s ? ` — ${clip(s, 110)}` : ''}`)
  })
  const total = result.total
  const filtered = result.filtered ?? total
  lines.push('', `ক্রমটি রেকর্ডে থাকা ${bnGenitive(unit)} তথ্য অনুযায়ী${filtered > total ? ` — ${toBn(filtered)}টি রেকর্ডের মধ্যে ${toBn(total)}টিতে মাপ পাওয়া গেছে` : ''}।`)
  lines.push('পরিসর থাকলে দুই প্রান্তের গড় ধরে সাজানো হয়েছে; এটি প্রকৃতিতে সর্বোচ্চ/সর্বনিম্ন মাপের দাবি নয়।')
  if (top.some((r) => /প্রজাতিভেদে ভিন্ন/.test(r.species.sizeOrHeight || ''))) lines.push('কিছু রেকর্ডে দলভিত্তিক আনুমানিক মাপ আছে—সেগুলো নির্দিষ্ট প্রজাতির যাচাইকৃত পরিমাপ নয়।')
  lines.push('', `বিস্তারিত: ${hrefOf(first)}`)
  return {
    text: lines.join('\n'),
    conf: result.relaxed.length ? 0.55 : 0.8,
    hits: asHits(rows, 5),
    follow: [`${first.nameBn} সম্পর্কে বলুন`, `${first.nameBn} কোথায় দেখা যায়?`],
  }
}

/** ছাঁকনিটি মানুষের ভাষায়: “সুন্দরবনে বিপন্ন পাখি” */
function filterPhrase(plan: Plan, withPlaces = true, raw = false): string {
  const parts: string[] = []
  const similar = plan.concepts.some((c) => c.value.kind === 'similar')
  if (similar && plan.entities[0]) parts.push(`${bnGenitive(plan.entities[0].name)} সদৃশ`)
  if (withPlaces) for (const p of plan.places) parts.push(bnLocative(p.name))
  for (const sp of plan.concepts) {
    const c = sp.value
    if (c.kind === 'conservation') parts.push(c.label || plan.codes.map((k) => `${iucnInfo(k).meaning} (${k})`).join(', '))
    else if (c.kind === 'similar') continue
    else if (plan.hardConcepts.includes(sp.raw) && c.kind !== 'type') parts.push(sp.raw)
    // ক্রম-প্রশ্নে প্রশ্নকারীর শব্দটিই ব্যবহৃত হয় (“সবচেয়ে বড় গাছ”, “সবচেয়ে বড় ফুল”)
    else if (raw && (c.kind === 'type' || c.kind === 'group' || c.kind === 'form')) parts.push(sp.raw)
    else parts.push(c.label)
  }
  for (const g of plan.headGroups) parts.push(g.word)
  if (plan.terms.length) parts.push(`“${plan.terms.join(' ')}”`)
  return parts.join(' ').trim()
}

function breakdown(rows: SpeciesRow[], key: (s: Species) => string, max = 6): string {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r.species), (m.get(key(r.species)) || 0) + 1)
  const items = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'bn'))
  const shown = items.slice(0, max).map(([k, n]) => `${k} ${toBn(n)}`)
  if (items.length > max) shown.push(`অন্যান্য ${toBn(items.slice(max).reduce((a, [, n]) => a + n, 0))}`)
  return shown.join(' · ')
}

function browseLink(plan: Plan, rows: SpeciesRow[]): string {
  // স্থান-নির্দিষ্ট তালিকার সব রেকর্ড জ্ঞানভাণ্ডারে পাঠ্য-শর্ত দিয়ে ছাঁকা যায় না — স্থানের পাতাই সবচেয়ে প্রাসঙ্গিক
  if (plan.places.length === 1 && plan.places[0].species) return hrefOf(plan.places[0].species)
  const params = new URLSearchParams()
  const types = new Set(rows.map((r) => r.species.type))
  if (types.size === 1) params.set('type', [...types][0])
  const groups = new Set(rows.map((r) => r.species.group))
  if (groups.size === 1) params.set('group', [...groups][0])
  if (plan.codes.length === 1) params.set('iucn', plan.codes[0])
  const qs = params.toString()
  return qs ? `/gyan?${qs}` : '/gyan'
}

/** ধারণা-ছাঁকনি অনুযায়ী জ্ঞানভাণ্ডারের ঠিকানা (“পাখি” → /gyan?type=prani&group=pakhi) */
function conceptLink(plan: Plan): string {
  const params = new URLSearchParams()
  for (const sp of plan.concepts) {
    const c = sp.value
    if (c.kind === 'type' || c.kind === 'form') params.set('type', c.type)
    else if (c.kind === 'group' && !c.place) params.set('group', c.group)
  }
  if (params.has('group') && !params.has('type')) {
    const t = CATEGORY_MAP[params.get('group') || '']?.type
    params.set('type', t === 'udbhid' || t === 'sthan' ? t : 'prani')
  }
  const qs = params.toString()
  return qs ? `/gyan?${qs}` : ''
}

function nameLines(rows: SpeciesRow[], k: number): string[] {
  const names = rows.slice(0, k).map((r) => r.species.nameBn)
  const lines: string[] = []
  for (let i = 0; i < names.length; i += 5) lines.push(`• ${names.slice(i, i + 5).join(', ')}`)
  return lines
}

function asHits(rows: SpeciesRow[], k: number): Hit[] {
  return rows.slice(0, k).map((r) => ({ doc: r.doc, score: r.score }))
}

// ------------------------------------------------------------------
// উদ্দেশ্য অনুযায়ী উত্তর
// ------------------------------------------------------------------

function followFor(sp: Species, f: Facts, plan: Plan, ctx: ComposeCtx): string[] {
  const asked = new Set(plan.fields)
  const name = sp.nameBn
  const out: string[] = []
  if (sp.type === 'sthan') return [`${bnLocative(name)} কী কী প্রাণী আছে?`, `${name} সম্পর্কে সব কিছু বলুন`]
  if (sp.type === 'sahitto') return []
  if (sp.type === 'prani' && f.diet && !asked.has('diet')) out.push(`${name} কী খায়?`)
  if ((f.whereToSee || f.habitat) && !asked.has('whereToSee') && !asked.has('habitat')) out.push(`${name} কোথায় দেখা যায়?`)
  if (f.threats && iucnInfo(sp.conservation).threatened && !asked.has('threats')) out.push(`${name} কেন বিপন্ন?`)
  if (f.season && !asked.has('season')) out.push(`${name} কখন দেখা যায়?`)
  if (sp.type === 'udbhid' && f.ecologicalRole && !asked.has('ecologicalRole')) out.push(`${name}-এর উপকারিতা কী?`)
  if (sp.poetViews?.length || ctx.engine.poetLinks(sp.slug).length) out.push(`কবির চোখে ${name}`)
  if (!plan.flags.all && !plan.flags.literature && !plan.fields.length) out.push(`${name} সম্পর্কে সব কিছু বলুন`)
  return out.slice(0, 3)
}

/** একটি রেকর্ড সম্পর্কে নির্দিষ্ট ক্ষেত্রের উত্তর */
function subjectBlock(e: Entity, plan: Plan, ctx: ComposeCtx): { lines: string[]; missing: FieldKey[]; sp: Species } {
  const sp = speciesOf(e.doc, ctx)!
  const f = factsOf(sp)
  const lines: string[] = [header(sp)]
  const missing: FieldKey[] = []
  const specific = plan.fields.filter((k) => k !== 'about')
  if (plan.flags.all) {
    const r = fieldLines(sp, f, FACT_ORDER.filter((k) => k !== 'nameEn' && (k !== 'author' || sp.type === 'sahitto')), 1200)
    lines.push(...r.lines)
    missing.push(...r.missing)
  } else if (specific.length) {
    const r = fieldLines(sp, f, specific)
    lines.push(...r.lines)
    missing.push(...r.missing)
  } else {
    // ইংরেজি নামের চেয়ে আলাদা হলে বৈজ্ঞানিক নামটি পরিচিতির শুরুতেই থাকে
    const en = clean(sp.nameEn).toLowerCase()
    if (f.scientificName && f.scientificName.toLowerCase() !== en) lines.push(...fieldLines(sp, f, ['scientificName']).lines)
    const about = valueOf(sp, f, 'about', 420)
    if (about) lines.push(end(about))
    else missing.push('about')
    const core: FieldKey[] =
      sp.type === 'sthan' ? ['habitat', 'whereToSee'] : sp.type === 'sahitto' ? ['author', 'whereToSee'] : ['conservation', 'habitat', 'whereToSee']
    lines.push(...fieldLines(sp, f, core).lines)
  }
  const note = statusNote(sp)
  if (note) lines.push('', note)
  if (missing.length) lines.push('', `এই রেকর্ডে উল্লেখ নেই: ${missing.map((k) => FIELD_LABEL[k]).join(', ')}।`)
  const same = e.alternatives.filter((d) => d.species && norm(d.species.nameBn) === norm(sp.nameBn))
  if (same.length) {
    const label = (d: Doc) => {
      const en = clean(d.species!.nameEn)
      return en && en !== '—' ? `${d.species!.nameBn} (${en})` : d.species!.nameBn
    }
    lines.push('', `একই নামে আরও রেকর্ড: ${same.map(label).join(', ')}।`)
  }
  return { lines, missing, sp }
}

function answerSubject(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const blocks = plan.entities.slice(0, 3).map((e) => subjectBlock(e, plan, ctx))
  const text = blocks.map((b) => b.lines.join('\n')).join('\n\n')
  const first = blocks[0]
  const specific = plan.fields.filter((k) => k !== 'about')
  const asked = specific.length ? specific : plan.flags.all ? [] : (['about'] as FieldKey[])
  const allMissing = asked.length > 0 && first.missing.length >= asked.length
  const incomplete = asked.some((k) => first.missing.includes(k))
  const conf = allMissing ? 0.4 : incomplete ? 0.55 : KIND_CONF[plan.entities[0].kind]
  const missing = incomplete ? `এই রেকর্ডে ${first.missing.map((k) => FIELD_LABEL[k]).join(', ')} উল্লেখ নেই` : ''
  return {
    text,
    conf,
    missing,
    low: incomplete ? true : undefined,
    hits: plan.entities.slice(0, 3).map((e) => ({ doc: e.doc, score: 1 })),
    follow: followFor(first.sp, factsOf(first.sp), plan, ctx),
  }
}

function answerWhy(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const e = plan.entities[0]
  const sp = speciesOf(e.doc, ctx)!
  const f = factsOf(sp)
  const lines: string[] = [header(sp)]
  const aboutConservation =
    plan.concepts.some((c) => c.value.kind === 'conservation') ||
    plan.fields.some((k) => k === 'threats' || k === 'conservation' || k === 'conservationActions')
  const hits: Hit[] = [{ doc: e.doc, score: 1 }]

  if (aboutConservation) {
    lines.push(`সংরক্ষণ অবস্থা: ${conservationLine(sp)}`)
    if (f.threats) lines.push('', `হুমকি: ${end(clip(f.threats, 500))}`)
    if (f.conservationActions) lines.push('', `সংরক্ষণের উপায়: ${end(clip(f.conservationActions, 400))}`)
    if (!f.threats && !f.conservationActions) {
      lines.push('', 'এই রেকর্ডে হুমকির সুনির্দিষ্ট কারণ বা সংরক্ষণের উপায় উল্লেখ নেই।')
      return { text: lines.join('\n'), conf: 0.45, missing: 'এই রেকর্ডে হুমকির কারণ উল্লেখ নেই', hits, low: true }
    }
    return { text: lines.join('\n'), conf: KIND_CONF[e.kind], hits, follow: followFor(sp, f, plan, ctx) }
  }

  const keys = plan.keys.filter((k) => !k.soft).map((k) => k.k)
  const found = bestSentences(f, keys)
  if (!found.length) {
    lines.push('', 'এই রেকর্ডে এর সুনির্দিষ্ট কারণ উল্লেখ নেই।')
    return { text: lines.join('\n'), conf: 0.4, missing: 'এই রেকর্ডে প্রশ্নের কারণটি উল্লেখ নেই', hits, low: true }
  }
  lines.push('', 'রেকর্ডে যা উল্লেখ আছে:')
  for (const s of found) lines.push(`• ${s.label}: ${end(clip(s.text, 320))}`)
  return { text: lines.join('\n'), conf: Math.min(KIND_CONF[e.kind], 0.85), hits, follow: followFor(sp, f, plan, ctx) }
}

function answerCompare(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const items = plan.entities.slice(0, 3).map((e) => ({ e, sp: speciesOf(e.doc, ctx)!, f: factsOf(speciesOf(e.doc, ctx)!) }))
  const wanted = plan.fields.filter((k) => k !== 'about')
  const keys: FieldKey[] = wanted.length
    ? wanted
    : ['scientificName', 'taxonomy', 'sizeOrHeight', 'diet', 'habitat', 'conservation', 'whereToSee']
  const lines: string[] = [`তুলনা: ${items.map((it) => it.sp.nameBn).join(' বনাম ')}`, '']
  const missing: string[] = []
  for (const k of keys) {
    const vals = items.map((it) => valueOf(it.sp, it.f, k, 220))
    if (wanted.length && vals.some((v) => !v)) missing.push(`${FIELD_LABEL[k]}: ${items.filter((_, i) => !vals[i]).map((it) => it.sp.nameBn).join(', ')}`)
    if (!wanted.length && vals.every((v) => !v)) continue
    lines.push(`${FIELD_LABEL[k]}:`)
    items.forEach((it, i) => lines.push(`• ${it.sp.nameBn} — ${vals[i] ? end(clip(vals[i], 220)) : 'উল্লেখ নেই'}`))
  }
  if (missing.length) lines.push('', 'এই তুলনার জন্য চাওয়া কিছু তথ্য রেকর্ডে নেই; সম্পূর্ণ তুলনা করা যাচ্ছে না।')
  const note = statusNote(items[0].sp)
  if (note) lines.push('', note)
  return {
    text: lines.join('\n'),
    conf: Math.min(missing.length ? 0.55 : 1, ...items.map((it) => KIND_CONF[it.e.kind])),
    missing: missing.length ? `তুলনার তথ্য অনুপস্থিত — ${missing.join('; ')}` : undefined,
    hits: items.map((it) => ({ doc: it.e.doc, score: 1 })),
  }
}

function answerLiterature(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const e = plan.entities[0]
  if (e) {
    const sp = speciesOf(e.doc, ctx)!
    const views: { poet: string; work?: string; quote?: string; note: string; needsReview?: boolean; from: string }[] = []
    for (const pv of sp.poetViews || []) views.push({ ...pv, from: sp.nameBn })
    for (const link of ctx.engine.poetLinks(sp.slug)) {
      const owner = speciesOf(link.doc, ctx)
      const pv = owner?.poetViews?.[link.index]
      if (pv) views.push({ ...pv, from: owner!.nameBn })
    }
    const hits: Hit[] = [{ doc: e.doc, score: 1 }]
    for (const link of ctx.engine.poetLinks(sp.slug)) hits.push({ doc: link.doc, score: 0.8 })
    if (!views.length) {
      const others = result.others.filter((h) => h.doc.type === 'poet').slice(0, 3)
      const lines = [header(sp), '', `“${sp.nameBn}” নিয়ে “কবির চোখে” কোনো অংশ এখনো যুক্ত হয়নি।`]
      if (others.length) {
        lines.push('', 'সাহিত্যের অন্যান্য প্রাসঙ্গিক অংশ:')
        for (const h of others) lines.push(`• ${h.doc.title} — ${clip(h.doc.text, 160)}`)
      }
      return { text: lines.join('\n'), conf: 0.5, missing: 'এই প্রজাতি নিয়ে সাহিত্যের অংশ নেই', hits, low: false }
    }
    const lines = [`কবির চোখে ${sp.nameBn}:`, '']
    for (const v of views.slice(0, 5)) {
      const head = `${v.poet}${v.work ? ` (${v.work})` : ''}`
      const q = v.quote ? clip(v.quote, 260) : ''
      const quoted = q && /^[“"'‘]/.test(q) ? q : q ? `“${q}”` : ''
      lines.push(`• ${head}${quoted ? ` — ${quoted}` : ''}`)
      if (v.note) lines.push(`  ${end(clip(v.note, 320))}`)
      if (v.needsReview) lines.push('  (উদ্ধৃতিটি যাচাইধীন।)')
      if (v.from !== sp.nameBn) lines.push(`  সূত্র: ${v.from}`)
    }
    return { text: lines.join('\n'), conf: KIND_CONF[e.kind], hits }
  }

  const poetHits = result.others.filter((h) => h.doc.type === 'poet')
  const litRows = result.species.filter((r) => r.species.type === 'sahitto')
  const lines: string[] = []
  const hits: Hit[] = []
  if (poetHits.length) {
    lines.push('কবির চোখে প্রকৃতি — প্রাসঙ্গিক অংশ:', '')
    for (const h of poetHits.slice(0, 4)) {
      lines.push(`• ${h.doc.title}`)
      lines.push(`  ${end(clip(h.doc.text, 260))}`)
      hits.push(h)
    }
  }
  if (litRows.length) {
    if (lines.length) lines.push('')
    lines.push('প্রকৃতি ও সাহিত্য — রেকর্ড:')
    for (const r of litRows.slice(0, 4)) {
      const sp = speciesOf(r.doc, ctx)!
      lines.push(`• ${sp.nameBn} — ${clip(clean(sp.summary) || clean(sp.description), 200)}`)
      hits.push({ doc: r.doc, score: r.score })
    }
  }
  if (!lines.length) return { text: fallbackText(), conf: 0, missing: 'সাহিত্যের কোনো প্রাসঙ্গিক অংশ পাওয়া যায়নি' }
  return { text: lines.join('\n'), conf: 0.75, hits: hits.slice(0, 5) }
}

function answerSet(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const rows = result.species
  if (!rows.length) {
    // নির্দিষ্ট স্থানের কথা হলে স্থানের পাতাটি দেখানোই কাজের
    const place = plan.places[0]
    if (place?.species) {
      // দল/ধরন বলা থাকলে (“সিংড়ায় পাখি”) ছাঁকনির কথাই বলা হয়
      const specific = plan.concepts.some((c) => {
        const v = c.value
        return v.kind === 'type' || v.kind === 'form' || ((v.kind === 'group' || v.kind === 'category') && !v.place)
      })
      const phrase = specific ? filterPhrase(plan) : ''
      return {
        text: [
          specific
            ? `${phrase} — এই ছাঁকনিতে তথ্যভাণ্ডারে কোনো রেকর্ড পাওয়া যায়নি।`
            : `${place.name} — এই স্থানের নাম উল্লেখ করে কোনো প্রাণী বা উদ্ভিদের রেকর্ড পাওয়া যায়নি।`,
          '',
          `স্থানটির বিবরণ দেখতে: ${hrefOf(place.species)}`,
        ].join('\n'),
        conf: 0.5,
        missing: specific ? 'এই স্থানে এই ছাঁকনির প্রজাতি-তালিকা তথ্যভাণ্ডারে নেই' : 'এই স্থানের প্রজাতি-তালিকা তথ্যভাণ্ডারে নেই',
        hits: [{ doc: place.doc, score: 1 }],
        follow: [`${place.name} সম্পর্কে বলুন`],
      }
    }
    const phrase = filterPhrase(plan)
    const link = conceptLink(plan)
    return {
      text: [
        `${phrase ? `${phrase} — ` : ''}এই ছাঁকনিতে তথ্যভাণ্ডারে কোনো রেকর্ড পাওয়া যায়নি।`,
        ...(link ? ['', `ছাঁকনি ছাড়া সব দেখতে: ${link}`] : []),
        '',
        fallbackText(),
      ].join('\n'),
      conf: 0,
      missing: 'প্রশ্নের সাথে মিলে এমন কোনো রেকর্ড পাওয়া যায়নি',
    }
  }
  // মাপ না পাওয়া গেলে (বা একটি রেকর্ডে মাত্র থাকলে) ক্রম দেওয়া হয় না — সাধারণ তালিকা ও ছোট ব্যাখ্যা
  const rankMiss = !!plan.rank && (result.measured ?? 0) < 2
  const allPlaces = rows.length > 0 && rows.every((r) => r.species.type === 'sthan')
  if (plan.rank && !rankMiss) return answerRanked(plan, result, ctx)
  const phrase = filterPhrase(plan)
  const noun = nounOf(rows)
  const total = result.total
  // ছাঁকনি শিথিল হলে আগে বলা হয় পূর্ণ ছাঁকনিতে কিছু পাওয়া যায়নি, তারপর শিথিল করে পাওয়া রেকর্ড
  const relaxedAny = result.relaxed.length > 0
  const lines: string[] = relaxedAny
    ? [
        `${phrase} — এই ছাঁকনিতে তথ্যভাণ্ডারে কোনো রেকর্ড পাওয়া যায়নি।`,
        '',
        `ছাঁকনি শিথিল করে পাওয়া রেকর্ড (${toBn(total)}টি):`,
      ]
    : [`${phrase ? `${phrase} — ` : ''}তথ্যভাণ্ডারে মোট ${toBn(total)}টি ${noun} পাওয়া গেছে।`]
  if (rankMiss)
    lines.push(
      result.measured
        ? 'তুলনীয় মাপ কেবল একটি রেকর্ডে আছে, তাই ক্রম দেওয়া হলো না।'
        : 'এই ছাঁকনির রেকর্ডগুলোতে মাপের তথ্য নেই, তাই ক্রম দেওয়া হলো না।',
    )
  if (plan.rankNote) lines.push(`“সবচেয়ে ${plan.rankNote}” তুলনার জন্য একই ধরনের নির্ভরযোগ্য মাপ পাওয়া যায়নি, তাই ক্রম দেওয়া হলো না।`)
  if (new Set(rows.map((r) => r.species.group)).size > 1) lines.push(`দল অনুযায়ী: ${breakdown(rows, groupLabelOf)}`)

  if (plan.intent === 'count') {
    if (!allPlaces) lines.push(`সংরক্ষণ অবস্থা: ${breakdown(rows, (s) => s.conservation, 9)}`)
    lines.push(`তথ্যের অবস্থা: ${breakdown(rows, (s) => DATA_STATUS_LABEL[s.dataStatus || 'partial'], 5)}`)
    lines.push('', 'নোট: এটি সাইটের তথ্যভাণ্ডারের রেকর্ডসংখ্যা — প্রকৃতিতে প্রজাতির প্রকৃত সংখ্যা আলাদা হতে পারে।')
    return { text: lines.join('\n'), conf: result.relaxed.length ? 0.55 : 0.85, hits: asHits(rows, 5) }
  }

  // দলের বদলে কোনো প্রজাতির নির্দিষ্ট তথ্য (“পাখির খাদ্য কী”, “তাল-জাতীয় গাছের উচ্চতা কত”) — প্রজাতির নামটি বলতে বলা
  const asked = plan.fields.find((f) => f !== 'about' && f !== 'image')
  // প্রাসঙ্গিক স্থায়ী তথ্য (যেমন “আম পাখি” প্রশ্নে জাতীয় প্রতীকের তালিকা) — প্রশ্নের সব শব্দ যে ডকে আছে
  const note =
    asked === 'conservation'
      ? result.others.find((h) => h.doc.id === 'static:iucn')
      : plan.keys.filter((k) => !k.soft).length >= 2 && !allPlaces
        ? result.others.find((h) => h.doc.type === 'static' && h.doc.topic === 'page' && (ctx.extra || ctx.engine).coverageOf(h.doc, plan.keys) >= 0.99)
        : undefined
  if (note) lines.push('', `${note.doc.title}: ${end(clip(note.doc.text, 300))}`, `বিস্তারিত: ${note.doc.href}`)

  const k = plan.intent === 'overview' ? 6 : 15
  if (plan.intent === 'overview') {
    lines.push('')
    for (const r of rows.slice(0, k)) {
      const sp = speciesOf(r.doc, ctx)!
      const s = clean(sp.summary) || clean(sp.habitat)
      lines.push(`• ${sp.nameBn}${s ? ` — ${clip(s, 140)}` : ''}`)
    }
  } else {
    lines.push(...nameLines(rows, k))
  }
  if (total > k) lines.push(`… আরও ${toBn(total - k)}টি।`)
  lines.push('', `সব দেখতে: ${browseLink(plan, rows)}`)
  const follow: string[] = []
  if (asked && !plan.entities.length) {
    const label = FIELD_LABEL[asked]
    lines.push('', `${label} প্রজাতিভেদে আলাদা — কোন প্রজাতির ${label} জানতে চান?`)
    for (const r of rows.slice(0, 3)) follow.push(`${bnGenitive(r.species.nameBn)} ${label} কী?`)
  } else if (allPlaces) {
    // স্থানের তালিকা — প্রজাতি-প্রশ্ন নয়
    const pc = plan.concepts.find((c) => c.value.kind === 'place' || ((c.value.kind === 'group' || c.value.kind === 'category') && c.value.place))
    if (pc && !plan.places.length) {
      const w = pc.raw.includes(' ') || /গুলো|সমূহ/.test(pc.raw) ? pc.value.label : pc.raw
      follow.push(`${bnLocative(w)} কী কী প্রাণী আছে?`)
    }
    if (rows[0]) follow.push(`${rows[0].species.nameBn} সম্পর্কে বলুন`)
    if (plan.places.length === 1 && rows[0]?.species.nameBn !== plan.places[0].name) follow.push(`${plan.places[0].name} সম্পর্কে বলুন`)
  } else {
    if (!plan.concepts.some((c) => c.value.kind === 'conservation')) follow.push('এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?')
    if (plan.places.length === 1) follow.push(`${plan.places[0].name} সম্পর্কে বলুন`)
  }
  return {
    text: lines.join('\n'),
    conf: rankMiss || plan.rankNote ? 0.45 : result.relaxed.length ? 0.55 : 0.85,
    missing: rankMiss || plan.rankNote ? 'এই তুলনার জন্য যথেষ্ট তুলনীয় মাপ নেই' : undefined,
    hits: asHits(rows, 5),
    follow: follow.slice(0, 3),
  }
}

/** “জাতীয় পাখি কী”, “জাতীয় প্রতীক কোনগুলো” — সরাসরি উত্তর */
function answerNational(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft | null {
  const nat = norm('জাতীয়')
  const symbol = norm('প্রতীক')
  // [প্রশ্নের শব্দ, প্রতীকের নাম]
  const items: [string, string][] = [['পশু', 'পশু'], ['প্রাণী', 'পশু'], ['পাখি', 'পাখি'], ['ফুল', 'ফুল'], ['ফল', 'ফল'], ['বৃক্ষ', 'বৃক্ষ'], ['গাছ', 'বৃক্ষ'], ['মাছ', 'মাছ']].map(([w, label]) => [norm(w), label])
  // প্রশ্নে শব্দটি আছে কি না — বিভক্তি-যুক্ত রূপসহ (“পাখির”, “মাছের”)
  const has = (w: string): boolean => plan.seq.some((t, i) => t === w || (plan.cands[i] || []).some((c) => c.s === w))
  if (!has(nat) || plan.entities.length || plan.places.length) return null
  // “জাতীয় পার্কে পাখি”, “জাতীয় উদ্যানে পাখি” বা “সবচেয়ে বড় তাল-জাতীয় গাছ” নয় — কেবল প্রতীকের প্রশ্ন
  const allowed = new Set([nat, symbol, ...items.map(([w]) => w)])
  if (plan.rank || !plan.terms.every((t) => allowed.has(t))) return null
  const inField = new Array<boolean>(plan.seq.length).fill(false)
  for (const sp of plan.fieldSpans) for (let j = sp.start; j < sp.end; j++) inField[j] = true
  const stray = plan.seq.some((w, i) => !inField[i] && !STOP.has(w) && !allowed.has(w) && !(plan.cands[i] || []).some((c) => allowed.has(c.s)))
  if (stray) return null
  const doc = (ctx.extra?.docs ?? []).find((d) => d.id === 'page:jatyo') ?? ctx.engine.docs.find((d) => d.id === 'page:jatyo')
  if (!doc) return null
  const asked = items.find(([w]) => has(w))
  if (!asked && !has(symbol)) return null
  const hits: Hit[] = [{ doc, score: 1 }]
  if (!asked) return { text: [doc.title, '', end(doc.text), '', `বিস্তারিত: ${doc.href}`].join('\n'), conf: 0.95, hits }
  const m = norm(doc.text).match(new RegExp(`${nat} ${norm(asked[1])} (.+?)(?:,| ও |।)`))
  const name = m?.[1]?.trim()
  if (!name) return null
  const lines = [`বাংলাদেশের জাতীয় ${asked[1]} — ${name}।`]
  // প্রতীকের প্রজাতিটি নাম দিয়ে খোঁজা — আগে হুবহু নাম, না পেলে শেষ শব্দ মিলিয়ে (“বাংলার বাঘ”)
  const byName = (e: Entry): boolean => e.isSpecies && !!e.species && norm(e.species.nameBn) === name
  const byLastWord = (e: Entry): boolean => e.isSpecies && !!e.species && norm(e.species.nameBn).endsWith(` ${name}`)
  const entry = ctx.engine.entries.find(byName) ?? ctx.engine.entries.find(byLastWord)
  if (entry) {
    const sp = speciesOf(entry.doc, ctx)!
    lines.push('', header(sp))
    const specific = plan.fields.filter((k) => k !== 'about' && k !== 'image')
    if (specific.length) {
      // “জাতীয় পাখির খাদ্য কী” — প্রতীকের প্রজাতির ওই তথ্যটিই দেওয়া হয়
      const r = fieldLines(sp, factsOf(sp), specific)
      lines.push(...r.lines)
      if (r.missing.length) lines.push('', `এই রেকর্ডে উল্লেখ নেই: ${r.missing.map((k) => FIELD_LABEL[k]).join(', ')}।`)
    } else {
      if (plan.fields.includes('scientificName')) lines.push(`বৈজ্ঞানিক নাম: ${clean(sp.scientificName)}`)
      const s = clean(sp.summary) || factsOf(sp).about || ''
      if (s) lines.push(clip(s, 260))
    }
    lines.push('', `বিস্তারিত: ${hrefOf(sp)}`)
    hits.unshift({ doc: entry.doc, score: 2 })
  }
  lines.push('', `সব জাতীয় প্রতীক: ${doc.href}`)
  return { text: lines.join('\n'), conf: 0.95, hits: hits.slice(0, 5), follow: [`${name} সম্পর্কে বলুন`, `${name} কোথায় দেখা যায়?`] }
}

function answerSearch(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const hits = result.hits.slice(0, 4)
  if (!hits.length) return { text: fallbackText(), conf: 0, missing: 'প্রশ্নের সাথে মিলে এমন কোনো রেকর্ড পাওয়া যায়নি' }
  const lines: string[] = [`“${plan.raw}” — সবচেয়ে প্রাসঙ্গিক:`, '']
  for (const h of hits) {
    const d = h.doc
    if (d.type === 'species') {
      const sp = speciesOf(d, ctx)!
      lines.push(`• ${header(sp)} — ${clip(clean(sp.summary) || clean(sp.habitat) || '', 150)}`)
    } else {
      lines.push(`• ${d.title} — ${clip(d.text, 180)}`)
    }
  }
  const conf = Math.min(0.9, 0.35 + 0.55 * result.matched)
  return { text: lines.join('\n'), conf, hits: result.hits.slice(0, 5), low: result.matched < 0.5 }
}

function answerNews(plan: Plan, result: SearchResult, ctx: ComposeCtx): Draft {
  const items = result.others.filter((h) => h.doc.type === 'news' || h.doc.type === 'post').slice(0, 4)
  if (!items.length) {
    const d = plan.entities.length ? answerSubject(plan, result, ctx) : answerSearch(plan, result, ctx)
    if (!result.hits.length) return d
    return { ...d, text: `এই বিষয়ে কোনো প্রকাশিত খবর বা পোস্ট পাওয়া যায়নি।\n\n${d.text}` }
  }
  const lines: string[] = ['প্রকাশিত খবর ও পোস্ট:', '']
  for (const h of items) {
    const d = h.doc
    lines.push(`• ${d.title}`)
    lines.push(`  ${end(clip(d.text, 220))}`)
    lines.push(`  ${d.href}`)
  }
  return { text: lines.join('\n'), conf: 0.8, hits: items }
}

function helpMenu(): string {
  return [
    'আমি সাইট ব্যবহারে সাহায্য করতে পারি। যেমন—',
    '• “ছবি শেয়ার করব কীভাবে?”',
    '• “অ্যাকাউন্ট খুলব কীভাবে?”',
    '• “অজানা পাখি চিনতে পারছি না”',
    '• “পাসওয়ার্ড ভুলে গেছি”',
    '',
    'অথবা প্রাণী, উদ্ভিদ, স্থান বা সাহিত্য নিয়ে যেকোনো প্রশ্ন করুন।',
  ].join('\n')
}

function answerHelp(plan: Plan, result: SearchResult): Draft {
  const docs = result.others.filter((h) => h.doc.topic === 'help')
  if (!docs.length || result.matched < 0.3) return { text: helpMenu(), conf: 0.6, hits: [] }
  const top = docs[0]
  const lines = [top.doc.title, '', top.doc.text, '', `বিস্তারিত: ${top.doc.href}`]
  const rest = docs.slice(1).filter((h) => h.score > top.score * 0.6)
  if (rest.length) {
    lines.push('', 'আরও প্রাসঙ্গিক:')
    for (const h of rest) lines.push(`• ${h.doc.title} — ${h.doc.href}`)
  }
  return { text: lines.join('\n'), conf: Math.min(0.9, 0.5 + 0.4 * result.matched), hits: docs.map((h) => ({ doc: h.doc, score: h.score })) }
}

function answerMeaning(plan: Plan, result: SearchResult): Draft {
  const cons = plan.concepts.find((c) => c.value.kind === 'conservation')
  const codes = plan.codes.length
    ? plan.codes
    : cons && cons.value.kind === 'conservation' && cons.value.codes !== '*'
      ? cons.value.codes
      : []
  if (codes.length) {
    const head = cons?.value.kind === 'conservation' && cons.value.label ? `${cons.value.label} বলতে IUCN রেড লিস্টের ${codes.join(', ')} শ্রেণিকে বোঝায়।` : ''
    const lines = [head, ...codes.map((c) => `• ${conservationDetail(c)}`), '', 'বিস্তারিত: /songrokkhon#iucn'].filter(Boolean)
    return { text: lines.join('\n'), conf: 0.9, hits: [] }
  }
  const stat = result.others.find((h) => h.doc.type === 'static')
  if (stat) {
    return {
      text: [stat.doc.title, '', clip(stat.doc.text, 700), '', `বিস্তারিত: ${stat.doc.href}`].join('\n'),
      conf: 0.75,
      hits: [{ doc: stat.doc, score: stat.score }],
    }
  }
  return { text: helpMenu(), conf: 0.5, hits: [] }
}

function answerSmallTalk(plan: Plan, ctx: ComposeCtx): Draft {
  const name = ctx.aiName || 'রূপসী সহচর'
  if (plan.intent === 'thanks') {
    return { text: 'সবসময়! আর কিছু জানতে চাইলে বলুন — প্রাণী, উদ্ভিদ, স্থান বা সাহিত্য, যেকোনো বিষয়ে।', conf: 1 }
  }
  if (plan.intent === 'bye') {
    return { text: 'ভালো থাকুন! প্রকৃতির কোনো প্রশ্ন মনে এলে আবার আসবেন।', conf: 1 }
  }
  if (plan.intent === 'identity') {
    return {
      text: [
        `আমি ${name} — রূপসী বাংলার স্থানীয় এআই সহচর।`,
        '',
        'আমি সাইটের নিজস্ব তথ্যভাণ্ডার (প্রাণী, উদ্ভিদ, স্থান, সাহিত্য, খবর ও পোস্ট) থেকে খুঁজে উত্তর তৈরি করি।',
        '',
        'যা করতে পারি:',
        '• কোনো প্রজাতির নির্দিষ্ট তথ্য — খাদ্য, বাসস্থান, সংরক্ষণ অবস্থা, কোথায় দেখা যায়',
        '• তালিকা ও গণনা — “সুন্দরবনে কী কী প্রাণী আছে?”, “কতগুলো পাখি?”',
        '• দুটি প্রজাতির তুলনা',
        '• “কবির চোখে” সাহিত্যের অংশ',
        '• ছবির রঙের সাথে মিল থেকে সম্ভাব্য প্রজাতি',
        '',
        'যা করি না: তথ্যভাণ্ডারের বাইরে অনুমান করে উত্তর দেওয়া। কোনো উত্তর না পেলে সেটি সরাসরি বলি, আর চাইলে প্রশ্নটি বিশেষজ্ঞের কাছে পাঠানোর ব্যবস্থা থাকে।',
      ].join('\n'),
      conf: 1,
    }
  }
  const hello = /সালাম|আলাইকুম/.test(plan.norm) ? 'আসসালামু আলাইকুম!' : 'নমস্কার!'
  return {
    text: [
      `${hello} আমি ${name} — রূপসী বাংলার প্রকৃতি-সহকারী।`,
      ...(ctx.intro ? ['', ctx.intro] : []),
      '',
      'জিজ্ঞেস করতে পারেন:',
      '• “দোয়েল কোথায় দেখা যায়?”',
      '• “বাংলাদেশের বিপন্ন প্রজাতি কোনগুলো?”',
      '• “বাঘ ও হাতির মধ্যে পার্থক্য কী?”',
      '• “কবির চোখে কোকিল”',
      '',
      'ছবি দিলে রঙের মিল থেকে সম্ভাব্য প্রজাতি বলার চেষ্টা করি।',
    ].join('\n'),
    conf: 1,
  }
}

/** প্রশ্ন বিশ্লেষণ ও অনুসন্ধানের ফল থেকে পূর্ণ উত্তর */
export function compose(plan: Plan, result: SearchResult, ctx: ComposeCtx): AskResult {
  let d: Draft
  switch (plan.intent) {
    case 'empty':
      d = { text: fallbackText(), conf: 0, missing: 'প্রশ্ন খালি' }
      break
    case 'greeting':
    case 'thanks':
    case 'bye':
    case 'identity':
      d = answerSmallTalk(plan, ctx)
      break
    case 'clarify':
      d = {
        text: plan.rank
          ? 'কোন দলের মধ্যে তুলনা করতে চান—প্রাণী, পাখি, মাছ, গাছ নাকি অন্য কোনো দল? যেমন: “সবচেয়ে বড় পাখি কোনটি?”'
          : [
          'প্রশ্নটির প্রসঙ্গ পাওয়া যায়নি — কোন প্রাণী, উদ্ভিদ বা স্থানের কথা বলছেন?',
          '',
          'নামটি লিখে জিজ্ঞেস করুন — যেমন “দোয়েলের খাদ্য কী?” বা “সুন্দরবনে কী কী প্রাণী আছে?”।',
          'আগের কোনো প্রশ্নের ধারাবাহিকতায় বলতে চাইলে সেই প্রশ্নটি আবার লিখুন।',
        ].join('\n'),
        conf: 0.4,
        missing: 'প্রশ্নে কোনো প্রজাতি বা স্থানের নাম নেই',
      }
      break
    case 'help':
      d = answerHelp(plan, result)
      break
    case 'meaning':
      d = answerMeaning(plan, result)
      break
    case 'compare':
      d = answerCompare(plan, result, ctx)
      break
    case 'literature':
      d = answerLiterature(plan, result, ctx)
      break
    case 'count':
    case 'list':
    case 'overview':
      d = answerNational(plan, result, ctx) ?? answerSet(plan, result, ctx)
      break
    case 'why':
      d = answerWhy(plan, result, ctx)
      break
    case 'about':
    case 'field':
      d = answerSubject(plan, result, ctx)
      break
    case 'news':
      d = answerNews(plan, result, ctx)
      break
    case 'search':
      d = answerNational(plan, result, ctx) ?? answerSearch(plan, result, ctx)
      break
    default:
      d = { text: fallbackText(), conf: 0, missing: 'প্রশ্নের সাথে মিলে এমন কোনো রেকর্ড পাওয়া যায়নি' }
  }
  const low = d.low ?? d.conf < 0.6
  return {
    answer: d.text,
    intent: plan.intent,
    confidence: Math.round(d.conf * 100) / 100,
    lowConfidence: low,
    missingInfo: low ? d.missing || 'যথেষ্ট প্রাসঙ্গিক তথ্য পাওয়া যায়নি' : '',
    hits: d.hits || [],
    followUps: d.follow || [],
    plan,
    result,
  }
}

// ------------------------------------------------------------------
// ছবির রঙের মিল
// ------------------------------------------------------------------

/** ছবির রঙের বিশ্লেষণটি পাঠ্যে রূপ দেয় */
export function describeImage(colors: string[], matches: { species: Species; score: number }[], rivals = 0): string {
  if (!matches.length) {
    return `ছবির প্রধান রং: ${colors.join(', ') || 'শনাক্ত করা যায়নি'}। এই রঙের সাথে মিলে এমন কোনো প্রজাতি পাওয়া যায়নি।`
  }
  const lines = [`ছবির প্রধান রং: ${colors.join(', ')}।`, '', 'রঙের মিলে সম্ভাব্য প্রজাতি:']
  matches.forEach((m, i) => {
    const sci = clean(m.species.scientificName)
    lines.push(`${toBn(i + 1)}. ${m.species.nameBn}${sci && sci !== '—' ? ` (${sci})` : ''} — ${toBn(Math.round(m.score))}% মিল`)
  })
  if (rivals > 3) lines.push('', `একই রকম রঙের প্রজাতি আরও আছে (কাছাকাছি মিল: মোট ${toBn(rivals)}টি) — তাই রঙের মিল দিয়ে নিশ্চিত করা যায় না।`)
  lines.push('', 'রঙের মিল কেবল একটি ইঙ্গিত, নিশ্চিত শনাক্তকরণ নয়। নিশ্চিত হতে ছবিটি “আমি কী দেখলাম?” পাতায় পাঠাতে পারেন।')
  return lines.join('\n')
}

// ------------------------------------------------------------------
// এক ধাপে প্রশ্ন → উত্তর
// ------------------------------------------------------------------

export type AskOpts = Omit<ComposeCtx, 'engine'> & { history?: ChatTurn[] }

function mergeHits(a: Hit[], b: Hit[]): Hit[] {
  const seen = new Set<string>()
  return [...a, ...b].filter((h) => !seen.has(h.doc.id) && !!seen.add(h.doc.id)).sort((x, y) => y.score - x.score)
}

/**
 * প্রশ্ন বিশ্লেষণ → অনুসন্ধান → উত্তর রচনা।
 * `extra` দিলে খবর/পোস্ট/স্থায়ী তথ্য সেই ইনডেক্স থেকে আসে (প্রজাতির ইনডেক্স ক্যাশ করা থাকে)।
 */
export function ask(engine: Engine, query: string, opts: AskOpts = {}): AskResult {
  const { history, ...rest } = opts
  const ctx: ComposeCtx = { engine, ...rest }
  const limit = opts.limit ?? 6
  const plan = engine.analyze(query, history || [])
  const result = engine.search(plan, limit)
  if (ctx.extra) {
    const xr = ctx.extra.search(plan, limit)
    if (plan.intent === 'help' || plan.intent === 'meaning') {
      result.others = xr.others
      result.hits = xr.hits
      result.matched = xr.matched
    } else {
      result.others = mergeHits(result.others, xr.others)
      result.hits = plan.intent === 'search' || plan.intent === 'news' ? mergeHits(result.hits, xr.hits) : [...result.hits, ...xr.hits.filter((h) => !result.hits.some((x) => x.doc.id === h.doc.id))]
      result.matched = Math.max(result.matched, xr.matched)
    }
  }
  return compose(plan, result, ctx)
}
