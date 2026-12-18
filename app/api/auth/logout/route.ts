import { NextResponse } from 'next/server'
import { SESSION_COOKIE } from '@/lib/auth'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export async function POST(req: Request) {
  const _rl = await rateGuard(req, RULES.write, 'logout')
  if (!_rl.ok) return tooManyRequests(_rl)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
