/**
 * Full-record index, cached for five minutes per repository instance. A single build
 * is shared by concurrent requests. News/posts/settings are intentionally not cached
 * here. This is a per-process cache, not an external service or a training database.
 *
 * কোল্ড-পাথ নিরাপত্তা (HTTP 504 ফিক্স): প্রথম বিল্ড সবসময় প্রি-বিল্ড `.br`
 * আর্টিফ্যাক্ট থেকে — কোনো নেটওয়ার্ক নেই (~০.৯ সে.)। DB থেকে সত্য-রিফ্রেশ
 * ব্যাকগ্রাউন্ডে চলে, প্রতি ব্যাচে টাইমআউটসহ — নিয়ন-কোয়েরি অসীম-হ্যাঙ্গ করলেও
 * কোনো রিকোয়েস্ট আটকে থাকে না (আগে: সিলিয়েন্ট ২০ এমবি বিল্ড ৬০সে ছাড়ায় 504)।
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import type { Repo } from '@/lib/repo'
import type { Species } from '@/lib/types'
import { Engine } from './engine'
import { buildSpeciesDocs } from './index'
import type { Doc } from './types'

export type CorpusSource = 'seed-br' | 'db'

export type Corpus = {
  docs: Doc[]
  engine: Engine
  species: Species[]
  builtAt: number
  /** কোন উৎস থেকে বানানো হয়েছে */
  source: CorpusSource
  /** দ্রুত বিল্ডের সময় (ms) */
  buildMs: number
}

export const CORPUS_TTL_MS = 5 * 60 * 1000
const PAGE_SIZE = 1000
/** DB-রিফ্রেশের সামগ্রিক সময়সীমা — এর বেশি হলে বাতিল, আগের ক্যাশই থাকে */
const DB_REFRESH_TIMEOUT_MS = 25_000

const GENERATED_BR = path.join(process.cwd(), 'data/generated/db.json.br')

type Slot = {
  cache?: Corpus
  inflight?: Promise<Corpus>
  refresh?: Promise<void>
  generation?: number
}
let slots = new WeakMap<Repo, Slot>()

/** An invalidated, in-flight build may finish for its caller, but cannot repopulate the new cache. */
export function invalidateCorpus(repo?: Repo): void {
  if (repo) slots.delete(repo)
  else slots = new WeakMap<Repo, Slot>()
}

/** প্রি-বিল্ড আর্টিফ্যাক্ট থেকে সিড-প্রজাতি — নেটওয়ার্কহীন, ~০.৯ সে. */
function loadSeedSpecies(): Species[] | null {
  try {
    // পরীক্ষায় সবসময় আইসোলেটেড রিপো-পাথ (ডিফল্ট লোডার লোকাল `.br` পড়বে না)
    if (process.env.VITEST) return null
    if (!fs.existsSync(GENERATED_BR)) return null
    const db = JSON.parse(
      zlib.brotliDecompressSync(fs.readFileSync(GENERATED_BR)).toString('utf8'),
    ) as { species?: Species[] }
    return Array.isArray(db.species) && db.species.length ? db.species : null
  } catch {
    return null
  }
}

/**
 * Pagination avoids silently cutting counts at the repository's 10,000-row default.
 * প্রথম পৃষ্ঠা ধারাবাহিক, তারপর প্রতি রাউন্ডে বাকি ৯টি সমান্তরালে — দেয়াল-সময়
 * দুই রাউন্ড-ট্রিপ। পুরো বিল্ড `timeoutMs`-এ সীমাবদ্ধ (হ্যাঙ্গ → null)。
 */
async function fetchDbSpecies(repo: Repo, timeoutMs: number): Promise<Species[] | null> {
  const work = (async () => {
    const species: Species[] = []
    let offset = 0
    for (;;) {
      const batch = await repo.listSpecies({ fields: 'full', limit: PAGE_SIZE, offset })
      species.push(...batch)
      if (batch.length < PAGE_SIZE) break
      const wave = Array.from({ length: 9 }, (_, i) => offset + PAGE_SIZE * (i + 1))
      const batches = await Promise.all(
        wave.map((o) => repo.listSpecies({ fields: 'full', limit: PAGE_SIZE, offset: o })),
      )
      for (const b of batches) species.push(...b)
      if (batches[batches.length - 1].length < PAGE_SIZE) break
      offset += PAGE_SIZE * 10
    }
    return species
  })()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      work,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function buildCorpus(species: Species[], source: CorpusSource, buildMs: number): Corpus {
  const docs = buildSpeciesDocs(species)
  return { docs, engine: new Engine(docs), species, builtAt: Date.now(), source, buildMs }
}

/** DB সত্য দিয়ে ক্যাশ প্রতিস্থাপন — সবসময় একটিই রিফ্রেশ চলতে পারে, টাইমআউটসহ */
function scheduleDbRefresh(current: Slot, repo: Repo): void {
  if (current.refresh) return
  const generation = current.generation
  const t0 = Date.now()
  current.refresh = (async () => {
    try {
      const species = await fetchDbSpecies(repo, DB_REFRESH_TIMEOUT_MS)
      if (!species) return
      // ইনভ্যালিডেট বা নতুন বিল্ড এলে পুরনো রিফ্রেশ ক্যাশ স্পর্শ করবে না
      if (slots.get(repo) !== current || current.generation !== generation) return
      current.cache = buildCorpus(species, 'db', Date.now() - t0)
    } catch {
      // ব্যর্থ হলে সিড-সংস্করণই থাকে; পরের TTL-পুনর্নির্মাণে আবার চেষ্টা হবে
    } finally {
      current.refresh = undefined
    }
  })()
}

export type GetCorpusOptions = {
  /** পরীক্ষায় সিড-লোডার বাদ দিতে (ডিফল্ট: প্রি-বিল্ড `.br`) */
  seedLoader?: () => Species[] | null
  /** ব্যাকগ্রাউন্ড DB-রিফ্রেশ বন্ধ (পরীক্ষায়) */
  refresh?: boolean
}

export async function getCorpus(
  repo: Repo,
  ttlMs = CORPUS_TTL_MS,
  opts: GetCorpusOptions = {},
): Promise<Corpus> {
  let slot = slots.get(repo)
  if (!slot) {
    slot = { generation: 0 }
    slots.set(repo, slot)
  }
  if (slot.cache && Date.now() - slot.cache.builtAt < ttlMs) return slot.cache
  if (slot.inflight) return slot.inflight
  const current = slot
  const seedLoader = opts.seedLoader ?? loadSeedSpecies
  const allowRefresh = opts.refresh !== false
  current.inflight = (async () => {
    const t0 = Date.now()
    const seed = seedLoader()
    let fresh: Corpus
    if (seed) {
      fresh = buildCorpus(seed, 'seed-br', Date.now() - t0)
      current.cache = fresh
      current.generation = (current.generation ?? 0) + 1
      if (allowRefresh) scheduleDbRefresh(current, repo)
      return fresh
    }
    // সিড-আর্টিফ্যাক্ট নেই (যেমন নতুন ক্লোনে প্রি-বিল্ড ছাড়া) — ডাব থেকেই, টাইমআউটসহ
    const species = (await fetchDbSpecies(repo, DB_REFRESH_TIMEOUT_MS)) ?? []
    fresh = buildCorpus(species, 'db', Date.now() - t0)
    current.cache = fresh
    current.generation = (current.generation ?? 0) + 1
    return fresh
  })()
  try {
    return await current.inflight
  } finally {
    current.inflight = undefined
  }
}
