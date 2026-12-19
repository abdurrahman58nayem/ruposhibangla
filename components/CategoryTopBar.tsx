import { Suspense } from 'react'
import { getRepo } from '@/lib/repo'
import CategoryTopBarClient from './CategoryTopBarClient'

/**
 * হেডারের নিচের ক্যাটাগরি স্ট্রিপ (সার্ভার অংশ) —
 * প্রাণী/উদ্ভিদের উপ-ক্যাটাগরি ও সংখ্যা সার্ভার থেকে এনে ক্লায়েন্ট স্ট্রিপে দেয়,
 * যাতে কোনো বিভাগে ঢুকলেই স্ট্রিপে সেই বিভাগের উপ-ক্যাটাগরিগুলো দেখায়।
 */
type CatCount = { name: string; count: number }

/**
 * প্রতি রেন্ডারে দুইবার (prani + udbhid) পুরো ডেটাবেজ স্ক্যান না করে
 * ৬০ সেকেন্ড মেমো — ক্যাটাগরি-সংখ্যা মাঝেমধ্যেই বদলায়, তাই ছোট TTL।
 */
const CATEGORIES_TTL_MS = 60_000
let categoriesCache: { at: number; prani: CatCount[]; udbhid: CatCount[] } | null = null

export default async function CategoryTopBar() {
  let praniCats: CatCount[] = []
  let udbhidCats: CatCount[] = []
  try {
    if (categoriesCache && Date.now() - categoriesCache.at < CATEGORIES_TTL_MS) {
      praniCats = categoriesCache.prani
      udbhidCats = categoriesCache.udbhid
    } else {
      const repo = getRepo()
      ;[praniCats, udbhidCats] = await Promise.all([
        repo.listCategories('prani'),
        repo.listCategories('udbhid'),
      ])
      categoriesCache = { at: Date.now(), prani: praniCats, udbhid: udbhidCats }
    }
  } catch {
    /* ডেটা না পেলে স্ট্রিপ প্রধান ক্যাটাগরিতেই ফলব্যাক করবে */
  }
  return (
    <Suspense fallback={<div className="h-11 border-b border-black/5 bg-white/90" />}>
      <CategoryTopBarClient praniCats={praniCats} udbhidCats={udbhidCats} />
    </Suspense>
  )
}
