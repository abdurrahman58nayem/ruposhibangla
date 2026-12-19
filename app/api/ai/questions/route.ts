import { randomUUID } from 'node:crypto'
import { questionInput } from '@/lib/ai/input'
import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getGuestKey, getSession } from '@/lib/auth'
import { uid } from '@/lib/utils'
import type { AiQuestion } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/**
 * এআই যখন নির্ভরযোগ্য উত্তর দিতে পারে না, প্রশ্নটি এখানে জমা হয়
 * এবং অ্যাডমিন প্যানেলের “এআই প্রশ্ন পর্যালোচনা” বিভাগে দেখা যায়।
 */
export async function POST(req: Request) {
  const _rl = await rateGuard(req, RULES.ai, 'ai-questions')
  if (!_rl.ok) return tooManyRequests(_rl)
  const parsed = questionInput.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'প্রশ্ন বা সংযুক্ত তথ্য সঠিক নয়' }, { status: 400 })
  const body = parsed.data
  const question = body.question
  const repo = getRepo()
  if (!repo.createAiQuestion) return NextResponse.json({ error: 'প্রশ্ন পাঠানোর ব্যবস্থা এখন চালু নেই' }, { status: 503 })

  const session = await getSession()
  const guest = session ? '' : await getGuestKey()
  // Requests without a visitor cookie must never share an owner bucket.
  const ownerKey = session ? `u:${session.id}` : `g:${guest === 'guest-anon' ? randomUUID() : guest}`
  const q: AiQuestion = {
    id: uid('aiq'),
    question: question.slice(0, 1000),
    userId: session?.id || null,
    userName: session?.name || body?.userName || '',
    userKey: ownerKey,
    trackCode: randomUUID().replace(/-/g, ''),
    imageUrl: body?.imageUrl || '',
    aiAnalysis: body?.aiAnalysis || '',
    missingInfo: body?.missingInfo || '',
    searchResults: body?.searchResults || [],
    status: 'new',
    speciesSlug: body?.speciesSlug || '',
    createdAt: new Date().toISOString(),
  }
  try {
    await repo.createAiQuestion(q)
  } catch {
    return NextResponse.json({ error: 'প্রশ্ন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।' }, { status: 503 })
  }
  return NextResponse.json({ ok: true, trackCode: q.trackCode, id: q.id })
}

export async function GET(req: Request) {
  const _rl = await rateGuard(req, RULES.read, 'ai-questions')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  const guest = session ? '' : await getGuestKey()
  if (!session && guest === 'guest-anon') return NextResponse.json({ items: [] })
  const key = session ? `u:${session.id}` : `g:${guest}`
  try {
    // Filter before the database's limit, not after the first 300 questions from all visitors.
    const all = (await getRepo().listAiQuestions?.({ userKey: key })) || []
    return NextResponse.json({ items: all.filter((q) => q.userKey === key) })
  } catch {
    return NextResponse.json({ error: 'প্রশ্নের তালিকা এখন দেখা যাচ্ছে না। আবার চেষ্টা করুন।' }, { status: 503 })
  }
}
