import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import type { SiteSettings } from '@/lib/types'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const _rl = await rateGuard(req, RULES.read, 'settings')
  if (!_rl.ok) return tooManyRequests(_rl)
  return NextResponse.json(await getRepo().getSettings())
}

export async function PUT(req: Request) {
  const _rl = await rateGuard(req, RULES.write, 'settings')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as Partial<SiteSettings> | null
  if (!body) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const current = await getRepo().getSettings()
  const merged = { ...current, ...body }
  await getRepo().saveSettings(merged)
  return NextResponse.json({ ok: true, settings: merged })
}
