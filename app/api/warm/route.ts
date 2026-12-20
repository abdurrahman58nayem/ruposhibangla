import { NextResponse } from 'next/server'
import { getHomeData, homeCacheInfo } from '@/lib/home-data'

export const dynamic = 'force-dynamic'

/**
 * কিপার-ওয়ার্ম এন্ডপয়েন্ট — Vercel Schedules প্রতি ১৫ মিনিটে (Hobby-সর্বনিম্ন)
 * এটি কল করে: ফাংশন-ইনস্ট্যান্স ও হোমপেজ-ক্যাশ উষ্ণ থাকে, Neon কোয়েরিটা
 * কম্পিউটকে ঘুমাতে দেয় না (যদি অটোসাসপেন্ড সীমা এর চেয়ে বড় হয়)।
 * কোনো গোপন তথ্য নেই।
 */
export async function GET() {
  const t0 = Date.now()
  try {
    await getHomeData()
    return NextResponse.json({ ok: true, ms: Date.now() - t0, cache: homeCacheInfo() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
