import { getRepo } from '@/lib/repo'
import { buildFeedPage } from '@/lib/feed'

/**
 * হোমপেজের ৬টি কোয়েরির স্ন্যাপশট — ৫ মিনিট TTL (ক্রন প্রতি ৫ মিনিটে রিফ্রেশ করে)। উষ্ণ ইনস্ট্যান্সে
 * প্রতি রেন্ডারে ডাটাবেজ ছোঁয় না (TTFB কমে); `/api/health?probe=home`
 * একই পাথ মাপে ফলে প্রোব ক্যাশকেই আসল হোমপেজের মতো উষ্ণ করে।
 */
async function buildHomeData(repo: ReturnType<typeof getRepo>) {
  return Promise.all([
    repo.getSettings(),
    repo.stats(),
    repo.listSpecies({ featured: true, limit: 50 }),
    repo.listNews({ publishedOnly: true, limit: 3 }),
    buildFeedPage({ limit: 12, withSpecies: true }),
    repo.listSpecies({ limit: 200, fields: 'lite' }),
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
