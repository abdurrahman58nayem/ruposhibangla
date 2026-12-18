import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const _rl = await rateGuard(req, RULES.read, 'admin-users')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const users = await getRepo().listUsers()
  return NextResponse.json(users.map(({ passwordHash: _p, ...rest }) => rest))
}
