import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import type { Species } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const _rl = await rateGuard(_req, RULES.read, 'species-slug')
  if (!_rl.ok) return tooManyRequests(_rl)
  const { slug } = await params
  const s = await getRepo().getSpecies(slug)
  if (!s) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(s)
}

export async function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const _rl = await rateGuard(req, RULES.write, 'species')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || !['admin', 'super_admin', 'editor'].includes(session.role)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  const { slug } = await params
  const body = (await req.json().catch(() => null)) as Partial<Species> | null
  if (!body) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const existing = await getRepo().getSpecies(slug)
  const merged: Species = { ...(existing || ({} as Species)), ...body, slug } as Species
  // ফর্ম থেকে তথ্যের অবস্থা বদলানো হলে সেটি লক হয়ে থাকবে (রিড-টাইম ভেরিফিকেশন আর ওভাররাইড করবে না)
  if (body.dataStatus) merged.statusLockedAt = new Date().toISOString()
  await getRepo().upsertSpecies(merged)
  return NextResponse.json({ ok: true, species: merged })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const _rl = await rateGuard(_req, RULES.write, 'species')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { slug } = await params
  await getRepo().deleteSpecies(slug)
  return NextResponse.json({ ok: true })
}
