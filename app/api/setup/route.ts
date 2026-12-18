import { NextResponse } from 'next/server'
import { getReadyRepo } from '@/lib/repo'
import { hashPassword, createSessionToken, SESSION_COOKIE, isHttpsRequest } from '@/lib/auth'
import { uid } from '@/lib/utils'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import { hasDb, getSql } from '@/lib/db/client'
import { deriveUsername, isSetupOpen, setupTokenRequired, validateSetupInput, verifySetupToken } from '@/lib/setup'
import type { UserRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

/**
 * প্রথম অ্যাডমিন তৈরি — শুধু তখনই কাজ করে যখন ডেটাবেজে কোনো অ্যাডমিন নেই।
 *
 * ⚠️ যে আগে এই রুটে ইমেইল ও পাসওয়ার্ড পাঠাবে, সে-ই অ্যাডমিন হবে। তাই সাইট
 * প্রকাশের আগেই মালিককে `/setup` সেরে নিতে হবে (docs/SECURITY.md দেখুন)।
 *
 * দুটি রিকোয়েস্ট একসাথে এলে যেন দুজন অ্যাডমিন না হয়:
 *  - একই প্রসেসে রিকোয়েস্টগুলো সারিতে চলে (`serialize`);
 *  - Neon-এ `users_single_admin_idx` (unique) ডেটাবেজ-স্তরে দ্বিতীয়টি আটকায়।
 */
let chain: Promise<unknown> = Promise.resolve()
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn)
  chain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

type Outcome = { ok: true; user: UserRecord } | { ok: false; status: number; error: string }

export async function POST(req: Request) {
  const _rl = await rateGuard(req, RULES.auth, 'setup')
  if (!_rl.ok) return tooManyRequests(_rl)

  const body = await req.json().catch(() => null)
  // ঐচ্ছিক সেটআপ টোকেন (SETUP_TOKEN) — ভুল হলে বাকি যাচাইয়ের আগেই থামে
  const setupToken = (process.env.SETUP_TOKEN || '').trim()
  if (setupTokenRequired(setupToken) && !verifySetupToken((body as { token?: unknown } | null)?.token, setupToken)) {
    return NextResponse.json({ error: 'সেটআপ টোকেন সঠিক নয়' }, { status: 401 })
  }
  const parsed = validateSetupInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const outcome = await serialize<Outcome>(async () => {
    const repo = await getReadyRepo()
    const users = await repo.listUsers()
    if (!isSetupOpen(users)) return { ok: false, status: 404, error: 'সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে' }
    if (users.some((u) => (u.email || '').toLowerCase() === parsed.email)) {
      return { ok: false, status: 409, error: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে — অন্য ইমেইল দিন' }
    }

    if (hasDb()) {
      try {
        await getSql()`create unique index if not exists users_single_admin_idx on users (role) where role = 'admin'`
      } catch (e) {
        console.error('[setup] একক-অ্যাডমিন ইনডেক্স তৈরি করা যায়নি:', e)
        return { ok: false, status: 409, error: 'ডেটাবেজে একাধিক অ্যাডমিন রেকর্ড আছে — আগে `npm run reset:admin` চালান' }
      }
    }

    const username = deriveUsername(parsed.email, (name) => users.some((u) => u.username === name))
    const user: UserRecord = {
      id: uid('user'),
      username,
      name: 'অ্যাডমিন',
      passwordHash: hashPassword(parsed.password),
      email: parsed.email,
      role: 'admin',
      verified: true,
      avatar: '',
      bio: 'রূপসী বাংলার প্রশাসক।',
      location: 'বাংলাদেশ',
      followers: 0,
      following: 0,
      createdAt: new Date().toISOString(),
    }
    try {
      await repo.createUser(user)
    } catch (e) {
      // অন্য ইনস্ট্যান্সে ইতিমধ্যে অ্যাডমিন তৈরি হয়ে গেছে (unique index)
      console.warn('[setup] অ্যাডমিন তৈরি করা যায়নি:', e)
      return { ok: false, status: 409, error: 'সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে' }
    }
    return { ok: true, user }
  })

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status })
  }

  const { user } = outcome
  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, username: user.username, name: user.name, role: user.role, verified: user.verified },
    redirect: '/admin',
  })
  res.cookies.set(SESSION_COOKIE, createSessionToken({ id: user.id, username: user.username, name: user.name, role: user.role }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  })
  return res
}
