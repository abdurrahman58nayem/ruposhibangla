import { SEED_IMAGE_FALLBACK, SEED_MEDIA_FALLBACK } from '@/data/seed/species-fallback.gen'
import type { SpeciesMedia } from '@/lib/types'

// Deployed databases may predate the bundled images. Resolve at read time;
// never reseed (which deletes user content) just to pick up a new photograph.
//
// ম্যাপগুলো জেনারেটেড ফাইল থেকে আসে (`scripts/gen-species-fallbacks.cjs`) — পুরো
// `@/data/seed` বারেল নয়। বারেল স্থিরভাবে ইম্পোর্ট করলে প্রতিটি রুটের কোল্ড-স্টার্টে
// ~৬০ এমবি JS পার্স হতে হয়; জেনারেটেড ম্যাপ কয়েক সেকেন্ডের বদলে মিলিসেকেন্ডে লোড হয়।
export function resolveSpeciesImage(slug: string, image?: string | null): string {
  // An administrator's custom image always takes precedence.
  return image?.trim() || SEED_IMAGE_FALLBACK[slug] || ''
}

/**
 * সিডে যোগ হওয়া নতুন ভিডিও/মিডিয়া পুরোনো DB রেকর্ডের সঙ্গে মিলিয়ে দেয় —
 * অ্যাডমিনের যোগ করা মিডিয়া আগে থাকে, সিডের নতুন এন্ট্রি (একই URL দুবার নয়) পরে যোগ হয়।
 * ফলে সিঙ্ক ছাড়াই সিডের নতুন ভিডিও প্রজাতির পাতা ও রিলসে দেখা যায়।
 */
export function resolveSpeciesMedia(slug: string, media?: SpeciesMedia[] | null): SpeciesMedia[] {
  const base = media || []
  const seeds = SEED_MEDIA_FALLBACK[slug]
  if (!seeds?.length) return base
  const urls = new Set(base.map((m) => m.url))
  const additions = seeds.filter((m) => m.url && !urls.has(m.url))
  return additions.length ? [...base, ...additions] : base
}
