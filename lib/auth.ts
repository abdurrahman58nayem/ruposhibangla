import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import type { UserRecord, UserRole } from '@/lib/types'

/**
 * সেশন কুকি স্বাক্ষরের গোপন কী।
 *
 * আগে `AUTH_SECRET` না থাকলে রিপোজিটরিতেই লেখা একটি নির্দিষ্ট স্ট্রিং ব্যবহৃত হতো।
 * প্রোডাকশনে `AUTH_SECRET` না দিলে যে কেউ সেই কী দিয়ে নিজের কুকি স্বাক্ষর করে
 * admin সেশন বানাতে পারত (পুরো সাইট দখল)। এখন:
 *   ১) `AUTH_SECRET` থাকলে সেটিই;
 *   ২) না থাকলে `DATABASE_URL` থেকে তৈরি স্থিতিশীল কী — গোপন এবং সব ইনস্ট্যান্সে একই;
 *   ৩) দুটোই না থাকলে প্রোডাকশনে প্রতি বুটে র‍্যান্ডম কী (জাল করা যায় না; তবে রিস্টার্টে
 *      সবাই লগআউট হবে) এবং ডেভে আগের ডেভ-কী।
 */
function deriveSecret(): string {
  const explicit = (process.env.AUTH_SECRET || '').trim()
  if (explicit) {
    if (explicit.length < 32) console.warn('[auth] AUTH_SECRET ছোট — কমপক্ষে ৩২ অক্ষরের র‍্যান্ডম মান দিন।')
    return explicit
  }
  const dbUrl = (process.env.DATABASE_URL || '').trim()
  if (dbUrl) {
    console.warn('[auth] AUTH_SECRET নেই — DATABASE_URL থেকে সেশন-কী তৈরি হচ্ছে। AUTH_SECRET দেওয়া ভালো।')
    return crypto.createHash('sha256').update(`pb-session:${dbUrl}`).digest('hex')
  }
  if (process.env.NODE_ENV === 'production') {
    console.error('[auth] AUTH_SECRET এবং DATABASE_URL দুটোই নেই — এই বুটে র‍্যান্ডম সেশন-কী ব্যবহৃত হচ্ছে। লগইন সেশন রিস্টার্টে মুছে যাবে; AUTH_SECRET সেট করুন।')
    return crypto.randomBytes(32).toString('hex')
  }
  return 'prakriti-bangla-dev-secret-change-me'
}

const SECRET = deriveSecret()

export const SESSION_COOKIE = 'pb_session'

/**
 * রিকোয়েস্টটি HTTPS-এ এসেছে কি না (প্রক্সির `x-forwarded-proto` সহ)।
 * সেশন কুকিতে `Secure` ফ্ল্যাগ দিতে লাগে — যাতে কুকি কখনো সাধারণ HTTP-তে না যায়।
 * সরাসরি HTTP (লোকাল ডেভ) হলে ফ্ল্যাগ থাকে না, তাই লোকালেও লগইন কাজ করে।
 */
export function isHttpsRequest(req: { headers: Headers; url?: string }): boolean {
  const proto = (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase()
  if (proto) return proto === 'https'
  try {
    return new URL(req.url || '').protocol === 'https:'
  } catch {
    return false
  }
}
export const GUEST_COOKIE = 'pb_guest'

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = (stored || '').split(':')
    if (!salt || !hash) return false
    const test = crypto.scryptSync(password, salt, 64)
    const expected = Buffer.from(hash, 'hex')
    if (expected.length !== test.length) return false
    return crypto.timingSafeEqual(test, expected)
  } catch {
    return false
  }
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url')
}

export type Session = {
  id: string
  username: string
  name: string
  role: UserRole
}

export function createSessionToken(session: Session): string {
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function readSessionToken(token: string | undefined): Session | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payload, sig] = parts
  if (!payload || !sig) return null
  // স্বাক্ষর তুলনা সময়-নিরপেক্ষ — `!==` হলে বাইট-বাইট সময় মেপে জাল স্বাক্ষর অনুমান করা যেত
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!data?.id || !data?.role) return null
    return data as Session
  } catch {
    return null
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const c = await cookies()
    return readSessionToken(c.get(SESSION_COOKIE)?.value)
  } catch {
    return null
  }
}

export async function getGuestKey(): Promise<string> {
  try {
    const c = await cookies()
    return c.get(GUEST_COOKIE)?.value || 'guest-anon'
  } catch {
    return 'guest-anon'
  }
}

export function publicUser(u: UserRecord) {
  const { passwordHash: _ph, ...rest } = u
  return rest
}

export function newGuestId(): string {
  return 'g-' + crypto.randomBytes(12).toString('hex')
}
