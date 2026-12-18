import { NextResponse } from 'next/server'
import { getReadyRepo } from '@/lib/repo'
import { hashPassword } from '@/lib/auth'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import { hashResetToken, isResetUsable, validateNewPassword } from '@/lib/password-reset'

export const dynamic = 'force-dynamic'

const INVALID = 'লিংকটি সঠিক নয়, মেয়াদ শেষ বা আগেই ব্যবহার করা হয়েছে। নতুন লিংক নিন।'

export async function POST(req: Request) {
  const _rl = await rateGuard(req, RULES.auth, 'reset')
  if (!_rl.ok) return tooManyRequests(_rl)

  const body = (await req.json().catch(() => null)) as { token?: unknown } | null
  const parsed = validateNewPassword(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const token = String(body?.token || '').trim()
  if (!token || token.length > 200) return NextResponse.json({ error: INVALID }, { status: 400 })

  const repo = await getReadyRepo()
  const record = await repo.getPasswordResetByHash(hashResetToken(token))
  if (!isResetUsable(record) || !record) return NextResponse.json({ error: INVALID }, { status: 400 })

  // আগে টোকেনটি ব্যবহৃত চিহ্নিত করা হয় (একবারই কাজ করে), তারপর পাসওয়ার্ড বদলায়
  const consumed = await repo.consumePasswordReset(record.id)
  if (!consumed) return NextResponse.json({ error: INVALID }, { status: 400 })

  const user = await repo.getUserById(record.userId)
  if (!user) return NextResponse.json({ error: INVALID }, { status: 400 })

  const updated = await repo.updateUser(user.id, { passwordHash: hashPassword(parsed.password) })
  if (!updated) return NextResponse.json({ error: 'পাসওয়ার্ড বদলানো যায়নি, আবার চেষ্টা করুন' }, { status: 500 })

  // এই ব্যবহারকারীর বাকি রিসেট লিংকগুলোও বাতিল
  await repo.deletePasswordResetsForUser(user.id)
  return NextResponse.json({ ok: true })
}
