import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Possession of the tracking link grants read access, but never exposes the owner's identity. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const rl = await rateGuard(req, RULES.read, 'ai-q')
  if (!rl.ok) return tooManyRequests(rl)
  const { code } = await params
  const repo = getRepo()
  if (!repo.getAiQuestionByCode) return NextResponse.json({ error: 'প্রশ্নের অবস্থা এখন দেখা যাচ্ছে না' }, { status: 503 })
  try {
    const q = await repo.getAiQuestionByCode(code)
    if (!q) return NextResponse.json({ error: 'প্রশ্নটি পাওয়া যায়নি' }, { status: 404 })
    return NextResponse.json({
      question: q.question,
      status: q.status,
      answer: q.answer || '',
      aiAnalysis: q.aiAnalysis || '',
      answeredAt: q.answeredAt || null,
      createdAt: q.createdAt,
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return NextResponse.json({ error: 'প্রশ্নের অবস্থা এখন দেখা যাচ্ছে না। আবার চেষ্টা করুন।' }, { status: 503 })
  }
}
