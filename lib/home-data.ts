import { getRepo } from '@/lib/repo'
import { buildFeedPage } from '@/lib/feed'

/**
 * হোমপেজের ৬টি কোয়েরির স্ন্যাপশট — ৫ মিনিট TTL (ক্রন প্রতি ৫ মিনিটে রিফ্রেশ করে)। উষ্ণ ইনস্ট্যান্সে
 * প্রতি রেন্ডারে ডাটাবেজ ছোঁয় না (TTFB কমে); `/api/health?probe=home`
 * একই পাথ মাপে ফলে প্রোব ক্যাশকেই আসল হোমপেজের মতো উষ্ণ করে।
 */
/** প্রতিটি কোয়েরির সময় — কোল্ড-ফিল কোথায় ধীর তা জানতে ডায়াগনস্টিক */
const queryTimings: Record<string, number> = {}
export function homeQueryTimings(): Record<string, number> {
  return { ...queryTimings }
}
function tm<T>(key: string, p: Promise<T>): Promise<T> {
  const t = Date.now()
  return p.then((v) => {
    queryTimings[key] = Date.now() - t
    return v
  })
}

async function buildHomeData(repo: ReturnType<typeof getRepo>) {
  return Promise.all([
    tm('settings', repo.getSettings()),
    tm('stats', repo.stats()),
    tm('featured', repo.listSpecies({ featured: true, limit: 50 })),
    tm('news', repo.listNews({ publishedOnly: true, limit: 3 })),
    tm('feed', buildFeedPage({ limit: 12, withSpecies: true })),
    tm('lite', repo.listSpecies({ limit: 200, fields: 'lite' })),
  ])
}

export type HomeData = Awaited<ReturnType<typeof buildHomeData>>

let homeSnap: { t: number; data: HomeData } | null = null
const HOME_TTL_MS = 300_000

/** হোমপেজের ডেটা (ক্যাশ-হিট হলে কোয়েরি ছাড়াই) */
export async function getHomeData(): Promise<HomeData> {
  if (!homeSnap || Date.now() - homeSnap.t > HOME_TTL_MS) {
    homeSnap = { t: Date.now(), data: await buildHomeData(getRepo()) }
  }
  return homeSnap.data
}

/** ক্যাশের বয়স — ডায়াগনস্টিক */
export function homeCacheInfo(): { ageMs: number; ttlMs: number } | null {
  return homeSnap ? { ageMs: Date.now() - homeSnap.t, ttlMs: HOME_TTL_MS } : null
}
