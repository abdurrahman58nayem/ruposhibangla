import { getRepo } from '@/lib/repo'
import type { Species, Post } from '@/lib/types'
import type { PostQuery } from '@/lib/repo/types'

export type FeedItem =
  | { type: 'post'; key: string; data: Post }
  | { type: 'species'; key: string; data: Species }

export type FeedParams = {
  category?: PostQuery['category']
  kind?: PostQuery['kind']
  group?: PostQuery['group']
  speciesSlug?: string
  authorId?: string
  /** অনুসরণ ফিল্টার — যাদের অনুসরণ করছেন তাদের আইডি */
  followingIds?: string[]
  /** নতুন (সময় অনুযায়ী) বা জনপ্রিয় (পছন্দ অনুযায়ী) */
  sort?: 'new' | 'popular'
  q?: string
  cursor?: string | null
  limit?: number
  withSpecies?: boolean
}

/** জনপ্রিয় সাজানোর সময় কার্সারে অবস্থান (অফসেট) রাখা হয় */
const POP = 'pop:'
/** কমিউনিটি পোস্ট না থাকলে প্রজাতির শাফল করা তালিকার কার্সার */
const SPECIES = 'sp:'
/**
 * ফিডের ইন্টারলিউভ পুল — পুরো টেবিল (৮,৭৫৮ রো) টানলে কোল্ড-ফিলে ~২১ সেকেন্ড
 * (লাইভে মাপা: feed=21573ms, অন্য কোয়েরি সব ≤৭৮৬ms)। ৫০০টি শাফল-পুল ফিড
 * ইন্টারলিউভের জন্য যথেষ্ট এবং পেলোড ~৩০ গুণ ছোট।
 */
const SPECIES_FETCH_LIMIT = 500
/** পুল ক্যাশ — প্রতি ফিলে নয়, প্রতি ৫ মিনিটে একবার রিফ্রেশ */
const POOL_TTL_MS = 300_000
let poolCache: { t: number; all: Species[] } | null = null

async function feedSpeciesPool(repo: ReturnType<typeof getRepo>): Promise<Species[]> {
  if (poolCache && Date.now() - poolCache.t < POOL_TTL_MS) return poolCache.all
  const all = await repo.listSpecies({ limit: SPECIES_FETCH_LIMIT, fields: 'lite' })
  poolCache = { t: Date.now(), all }
  return all
}

/** প্রথম পৃষ্ঠার এলোমেলো ক্রম পরের পৃষ্ঠাগুলোতেও একই রাখতে seed-ভিত্তিক shuffle */
function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const shuffled = [...items]
  let state = seed >>> 0 || 1
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1)
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

function parseSpeciesCursor(cursor: string | null): { seed: number; offset: number } | null {
  const match = cursor?.match(/^sp:([0-9a-z]+):(\d+)$/i)
  if (!match) return null
  const seed = Number.parseInt(match[1], 36)
  const offset = Number.parseInt(match[2], 10)
  return Number.isFinite(seed) && Number.isFinite(offset) ? { seed, offset } : null
}

function randomSeed(): number {
  return (Math.floor(Math.random() * 0x7ffffffe) + 1) >>> 0
}

/**
 * পোস্ট আর প্রজাতির তথ্য একসাথে মিশিয়ে ফিড তৈরি করে — যাতে স্ক্রল করতে করতে
 * প্রাণী/উদ্ভিদের তথ্যও সামনে আসে। কমিউনিটি পোস্ট একেবারেই না থাকলে, একই
 * shuffled species-list ধরে cursor-সহ পরের পৃষ্ঠাগুলো দেওয়া হয়।
 */
export async function buildFeedPage(params: FeedParams = {}): Promise<{ items: FeedItem[]; nextCursor: string | null }> {
  const repo = getRepo()
  const limit = params.limit ?? 12
  const sort = params.sort === 'popular' ? 'popular' : 'new'
  const cursor = params.cursor ?? null
  const mixSpecies =
    params.withSpecies !== false &&
    !params.speciesSlug &&
    !params.authorId &&
    !params.followingIds?.length &&
    !params.category &&
    !params.kind &&
    !params.group &&
    !params.q &&
    sort === 'new'
  const speciesCursor = mixSpecies ? parseSpeciesCursor(cursor) : null

  // জনপ্রিয়: একটি বড় জানালা এনে পছন্দ অনুযায়ী সাজিয়ে কেটে নেওয়া হয়
  const windowLimit = sort === 'popular' ? Math.min(200, Math.max(limit * 4, 48)) : limit
  const offset = sort === 'popular' && cursor?.startsWith(POP) ? Number(cursor.slice(POP.length)) || 0 : 0

  const page = await repo.listPosts({
    status: 'approved',
    category: params.category,
    kind: params.kind,
    group: params.group,
    speciesSlug: params.speciesSlug,
    authorId: params.authorId,
    q: params.q,
    // A species-only cursor is not a post cursor. Start from the latest posts
    // again if a user refreshes or switches back to a community feed.
    cursor: speciesCursor ? null : sort === 'popular' ? null : cursor,
    limit: windowLimit,
  })

  let posts = page.items
  if (params.followingIds?.length) {
    const ids = new Set(params.followingIds)
    posts = posts.filter((p) => !!p.authorId && ids.has(p.authorId))
  }
  if (sort === 'popular') {
    posts = [...posts].sort((a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt))
  }

  let nextCursor: string | null = null
  if (sort === 'popular') {
    const sliced = posts.slice(offset, offset + limit)
    nextCursor = offset + limit < posts.length ? `${POP}${offset + limit}` : null
    posts = sliced
  } else {
    nextCursor = page.nextCursor
  }

  // কমিউনিটি ফিড পুরোপুরি ফাঁকা হলে তথ্যভাণ্ডারই হবে scroll-এর ধারাবাহিক
  // fallback; shuffled order-এর seed cursor-এ থাকে, তাই পৃষ্ঠা বদলালে পুনরাবৃত্তি হয় না।
  if (mixSpecies && posts.length === 0) {
    const all = await feedSpeciesPool(repo)
    const withImages = all.filter((s) => !!s.image)
    const pool = withImages.length ? withImages : all
    const seed = speciesCursor?.seed ?? randomSeed()
    const start = speciesCursor?.offset ?? 0
    const shuffled = shuffleWithSeed(pool, seed)
    const pageSpecies = shuffled.slice(start, start + limit)
    const items: FeedItem[] = pageSpecies.map((species) => ({
      type: 'species',
      key: `s-${species.slug}`,
      data: species,
    }))
    const end = start + pageSpecies.length
    const nextSpeciesCursor = end < shuffled.length ? `${SPECIES}${seed.toString(36)}:${end}` : null
    return { items, nextCursor: nextSpeciesCursor }
  }

  const items: FeedItem[] = []
  let speciesPool: Species[] = []

  if (mixSpecies) {
    const all = await feedSpeciesPool(repo)
    speciesPool = all.filter((s) => !!s.image)
    if (!speciesPool.length) speciesPool = all.slice(0, 40)
    const start = Number((cursor || '0').replace(/\D/g, '').slice(0, 6) || posts.length)
    const step = 4
    let si = start % Math.max(1, speciesPool.length)
    posts.forEach((post, i) => {
      items.push({ type: 'post', key: `p-${post.id}`, data: post })
      if ((i + 1) % step === 0 && speciesPool.length) {
        const species = speciesPool[si % speciesPool.length]
        si += 1
        items.push({ type: 'species', key: `s-${species.slug}-${i}-${si}`, data: species })
      }
    })
  } else {
    posts.forEach((post) => items.push({ type: 'post', key: `p-${post.id}`, data: post }))
  }

  return { items, nextCursor }
}
