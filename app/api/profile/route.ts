import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession, hashPassword, verifyPassword } from '@/lib/auth'
import type { UserRecord } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** নিজের প্রোফাইল হালনাগাদ — নাম, পরিচিতি, ছবি, কভার, ইউজারনেম, পাসওয়ার্ড */
export async function PATCH(req: Request) {
  const _rl = await rateGuard(req, RULES.write, 'profile')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'লগইন করুন' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as (Partial<UserRecord> & { password?: string }) | null
  if (!body) return NextResponse.json({ error: 'তথ্য নেই' }, { status: 400 })

  const repo = getRepo()
  const patch: Partial<UserRecord> = {}
  if (body.name) patch.name = String(body.name).slice(0, 60)
  if (body.bio !== undefined) patch.bio = String(body.bio).slice(0, 300)
  if (body.avatar !== undefined) patch.avatar = String(body.avatar).slice(0, 500)
  if (body.cover !== undefined) patch.cover = String(body.cover).slice(0, 500)
  if (body.location !== undefined) patch.location = String(body.location).slice(0, 80)

  if (body.username) {
    const wanted = String(body.username).toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (wanted.length < 3) return NextResponse.json({ error: 'ইউজারনেম অন্তত ৩ অক্ষরের হতে হবে' }, { status: 400 })
    const existing = await repo.getUserByUsername(wanted)
    if (existing && existing.id !== session.id) {
      return NextResponse.json({ error: 'এই ইউজারনেম আগেই নেওয়া' }, { status: 400 })
    }
    patch.username = wanted
  }
  // পাসওয়ার্ড বদলাতে বর্তমান পাসওয়ার্ড দিতেই হবে — সেশন চুরি হলেও যেন কেউ
  // নীরবে পাসওয়ার্ড বদলে অ্যাকাউন্ট দখল করতে না পারে।
  const newPassword = typeof body.password === 'string' ? body.password : ''
  if (newPassword) {
    if (newPassword.length < 6) return NextResponse.json({ error: 'নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে' }, { status: 400 })
    if (newPassword.length > 128) return NextResponse.json({ error: 'পাসওয়ার্ড অনেক বড়' }, { status: 400 })
    const current = typeof (body as { currentPassword?: unknown }).currentPassword === 'string' ? (body as { currentPassword: string }).currentPassword : ''
    if (!current) return NextResponse.json({ error: 'পাসওয়ার্ড বদলাতে বর্তমান পাসওয়ার্ড দিন' }, { status: 400 })
    const me = await repo.getUserById(session.id)
    if (!me || !verifyPassword(current, me.passwordHash)) {
      return NextResponse.json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়' }, { status: 401 })
    }
    patch.passwordHash = hashPassword(newPassword)
    // পাসওয়ার্ড বদলালে আগের রিসেট লিংকগুলো বাতিল
    await repo.deletePasswordResetsForUser(session.id)
  }
  if (body.deletionRequested) patch.deletionRequested = true

  const updated = await repo.updateUser(session.id, patch)
  if (!updated) return NextResponse.json({ error: 'হালনাগাদ করা যায়নি' }, { status: 400 })
  const { passwordHash: _p, ...rest } = updated
  return NextResponse.json({ ok: true, user: rest })
}
