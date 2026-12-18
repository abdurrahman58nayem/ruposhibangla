import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getGuestKey, getSession } from '@/lib/auth'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(req, RULES.read, 'like-status')
  if (!_rl.ok) return tooManyRequests(_rl)
  const { id } = await params
  const key = (await getSession())?.id || (await getGuestKey())
  const liked = await getRepo().hasLiked(id, key)
  return NextResponse.json({ liked })
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(req, RULES.react, 'like')
  if (!_rl.ok) return tooManyRequests(_rl)
  const { id } = await params
  const session = await getSession()
  const key = session?.id || (await getGuestKey())
  const res = await getRepo().toggleLike(id, key)
  return NextResponse.json(res)
}
