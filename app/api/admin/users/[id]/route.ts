import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import type { UserRecord } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(req, RULES.write, 'admin-users')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const body = (await req.json().catch(() => null)) as Partial<UserRecord> | null
  if (!body) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const allowed: Partial<UserRecord> = {}
  if (typeof body.verified === 'boolean') allowed.verified = body.verified
  if (body.role !== undefined) {
    // একজনই অ্যাডমিন — প্যানেল থেকে কাউকে অ্যাডমিন বানানো যায় না, নিজের ভূমিকাও বদলানো যায় না
    // (নিজেকে demote করলে আবার /setup খুলে যেত — যে কেউ অ্যাডমিন হয়ে যেত)।
    if (id === session.id) return NextResponse.json({ error: 'নিজের ভূমিকা বদলানো যাবে না' }, { status: 400 })
    if (body.role !== 'user' && body.role !== 'partner') {
      return NextResponse.json({ error: 'অ্যাডমিন ভূমিকা দেওয়া যায় না — প্যানেল শুধু একজনের' }, { status: 400 })
    }
    allowed.role = body.role
  }
  if (typeof body.bio === 'string') allowed.bio = body.bio
  if (typeof body.name === 'string') allowed.name = body.name
  if (typeof body.avatar === 'string') allowed.avatar = body.avatar
  if (typeof body.location === 'string') allowed.location = body.location
  const updated = await getRepo().updateUser(id, allowed)
  return NextResponse.json({ ok: true, user: updated })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(_req, RULES.write, 'admin-users')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  if (id === session.id) return NextResponse.json({ error: 'নিজেকে মুছতে পারবেন না' }, { status: 400 })
  await getRepo().deleteUser(id)
  return NextResponse.json({ ok: true })
}
