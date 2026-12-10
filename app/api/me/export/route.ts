import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import { RULES, guard as rateGuard, tooManyRequests } from '@/lib/rate-limit'
import { buildMyData } from '@/lib/my-data'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * আমার তথ্য — ব্যবহারকারীর নিজের তথ্যের কপি (JSON ডাউনলোড)।
 *
 * কেন দরকার: গোপনীয়তা-নীতিতে ও সেটিংসে ব্যবহারকারীকে বলা হয়েছে সে নিজের
 * তথ্য চাইতে/মুছতে পারবে। কিন্তু কেবল “যোগাযোগ করুন” লেখা থাকলে সেটি
 * কার্যকর প্রতিশ্রুতি নয় — তাই নিজেই এক ক্লিকে নামাতে পারেন।
 *
 * কেবল নিজের তথ্য; পাসওয়ার্ড-হ্যাশ কখনো নয়। বিস্তারিত নিয়ম lib/my-data.ts-এ।
 */
export async function GET(req: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const rl = await rateGuard(req, RULES.write, 'me-export')
  if (!rl.ok) return tooManyRequests(rl)

  const repo = getRepo()
  const user = await repo.getUserById(session.id)
  if (!user) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const userKey = `u:${session.id}`

  const [postsPage, observations, allQuestions, followCounts] = await Promise.all([
    repo.listPosts({ authorId: session.id, status: 'all', limit: 500 }).catch(() => ({ items: [], nextCursor: null })),
    repo.listObservations?.({ userKey, limit: 500 }).catch(() => []) ?? Promise.resolve([]),
    repo.listAiQuestions?.({}).catch(() => []) ?? Promise.resolve([]),
    Promise.resolve({ followers: user.followers || 0, following: user.following || 0 }),
  ])

  const posts = postsPage.items

  // নিজের লেখা মন্তব্য — নিজের পোস্টগুলোর ভেতর থেকে
  const comments = (
    await Promise.all(posts.slice(0, 100).map((p) => repo.listComments(p.id).catch(() => [])))
  )
    .flat()
    .filter((c) => c.userId === session.id)

  const packageData = buildMyData({
    user: { ...user, followers: followCounts.followers, following: followCounts.following },
    posts,
    comments,
    observations,
    aiQuestions: (allQuestions || []).filter((q) => q.userKey === userKey),
  })

  return new NextResponse(JSON.stringify(packageData, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="ruposhi-amar-totho-${user.username}.json"`,
      'cache-control': 'no-store',
    },
  })
}
