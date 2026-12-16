import { NextResponse } from 'next/server'
import { getReadyRepo } from '@/lib/repo'
import { hashPassword, createSessionToken, SESSION_COOKIE, isHttpsRequest } from '@/lib/auth'
import { slugify, uid } from '@/lib/utils'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import type { UserRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const _rl = await rateGuard(req, RULES.auth, 'register')
  if (!_rl.ok) return tooManyRequests(_rl)

  const body = (await req.json().catch(() => null)) as {
    name?: string
    username?: string
    password?: string
    email?: string
    bio?: string
    location?: string
  } | null

  const name = String(body?.name || '').trim()
  const username = slugify(String(body?.username || name))
  const password = String(body?.password || '')
  const email = String(body?.email || '').trim().toLowerCase()

  if (name.length < 2) return NextResponse.json({ error: 'নাম দিন' }, { status: 400 })
  if (username.length < 3) return NextResponse.json({ error: 'ব্যবহারনাম কমপক্ষে ৩ অক্ষরের হতে হবে' }, { status: 400 })
  if (password.length < 6) return NextResponse.json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে' }, { status: 400 })
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json({ error: 'সঠিক ইমেইল দিন — এই ইমেইল দিয়েই লগইন করবেন' }, { status: 400 })
  }

  const repo = await getReadyRepo()
  if (await repo.getUserByUsername(username)) {
    return NextResponse.json({ error: 'এই ব্যবহারনাম আগেই নেওয়া হয়েছে' }, { status: 409 })
  }

  const allUsers = await repo.listUsers()
  if (allUsers.some((u) => ((u as { email?: string }).email || '').toLowerCase() === email)) {
    return NextResponse.json({ error: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে' }, { status: 409 })
  }

  const user: UserRecord = {
    id: uid('user'),
    username,
    name,
    passwordHash: hashPassword(password),
    email: email.slice(0, 120),
    // অ্যাডমিন কেবল /setup দিয়ে তৈরি হয় — নিবন্ধনে কখনোই অ্যাডমিন দেওয়া হয় না
    role: 'user',
    verified: false,
    avatar: '',
    bio: String(body?.bio || '').slice(0, 400),
    location: String(body?.location || '').slice(0, 80),
    followers: 0,
    following: 0,
    createdAt: new Date().toISOString(),
  }
  await repo.createUser(user)

  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, username: user.username, name: user.name, role: user.role, verified: user.verified },
  })
  res.cookies.set(SESSION_COOKIE, createSessionToken({ id: user.id, username, name, role: user.role }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  })
  return res
}
