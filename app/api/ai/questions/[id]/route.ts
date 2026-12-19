import { questionPatch } from '@/lib/ai/input'
import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import type { AiQuestion } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

async function staffSession() {
  const session = await getSession()
  return session && ['admin', 'super_admin', 'editor'].includes(session.role) ? session : null
}

/** A nonempty answer publishes immediately. Status-only changes never invent an answer. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const rl = await rateGuard(req, RULES.write, 'ai-questions')
  if (!rl.ok) return tooManyRequests(rl)
  const session = await staffSession()
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const parsed = questionPatch.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'তথ্য সঠিক নয়; প্রকাশের জন্য খালি নয় এমন উত্তর লিখুন।' }, { status: 400 })
  const { id } = await params
  const body = parsed.data
  const repo = getRepo()
  if (!repo.getAiQuestion || !repo.updateAiQuestion) {
    return NextResponse.json({ error: 'প্রশ্ন পর্যালোচনার ব্যবস্থা এখন চালু নেই' }, { status: 503 })
  }

  try {
    const current = await repo.getAiQuestion(id)
    if (!current) return NextResponse.json({ error: 'পাওয়া যায়নি' }, { status: 404 })
    const answer = body.answer ?? current.answer ?? ''
    const status = body.answer ? 'answered' : body.status ?? current.status
    if ((status === 'answered' || status === 'answer_ready') && !answer.trim()) {
      return NextResponse.json({ error: 'উত্তর না লিখে প্রশ্নটি উত্তরপ্রাপ্ত হিসেবে চিহ্নিত করা যাবে না।' }, { status: 400 })
    }

    const patch: Partial<AiQuestion> = {}
    if (body.status || body.answer) patch.status = status
    if (body.answer !== undefined && (body.answer !== current.answer || !current.answeredAt)) {
      patch.answer = body.answer
      patch.answeredBy = session.name || 'অ্যাডমিন'
      patch.answeredAt = new Date().toISOString()
    }
    if (body.suggestToKnowledgeBase !== undefined) patch.suggestToKnowledgeBase = body.suggestToKnowledgeBase
    if (body.speciesSlug !== undefined) patch.speciesSlug = body.speciesSlug

    const updated = await repo.updateAiQuestion(id, patch)
    if (!updated) return NextResponse.json({ error: 'পাওয়া যায়নি' }, { status: 404 })
    return NextResponse.json({ ok: true, question: updated })
  } catch {
    return NextResponse.json({ error: 'পরিবর্তন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।' }, { status: 503 })
  }
}

/** Compatibility endpoint: close the review, not physical deletion of the question or attachment. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const rl = await rateGuard(req, RULES.write, 'ai-questions')
  if (!rl.ok) return tooManyRequests(rl)
  if (!(await staffSession())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const repo = getRepo()
  if (!repo.updateAiQuestion) return NextResponse.json({ error: 'প্রশ্ন পর্যালোচনার ব্যবস্থা এখন চালু নেই' }, { status: 503 })
  try {
    const question = await repo.updateAiQuestion(id, { status: 'resolved' })
    if (!question) return NextResponse.json({ error: 'পাওয়া যায়নি' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'পরিবর্তন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।' }, { status: 503 })
  }
}
