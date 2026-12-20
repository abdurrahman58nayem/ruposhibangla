import fs from 'node:fs'
import { resolveSpeciesImage, resolveSpeciesMedia } from '@/lib/species-image'
import path from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import type {
  Species, Post, Comment, UserRecord, News, Jeno, SiteSettings, Stats,
  AiQuestion, Notification, SavedItem, Report, Observation, AuditLog, CoverageRow, PasswordReset,
} from '@/lib/types'
import { normalizeCategoryName } from '@/lib/categories'
import { buildCoverageRows } from '@/lib/coverage'
import { iucnInfo, normalizeConservationBn } from '@/lib/utils'
import { DEFAULT_SETTINGS } from '@/data/seed/site-defaults'
import { verifySpeciesRecord } from '@/data/seed/verification'
import type { Repo, SpeciesQuery, PostQuery, PostPage, SpeciesFacet } from './types'
import { pendingSeedSpecies, makeSyncResult } from './seed-sync'
import { toLiteSpecies } from './lite'
import type { SpeciesSyncOptions } from './seed-sync'

type DB = {
  species: Species[]
  posts: Post[]
  comments: Comment[]
  likes: { postId: string; key: string; createdAt: string }[]
  users: UserRecord[]
  follows: { followerKey: string; userId: string; createdAt: string }[]
  news: News[]
  jeno: Jeno[]
  settings: SiteSettings
  /** R2/AI-এর মতো গোপন কী — কখনো ক্লায়েন্টে পাঠানো হয় না */
  secrets: Record<string, string>
  aiQuestions: AiQuestion[]
  notifications: Notification[]
  saves: SavedItem[]
  reports: Report[]
  observations: Observation[]
  auditLogs: AuditLog[]
  blocks: { blockerKey: string; userId: string; createdAt: string }[]
  passwordResets?: PasswordReset[]
}

/** “প্রাণীজগৎ” একটি ছাতা-ক্যাটাগরি — সব প্রাণীকেই বোঝায় */
function groupMatches(s: Species, group?: string): boolean {
  if (!group || group === 'all') return true
  if (group === 'pranijogot') return s.type === 'prani'
  return s.group === group
}

const DATA_DIR = path.join(process.cwd(), '.data')
const DATA_FILE = path.join(DATA_DIR, 'db.json')
/**
 * প্রি-বিল্ডে তৈরি করা ডাটাবেজ (`scripts/gen-db.cjs`) — কোল্ড-স্টার্টে
 * ৬০ এমবি সিড বারেল ইম্পোর্ট না করে সরাসরি ব্রটলি-ডিকম্প্রেস করে পড়া হয়।
 * ফাইলটি বান্ডেলে অন্তর্ভুক্ত থাকে (next.config outputFileTracingIncludes)।
 */
const GENERATED_FILE = path.join(process.cwd(), 'data/generated/db.json.br')

/** সর্বশেষ কোল্ড-লোড কোন পাথ থেকে হয়েছে — /api/health ডায়াগনস্টিকে দেখায় */
let dbSource = 'unset'
export function getDbSource(): string {
  return dbSource
}

const globalAny = globalThis as unknown as { __pb_db?: DB }

function emptyDb(): DB {
  return {
    species: [],
    posts: [],
    comments: [],
    likes: [],
    users: [],
    follows: [],
    news: [],
    jeno: [],
    settings: { ...DEFAULT_SETTINGS },
    secrets: {},
    aiQuestions: [],
    notifications: [],
    saves: [],
    reports: [],
    observations: [],
    auditLogs: [],
    blocks: [],
  }
}

/** সিড থেকে সম্পূর্ণ ডাটাবেজ তৈরি — gen-db.cjs এটি প্রি-বিল্ড আর্টিফ্যাক্ট হিসেবেও ব্যবহার করে */
export async function seedDb(): Promise<DB> {
  const { SPECIES, SEED_POSTS, SEED_USERS, SEED_NEWS } = await import('@/data/seed')
  return {
    species: SPECIES.map((s) => ({ ...s, views: 0 })),
    posts: SEED_POSTS.map((p) => ({ ...p })),
    comments: [
      {
        id: 'cm-1',
        postId: 'post-2',
        name: 'রাহাত হোসেন',
        body: 'খুব সুন্দর ছবি! আমাদের বাগানে প্রতিদিন সকালে দোয়েল দেখি।',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'cm-2',
        postId: 'post-2',
        name: 'নুসরাত জাহান',
        body: 'জাতীয় পাখি সম্পর্কে এত বিস্তারিত তথ্য আগে জানতাম না। ধন্যবাদ।',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'cm-3',
        postId: 'post-4',
        name: 'তানভীর আহমেদ',
        body: 'সুন্দরবনের বাঘ বাঁচাতে হলে আমাদের সচেতনতা বাড়াতেই হবে।',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
      {
        id: 'cm-4',
        postId: 'post-1',
        name: 'মিলন মিয়া',
        body: 'আমাদের গ্রামের এই দৃশ্য — সকালে ঘুম থেকে উঠে দেখি।',
        createdAt: new Date(Date.now() - 172800000).toISOString(),
      },
    ],
    likes: [],
    users: SEED_USERS.map((u) => ({ ...u })),
    follows: [],
    news: SEED_NEWS.map((n) => ({ ...n })),
    jeno: [],
    settings: { ...DEFAULT_SETTINGS },
    secrets: {},
    aiQuestions: [],
    notifications: [],
    saves: [],
    reports: [],
    observations: [],
    auditLogs: [],
    blocks: [],
  }
}

/** পোস্টে লেখকের নাম/@username/নীল-টিক জুড়ে দেয় */
function speciesHref(type?: string, slug?: string): string | undefined {
  if (!slug) return undefined
  if (type === 'udbhid') return `/udbhid/${slug}`
  if (type === 'sthan') return `/sthan/${slug}`
  if (type === 'sahitto') return `/sahitto/${slug}`
  return `/prani/${slug}`
}

function attachAuthors(db: DB, rows: Post[]): Post[] {
  const byId = new Map(db.users.map((u) => [u.id, u]))
  const speciesById = new Map(db.species.map((sp) => [sp.slug, sp]))
  return rows.map((p) => {
    const u = p.authorId ? byId.get(p.authorId) : undefined
    const sp = speciesById.get(p.speciesSlug || '')
    return {
      ...p,
      author: u
        ? { name: u.name, username: u.username, verified: !!u.verified, avatar: u.avatar || '' }
        : { name: p.authorName, verified: false, avatar: '' },
      speciesHref: speciesHref(sp?.type, p.speciesSlug || undefined),
    }
  })
}

async function read(): Promise<DB> {
  if (globalAny.__pb_db) return globalAny.__pb_db
  let db: DB
  try {
    if (fs.existsSync(DATA_FILE)) {
      dbSource = 'data'
      db = migrate(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as DB)
    } else if (fs.existsSync(GENERATED_FILE)) {
      // প্রি-বিল্ড আর্টিফ্যাক্ট — সিড বারেল ইম্পোর্ট ছাড়াই পূর্ণ ডাটাবেজ (~১ সে.)।
      // ইচ্ছাকৃতভাবে write() করা হয় না: সার্ভারলেসে ফাইলসিস্টেম রিড-অনলি (ব্যর্থ হয়),
      // আর স্থানীয়ে প্রথম যেকোনো মিউটেশনই .data তৈরি করে — প্রতি কোল্ড-স্টার্টে
      // ৪০ এমবি পুনরায় লেখার দরকার নেই।
      dbSource = 'generated-br'
      db = JSON.parse(brotliDecompressSync(fs.readFileSync(GENERATED_FILE)).toString('utf8')) as DB
    } else {
      try {
        // বান্ডেলে এমবেড করা কপি (data/seed/db-embedded.gen.ts) — fs-ট্রেস না
        // পৌঁছালেও webpack কোড হিসেবে এনে দেয়, তাই সার্ভারলেসেও নিরাপদ।
        const { DB_B64 } = await import('@/data/seed/db-embedded.gen')
        dbSource = 'embedded'
        db = JSON.parse(brotliDecompressSync(Buffer.from(DB_B64, 'base64')).toString('utf8')) as DB
      } catch {
        dbSource = 'seed'
        db = await seedDb()
        write(db)
      }
    }
  } catch {
    dbSource = 'seed'
    db = await seedDb()
  }
  globalAny.__pb_db = migrate(db)
  return globalAny.__pb_db
}

/** পুরোনো .data/db.json-এ নতুন কালেকশন না থাকলে যোগ করে নেয় */
function migrate(db: DB): DB {
  db.species = (db.species || []).map((s) =>
    verifySpeciesRecord({
      ...s,
      image: resolveSpeciesImage(s.slug, s.image),
      media: resolveSpeciesMedia(s.slug, s.media),
    }),
  )
  db.posts ||= []
  db.comments ||= []
  db.likes ||= []
  db.users ||= []
  db.follows ||= []
  db.news ||= []
  db.jeno ||= []
  db.aiQuestions ||= []
  db.notifications ||= []
  db.saves ||= []
  db.reports ||= []
  db.observations ||= []
  db.auditLogs ||= []
  db.blocks ||= []
  db.passwordResets ||= []
  db.settings = { ...DEFAULT_SETTINGS, ...(db.settings || {}) }
  db.secrets = { ...(db.secrets || {}) }
  return db
}

/**
 * ডেটা লেখা — কম্প্যাক্ট JSON (ইন্ডেন্টেশন ছাড়া) + অ্যাটমিক রিপ্লেস।
 *
 * কেন: ১৪০০+ রেকর্ডের ফাইলে প্রতিটি লাইক/মন্তব্যে পুরো ফাইল লেখা হয়; ইন্ডেন্ট-সহ
 * ১৮MB+ লেখা ধীর ছিল এবং লেখার মাঝপথে প্রসেস মরে গেলে db.json অর্ধেক লেখা হয়ে
 * নষ্ট হওয়ার ঝুঁকি ছিল। এখন টেম্প ফাইলে লিখে `rename` করা হয় (একই ডিস্কে অ্যাটমিক)।
 */
/** ভিউ-কাউন্টার কয়েক সেকেন্ড পরপর একবার ফাইলে লেখা হয় (ডিবাউন্স) */
const VIEWS_FLUSH_MS = 5000
let viewsFlushTimer: ReturnType<typeof setTimeout> | null = null
let viewsExitHooked = false

function flushViewsNow() {
  if (!viewsFlushTimer) return
  clearTimeout(viewsFlushTimer)
  viewsFlushTimer = null
  if (!globalAny.__pb_db) return
  try {
    write(globalAny.__pb_db)
  } catch {
    /* ignore */
  }
}

function scheduleViewsFlush() {
  if (!viewsExitHooked) {
    viewsExitHooked = true
    // স্বাভাবিক শাটডাউনে বাকি ভিউগুলো লিখে রাখে (সিঙ্ক I/O, তাই exit হ্যান্ডলারে নিরাপদ)
    process.once('exit', flushViewsNow)
  }
  if (viewsFlushTimer) return
  viewsFlushTimer = setTimeout(() => {
    viewsFlushTimer = null
    flushPendingViews()
  }, VIEWS_FLUSH_MS)
  viewsFlushTimer.unref?.()
}

function flushPendingViews() {
  if (!globalAny.__pb_db) return
  try {
    write(globalAny.__pb_db)
  } catch {
    /* ignore */
  }
}

function write(db: DB) {
  globalAny.__pb_db = db
  const tmp = `${DATA_FILE}.tmp`
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(db), 'utf8')
    fs.renameSync(tmp, DATA_FILE)
  } catch {
    /* read-only fs (e.g. serverless) — keep in memory */
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* ignore */
    }
  }
}

function cleanBn(str: string): string {
  return str
    .normalize('NFC')
    .replace(/\u09af\u09bc/g, 'য়')
    .replace(/\u09df/g, 'য়')
    .replace(/\u09a1\u09bc/g, 'ড়')
    .replace(/\u09dd/g, 'ড়')
    .replace(/\u09a2\u09bc/g, 'ঢ়')
    .replace(/\u09de/g, 'ঢ়')
    .replace(/স্তন্যপায়ী|স্তনপায়ী|স্তন্যপায়ী|স্তনপায়ী/g, 'স্তন্যপায়ী')
    .replace(/পাখী/g, 'পাখি')
    .toLowerCase()
}

function matchesSpecies(s: Species, q: string): boolean {
  const needle = q.trim()
  if (!needle) return true
  const normNeedle = cleanBn(needle)
  const iucn = iucnInfo(s.conservation)
  const isCetacean = s.taxonomy?.order === 'Cetacea' || /তিমি|শুশুক|ডলফিন/.test(s.nameBn)
  const isBat = s.taxonomy?.order === 'Chiroptera' || /বাদুড়|বাদুড়/.test(s.nameBn)
  const hay = [
    s.nameBn, s.nameEn, s.scientificName, s.category, normalizeCategoryName(s.category, s.group),
    s.summary, s.habitat, s.description || '', s.identification || '',
    s.conservation, iucn.en, iucn.meaning, s.conservationBn || '',
    (s.otherNames || []).join(' '), (s.synonyms || []).join(' '), s.group || '',
    (s.poetViews || []).map((p) => `${p.poet} ${p.work || ''} ${p.note}`).join(' '),
    isCetacean ? 'তিমি শুশুক ডলফিন whale dolphin cetacea সামুদ্রিক স্তন্যপায়ী' : '',
    isBat ? 'বাদুড় bat chiroptera উড়ন্ত স্তন্যপায়ী' : '',
  ]
    .join(' ')
  const normHay = cleanBn(hay)
  return normNeedle.split(/\s+/).every((t) => normHay.includes(t))
}

function sortPostsDesc(posts: Post[]) {
  return [...posts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
}

/** Single source of truth for species list/count/facet filters (json repo). */
function speciesPasses(s: Species, q: SpeciesQuery): boolean {
  if (q.type && q.type !== 'all' && s.type !== q.type) return false
  if (!groupMatches(s, q.group)) return false
  if (q.category && q.category !== 'all') {
    // `cat=vegetables,crops` — any segment matches (multi-category chips).
    const targets = q.category.split(',').map((c) => normalizeCategoryName(c.trim())).filter(Boolean)
    const itemCat = normalizeCategoryName(s.category, s.group)
    if (!targets.some((target) => itemCat === target || s.category === target)) return false
  }
  if (q.conservation && q.conservation !== 'all' && s.conservation !== q.conservation) return false
  if (q.dataStatus === 'unverified') {
    if ((s.dataStatus || 'partial') === 'verified') return false
  } else if (q.dataStatus && q.dataStatus !== 'all' && (s.dataStatus || 'partial') !== q.dataStatus) {
    return false
  }
  if (q.featured && !s.featured) return false
  if (q.hasVideo && !(s.media || []).some((m) => m.kind === 'video' && m.url)) return false
  if (q.q && !matchesSpecies(s, q.q)) return false
  return true
}

/** Single source of truth for post list/count filters (json repo). */
function postPasses(p: Post, q: PostQuery): boolean {
  const status = q.status || 'approved'
  if (status !== 'all' && p.status !== status) return false
  if (q.category && q.category !== 'all' && p.category !== q.category) return false
  if (q.kind && q.kind !== 'all' && p.kind !== q.kind) return false
  if (q.speciesSlug && p.speciesSlug !== q.speciesSlug) return false
  if (q.authorId && p.authorId !== q.authorId) return false
  if (q.authorKey && p.authorKey !== q.authorKey) return false
  if (q.group && q.group !== 'all' && p.group !== q.group) return false
  if (q.q) {
    const hay = [p.title, p.body, p.authorName, (p.tags || []).join(' '), p.location].join(' ').toLowerCase()
    if (!q.q.toLowerCase().split(/\s+/).every((t) => hay.includes(t))) return false
  }
  return true
}

export const jsonRepo: Repo = {
  kind: 'json',

  async init() {
    await read()
  },

  // ---------- species ----------
  async listSpecies(q: SpeciesQuery): Promise<Species[]> {
    const db = await read()
    let rows = db.species.filter((s) => speciesPasses(s, q))
    rows = [...rows].sort((a, b) => {
      if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1
      return a.nameBn.localeCompare(b.nameBn, 'bn') || a.slug.localeCompare(b.slug)
    })
    if (q.offset) rows = rows.slice(q.offset)
    if (q.limit) rows = rows.slice(0, q.limit)
    return q.fields === 'lite' ? rows.map(toLiteSpecies) : rows
  },

  async countSpecies(q: SpeciesQuery): Promise<number> {
    return (await read()).species.filter((s) => speciesPasses(s, q)).length
  },

  async countSpeciesFacets(q: SpeciesQuery): Promise<SpeciesFacet[]> {
    const map = new Map<string, SpeciesFacet>()
    for (const s of (await read()).species) {
      if (!speciesPasses(s, q)) continue
      const dataStatus = s.dataStatus || 'partial'
      const key = `${s.type}|${s.conservation}|${dataStatus}`
      const bucket = map.get(key)
      if (bucket) bucket.count += 1
      else map.set(key, { type: s.type, conservation: s.conservation, dataStatus, count: 1 })
    }
    return [...map.values()]
  },

  async getSpecies(slug) {
    return (await read()).species.find((s) => s.slug === slug) || null
  },

  async upsertSpecies(s) {
    const db = await read()
    const i = db.species.findIndex((x) => x.slug === s.slug)
    const next: Species = { ...s, updatedAt: new Date().toISOString() }
    if (i >= 0) db.species[i] = { ...db.species[i], ...next }
    else db.species.push({ ...next, createdAt: next.createdAt || new Date().toISOString() })
    write(db)
    return next
  },

  async setSpeciesMedia(slug, media) {
    const db = await read()
    const i = db.species.findIndex((x) => x.slug === slug)
    if (i < 0) return null
    db.species[i] = { ...db.species[i], media: media || [], updatedAt: new Date().toISOString() }
    write(db)
    return db.species[i]
  },

  async deleteSpecies(slug) {
    const db = await read()
    db.species = db.species.filter((s) => s.slug !== slug)
    write(db)
  },

  async bumpSpeciesViews(slug) {
    const db = await read()
    const s = db.species.find((x) => x.slug === slug)
    if (s) {
      s.views = (s.views || 0) + 1
      // আগে প্রতিটি পাতা-ভিউতে পুরো db.json (~২২ MB) লেখা হতো — প্রতি ভিউতে
      // ~১০০+ ms সিঙ্ক ব্লকিং I/O (একটি পাতায় ৪টি সম্পর্কিত লিংক প্রিফেচ করলেই
      // ৪ বার)। এখন কাউন্টার মেমোরিতে বাড়ে এবং কয়েক সেকেন্ড পরপর একবার লেখা হয়।
      scheduleViewsFlush()
    }
  },

  async listCategories(type) {
    const db = await read()
    const map = new Map<string, number>()
    db.species
      .filter((s) => !type || s.type === type)
      .forEach((s) => {
        const cat = normalizeCategoryName(s.category, s.group)
        map.set(cat, (map.get(cat) || 0) + 1)
      })
    return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
  },

  // ---------- posts ----------
  async listPosts(q: PostQuery): Promise<PostPage> {
    const db = await read()
    let rows = db.posts.filter((p) => postPasses(p, q))
    rows = sortPostsDesc(rows)
    const limit = q.limit ?? 12
    let start = 0
    if (q.cursor) {
      const idx = rows.findIndex((p) => p.id === q.cursor)
      start = idx >= 0 ? idx + 1 : 0
    }
    const items = attachAuthors(db, rows.slice(start, start + limit))
    const nextCursor = start + limit < rows.length ? items[items.length - 1]?.id ?? null : null
    return { items, nextCursor }
  },

  async countPosts(q: PostQuery): Promise<number> {
    return (await read()).posts.filter((p) => postPasses(p, q)).length
  },

  async getPost(id) {
    const db = await read()
    const p = db.posts.find((x) => x.id === id)
    return p ? attachAuthors(db, [p])[0] : null
  },

  async createPost(p) {
    const db = await read()
    db.posts.push(p)
    write(db)
    return p
  },

  async updatePost(id, patch) {
    const db = await read()
    const i = db.posts.findIndex((p) => p.id === id)
    if (i < 0) return null
    db.posts[i] = { ...db.posts[i], ...patch }
    write(db)
    return db.posts[i]
  },

  async deletePost(id) {
    const db = await read()
    db.posts = db.posts.filter((p) => p.id !== id)
    db.comments = db.comments.filter((c) => c.postId !== id)
    db.likes = db.likes.filter((l) => l.postId !== id)
    write(db)
  },

  async toggleLike(postId, key) {
    const db = await read()
    const i = db.likes.findIndex((l) => l.postId === postId && l.key === key)
    const post = db.posts.find((p) => p.id === postId)
    let liked = false
    if (i >= 0) {
      db.likes.splice(i, 1)
      if (post) post.likes = Math.max(0, post.likes - 1)
    } else {
      db.likes.push({ postId, key, createdAt: new Date().toISOString() })
      if (post) post.likes = post.likes + 1
      liked = true
    }
    write(db)
    return { liked, likes: post?.likes ?? 0 }
  },

  async hasLiked(postId, key) {
    return (await read()).likes.some((l) => l.postId === postId && l.key === key)
  },

  async listComments(postId) {
    return (await read())
      .comments.filter((c) => c.postId === postId)
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  },

  async addComment(c) {
    const db = await read()
    db.comments.push(c)
    const post = db.posts.find((p) => p.id === c.postId)
    if (post) post.comments += 1
    write(db)
    return c
  },

  async updateComment(id, patch) {
    const db = await read()
    const c = db.comments.find((x) => x.id === id)
    if (!c) return null
    Object.assign(c, patch)
    write(db)
    return c
  },

  async deleteComment(id) {
    const db = await read()
    const c = db.comments.find((x) => x.id === id)
    db.comments = db.comments.filter((x) => x.id !== id)
    if (c) {
      const post = db.posts.find((p) => p.id === c.postId)
      if (post) post.comments = Math.max(0, post.comments - 1)
    }
    write(db)
  },

  // ---------- users ----------
  async createUser(u) {
    const db = await read()
    db.users.push(u)
    write(db)
    return u
  },
  async getUserByUsername(username) {
    const u = username.trim().toLowerCase()
    return (await read()).users.find((x) => x.username.toLowerCase() === u) || null
  },
  async getUserById(id) {
    return (await read()).users.find((x) => x.id === id) || null
  },
  async getUserByEmail(email) {
    const e = email.trim().toLowerCase()
    return (await read()).users.find((x) => (x.email || '').toLowerCase() === e) || null
  },
  async listUsers() {
    return [...(await read()).users].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async updateUser(id, patch) {
    const db = await read()
    const i = db.users.findIndex((u) => u.id === id)
    if (i < 0) return null
    db.users[i] = { ...db.users[i], ...patch }
    write(db)
    return db.users[i]
  },
  async deleteUser(id) {
    const db = await read()
    db.users = db.users.filter((u) => u.id !== id)
    db.follows = db.follows.filter((f) => f.userId !== id)
    db.passwordResets = (db.passwordResets || []).filter((r) => r.userId !== id)
    write(db)
  },

  // ---------- password reset ----------
  async createPasswordReset(r) {
    const db = await read()
    db.passwordResets ||= []
    db.passwordResets.push(r)
    write(db)
  },
  async getPasswordResetByHash(tokenHash) {
    return ((await read()).passwordResets || []).find((r) => r.tokenHash === tokenHash) || null
  },
  async consumePasswordReset(id) {
    const db = await read()
    const r = (db.passwordResets || []).find((x) => x.id === id)
    if (!r || r.usedAt) return false
    r.usedAt = new Date().toISOString()
    write(db)
    return true
  },
  async deletePasswordResetsForUser(userId) {
    const db = await read()
    db.passwordResets = (db.passwordResets || []).filter((r) => r.userId !== userId)
    write(db)
  },

  // ---------- follows ----------
  async toggleFollow(followerKey, userId) {
    const db = await read()
    const i = db.follows.findIndex((f) => f.followerKey === followerKey && f.userId === userId)
    let following = false
    if (i >= 0) db.follows.splice(i, 1)
    else {
      db.follows.push({ followerKey, userId, createdAt: new Date().toISOString() })
      following = true
    }
    const user = db.users.find((u) => u.id === userId)
    if (user) user.followers = db.follows.filter((f) => f.userId === userId).length
    // যে অনুসরণ করছে সে ব্যবহারকারী হলে তার “অনুসরণ” সংখ্যাও হালনাগাদ
    const me = db.users.find((u) => u.id === followerKey)
    if (me) me.following = db.follows.filter((f) => f.followerKey === followerKey).length
    write(db)
    return following
  },
  async isFollowing(followerKey, userId) {
    return (await read()).follows.some((f) => f.followerKey === followerKey && f.userId === userId)
  },
  async followingIds(followerKey) {
    return (await read())
      .follows.filter((f) => f.followerKey === followerKey)
      .map((f) => f.userId)
  },

  // ---------- news ----------
  async listNews(opts) {
    let rows = [...(await read()).news].sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1
      return +new Date(b.createdAt) - +new Date(a.createdAt)
    })
    if (opts?.publishedOnly) rows = rows.filter((n) => n.published)
    if (opts?.limit) rows = rows.slice(0, opts.limit)
    return rows
  },
  async getNews(slug) {
    return (await read()).news.find((n) => n.slug === slug) || null
  },
  async upsertNews(n) {
    const db = await read()
    const i = db.news.findIndex((x) => x.slug === n.slug)
    if (i >= 0) db.news[i] = { ...db.news[i], ...n }
    else db.news.push(n)
    write(db)
    return n
  },
  async deleteNews(id) {
    const db = await read()
    db.news = db.news.filter((n) => n.id !== id)
    write(db)
  },

  // ---------- jeno ----------
  async listJeno() {
    return [...(await read()).jeno].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async createJeno(j) {
    const db = await read()
    db.jeno.push(j)
    write(db)
    return j
  },
  async updateJeno(id, patch) {
    const db = await read()
    const i = db.jeno.findIndex((j) => j.id === id)
    if (i < 0) return null
    db.jeno[i] = { ...db.jeno[i], ...patch }
    write(db)
    return db.jeno[i]
  },
  async deleteJeno(id) {
    const db = await read()
    db.jeno = db.jeno.filter((j) => j.id !== id)
    write(db)
  },

  // ---------- settings ----------
  async getSettings() {
    return { ...DEFAULT_SETTINGS, ...(await read()).settings }
  },
  async saveSettings(s) {
    const db = await read()
    db.settings = s
    write(db)
  },
  async getSecret(name) {
    return (await read()).secrets?.[name] || ''
  },
  async setSecret(name, value) {
    const db = await read()
    db.secrets = db.secrets || {}
    if (value) db.secrets[name] = value
    else delete db.secrets[name]
    write(db)
  },

  // ---------- coverage ----------
  async coverage(): Promise<CoverageRow[]> {
    // ছাতা-ক্যাটাগরি (প্রাণীজগৎ) আলাদা রো-তে থাকে, কিন্তু মোটে গোনা হয় না — lib/coverage.ts দেখুন
    return buildCoverageRows((await read()).species)
  },

  // ---------- save ----------
  async toggleSave(item) {
    const db = await read()
    const i = db.saves.findIndex((x) => x.userKey === item.userKey && x.targetType === item.targetType && x.targetId === item.targetId)
    if (i >= 0) {
      db.saves.splice(i, 1)
      write(db)
      return false
    }
    db.saves.push(item)
    write(db)
    return true
  },
  async listSaves(userKey) {
    return (await read()).saves.filter((s) => s.userKey === userKey).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },

  // ---------- report ----------
  async createReport(r) {
    const db = await read()
    db.reports.push(r)
    write(db)
    return r
  },
  async listReports() {
    return [...(await read()).reports].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async updateReport(id, patch) {
    const db = await read()
    const i = db.reports.findIndex((r) => r.id === id)
    if (i < 0) return null
    db.reports[i] = { ...db.reports[i], ...patch }
    write(db)
    return db.reports[i]
  },

  // ---------- observation ----------
  async createObservation(o) {
    const db = await read()
    db.observations.push(o)
    write(db)
    return o
  },
  async listObservations(opts = {}) {
    let rows = [...(await read()).observations]
    if (opts.status && opts.status !== 'all') rows = rows.filter((o) => o.status === opts.status)
    if (opts.userKey) rows = rows.filter((o) => o.authorKey === opts.userKey)
    if (opts.speciesSlug) rows = rows.filter((o) => o.speciesSlug === opts.speciesSlug)
    rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    return opts.limit ? rows.slice(0, opts.limit) : rows
  },
  async updateObservation(id, patch) {
    const db = await read()
    const i = db.observations.findIndex((o) => o.id === id)
    if (i < 0) return null
    db.observations[i] = { ...db.observations[i], ...patch }
    write(db)
    return db.observations[i]
  },

  // ---------- notification ----------
  async addNotification(n) {
    const db = await read()
    db.notifications.push(n)
    write(db)
    return n
  },
  async listNotifications(userKey) {
    return (await read()).notifications.filter((n) => n.userKey === userKey).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 50)
  },
  async markNotificationsRead(userKey) {
    const db = await read()
    db.notifications.forEach((n) => {
      if (n.userKey === userKey) n.read = true
    })
    write(db)
  },

  // ---------- AI questions ----------
  async createAiQuestion(q) {
    const db = await read()
    db.aiQuestions.push(q)
    write(db)
    return q
  },
  async listAiQuestions(opts = {}) {
    let rows = [...(await read()).aiQuestions]
    if (opts.status && opts.status !== 'all') rows = rows.filter((q) => q.status === opts.status)
    if (opts.userKey) rows = rows.filter((q) => q.userKey === opts.userKey)
    return rows.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  },
  async getAiQuestion(id) {
    return (await read()).aiQuestions.find((q) => q.id === id) || null
  },
  async getAiQuestionByCode(code) {
    return (await read()).aiQuestions.find((q) => q.trackCode === code) || null
  },
  async updateAiQuestion(id, patch) {
    const db = await read()
    const i = db.aiQuestions.findIndex((q) => q.id === id)
    if (i < 0) return null
    db.aiQuestions[i] = { ...db.aiQuestions[i], ...patch }
    write(db)
    if (patch.answer && db.aiQuestions[i].userKey) {
      db.notifications.push({
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userKey: db.aiQuestions[i].userKey,
        type: 'ai_answer',
        title: 'আপনার প্রশ্নের উত্তর পাওয়া গেছে',
        body: String(patch.answer).slice(0, 120),
        url: `/ai/q/${db.aiQuestions[i].trackCode}`,
        read: false,
        createdAt: new Date().toISOString(),
      })
    }
    write(db)
    return db.aiQuestions[i]
  },

  // ---------- audit ----------
  async addAudit(log) {
    const db = await read()
    db.auditLogs.push(log)
    if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(-500)
    write(db)
  },
  async listAudit(limit = 100) {
    return [...(await read()).auditLogs].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, limit)
  },

  // ---------- block ----------
  async toggleBlock(blockerKey, userId) {
    const db = await read()
    const i = db.blocks.findIndex((b) => b.blockerKey === blockerKey && b.userId === userId)
    if (i >= 0) {
      db.blocks.splice(i, 1)
      write(db)
      return false
    }
    db.blocks.push({ blockerKey, userId, createdAt: new Date().toISOString() })
    write(db)
    return true
  },
  async blockedIds(blockerKey) {
    return (await read()).blocks.filter((b) => b.blockerKey === blockerKey).map((b) => b.userId)
  },

  // ---------- stats / search ----------
  async stats(): Promise<Stats> {
    const db = await read()
    return {
      species: db.species.length,
      birds: db.species.filter((s) => s.category === 'পাখি').length,
      animals: db.species.filter((s) => s.type === 'prani' && s.category !== 'পাখি').length,
      plants: db.species.filter((s) => s.type === 'udbhid').length,
      places: db.species.filter((s) => s.type === 'sthan').length,
      literature: db.species.filter((s) => s.type === 'sahitto').length,
      verifiedSpecies: db.species.filter((s) => (s.dataStatus || 'partial') === 'verified').length,
      partialSpecies: db.species.filter((s) => (s.dataStatus || 'partial') !== 'verified').length,
      posts: db.posts.filter((p) => p.status === 'approved').length,
      photos: db.posts.filter((p) => p.kind === 'photo' && p.status === 'approved').length,
      videos: db.posts.filter((p) => p.kind === 'video' && p.status === 'approved').length,
      users: db.users.length,
      partners: db.users.filter((u) => u.verified).length,
      reels: db.posts.filter((p) => p.kind === 'reel' && p.status === 'approved').length,
      pending: db.posts.filter((p) => p.status === 'pending').length,
      aiPending: (db.aiQuestions || []).filter((q) => q.status !== 'answered' && q.status !== 'resolved').length,
      reports: (db.reports || []).filter((r) => r.status === 'new').length,
      observations: (db.observations || []).length,
    }
  },

  async search(q) {
    const db = await read()
    const needle = q.trim().toLowerCase()
    if (!needle) return { species: [], posts: [], news: [] }
    const species = db.species.filter((s) => matchesSpecies(s, needle)).slice(0, 12)
    const posts = db.posts
      .filter((p) => p.status === 'approved')
      .filter((p) =>
        [p.title, p.body, p.authorName, (p.tags || []).join(' ')].join(' ').toLowerCase().includes(needle),
      )
      .slice(0, 12)
    const news = db.news
      .filter((n) => n.published)
      .filter((n) => [n.title, n.excerpt, n.body].join(' ').toLowerCase().includes(needle))
      .slice(0, 6)
    return { species, posts, news }
  },

  async reseed() {
    write(await seedDb())
  },

  /**
   * সিড থেকে অনুপস্থিত প্রজাতি যোগ করা (লোকাল JSON স্টোর)।
   * কোনো রেকর্ড মুছে ফেলা হয় না; বিদ্যমান রেকর্ড অক্ষত থাকে
   * (`overwrite: true` দিলে কেবল রিফ্রেশ হয়)।
   */
  async syncSpecies(opts: SpeciesSyncOptions = {}) {
    const db = await read()
    const before = db.species.length
    const { toAdd, toUpdate } = await pendingSeedSpecies(
      db.species.map((s) => s.slug),
      !!opts.overwrite,
    )

    if (opts.dryRun) return await makeSyncResult({ before, toAdd, toUpdate, dryRun: true })

    try {
      for (const s of toAdd) db.species.push({ ...s, views: 0 })
      for (const s of toUpdate) {
        const i = db.species.findIndex((x) => x.slug === s.slug)
        if (i < 0) continue
        const views = db.species[i].views || 0
        db.species[i] = { ...db.species[i], ...s, views }
      }
      write(db)
      return await makeSyncResult({ before, toAdd, toUpdate })
    } catch (e: any) {
      return await makeSyncResult({ before, toAdd, toUpdate, error: e?.message || 'সিঙ্ক ব্যর্থ' })
    }
  },
}
