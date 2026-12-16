import { NextResponse } from 'next/server'
import { getReadyRepo } from '@/lib/repo'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import { isValidEmail, normalizeEmail } from '@/lib/setup'
import { mailerProvider, sendMail } from '@/lib/mailer'
import { RESET_TTL_MS, buildResetEmail, newResetToken } from '@/lib/password-reset'
import { uid } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** ইমেইল আছে কি না — তা কখনো বাইরে জানানো হয় না (অ্যাকাউন্ট গণনা রোধ) */
const GENERIC_MESSAGE =
  'যদি এই ইমেইলে কোনো অ্যাকাউন্ট থাকে, তবে পাসওয়ার্ড রিসেটের লিংক পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।'

/** উত্তরের সময় যেন ইমেইল আছে/নেই বোঝা না যায় */
const MIN_RESPONSE_MS = 400

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function POST(req: Request) {
  const started = Date.now()
  const _rl = await rateGuard(req, RULES.auth, 'forgot')
  if (!_rl.ok) return tooManyRequests(_rl)

  if (mailerProvider() === 'none') {
    return NextResponse.json(
      { error: 'এই সাইটে এখনো ইমেইল সার্ভিস যুক্ত করা হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।' },
      { status: 503 },
    )
  }

  const body = (await req.json().catch(() => null)) as { email?: unknown } | null
  const email = normalizeEmail(body?.email)
  if (!isValidEmail(email)) {
    await sleep(Math.max(0, MIN_RESPONSE_MS - (Date.now() - started)))
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE })
  }

  const repo = await getReadyRepo()
  const user = await repo.getUserByEmail(email)
  if (!user || !user.passwordHash) {
    await sleep(Math.max(0, MIN_RESPONSE_MS - (Date.now() - started)))
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE })
  }

  // রিসেট লিংকের ঠিকানা শুধু কনফিগার করা সাইট-URL থেকে নেওয়া হয় — রিকোয়েস্টের Host
  // হেডার বিশ্বাস করলে কেউ জাল Host দিয়ে লিংক অন্য ডোমেইনে পাঠাতে পারত।
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ruposhibangla.org').trim().replace(/\/$/, '')
  const host = (req.headers.get('host') || '').split(',')[0].trim()
  if (host && !base.includes(host)) {
    console.warn(`[forgot-password] NEXT_PUBLIC_SITE_URL (${base}) রিকোয়েস্টের হোস্ট (${host})-এর সাথে মেলে না — রিসেট লিংক ভুল ডোমেইনে যেতে পারে`)
  }

  const { token, tokenHash } = newResetToken()
  // আগের সব লিংক বাতিল — এক সময়ে একটিই কার্যকর থাকে
  await repo.deletePasswordResetsForUser(user.id)
  await repo.createPasswordReset({
    id: uid('pwr'),
    userId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + RESET_TTL_MS).toISOString(),
    createdAt: new Date().toISOString(),
  })

  const settings = await repo.getSettings().catch(() => null)
  const mail = buildResetEmail({
    siteName: settings?.siteName || 'রূপসী বাংলা',
    url: `${base}/reset-password?token=${encodeURIComponent(token)}`,
    minutes: Math.round(RESET_TTL_MS / 60_000),
  })
  const sent = await sendMail({ to: email, ...mail })
  if (!sent.ok) console.error('[forgot-password] ইমেইল পাঠানো যায়নি:', sent.error)

  await sleep(Math.max(0, MIN_RESPONSE_MS - (Date.now() - started)))
  return NextResponse.json({ ok: true, message: GENERIC_MESSAGE })
}
