import { timingSafeEqual } from 'node:crypto'
import type { UserRecord } from '@/lib/types'

/**
 * §অ্যাডমিন — প্রথম অ্যাকাউন্ট = অ্যাডমিন (একবারই)।
 *
 * নতুন সাইটে কোনো অ্যাডমিন থাকে না। `/setup` পাতায় যে প্রথমে ইমেইল ও পাসওয়ার্ড দেবে,
 * সেই অ্যাকাউন্টটিই একমাত্র অ্যাডমিন হয়; এরপর `/setup` চিরতরে বন্ধ হয়ে যায়।
 * অ্যাডমিন প্যানেল বা অ্যাডমিন API-তে আর কাউকে অ্যাডমিন বানানোর পথ নেই।
 *
 * এখানকার ফাংশনগুলো বিশুদ্ধ (কোনো ডেটাবেজ/নেটওয়ার্ক নেই) — তাই ইউনিট টেস্টে পরীক্ষাযোগ্য।
 */

/** অ্যাডমিন পাসওয়ার্ডের ন্যূনতম দৈর্ঘ্য */
export const SETUP_MIN_PASSWORD = 8
/** পাসওয়ার্ডের সর্বোচ্চ দৈর্ঘ্য (scrypt-এ দীর্ঘ ইনপুট এড়াতে) */
export const SETUP_MAX_PASSWORD = 80

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase().slice(0, 120)
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

/** সেটআপ খোলা = ডেটাবেজে এখনো কোনো অ্যাডমিন নেই */
export function isSetupOpen(users: Pick<UserRecord, 'role'>[]): boolean {
  return !users.some((u) => u.role === 'admin')
}

export type SetupResult = { ok: true; email: string; password: string } | { ok: false; error: string }

/** `/api/setup`-এ আসা বডি যাচাই — ইমেইল, পাসওয়ার্ড ও পাসওয়ার্ড নিশ্চিতকরণ */
export function validateSetupInput(body: unknown): SetupResult {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const email = normalizeEmail(b.email)
  const password = String(b.password ?? '')
  const confirm = b.confirm === undefined ? password : String(b.confirm)

  if (!isValidEmail(email)) {
    return { ok: false, error: 'সঠিক ইমেইল দিন — এই ইমেইল দিয়েই পরে লগইন করবেন' }
  }
  if (password.length < SETUP_MIN_PASSWORD) {
    return { ok: false, error: `পাসওয়ার্ড কমপক্ষে ${SETUP_MIN_PASSWORD} অক্ষরের হতে হবে` }
  }
  if (password.length > SETUP_MAX_PASSWORD) {
    return { ok: false, error: `পাসওয়ার্ড ${SETUP_MAX_PASSWORD} অক্ষরের বেশি হতে পারবে না` }
  }
  if (password !== confirm) {
    return { ok: false, error: 'দুইবার লেখা পাসওয়ার্ড মেলেনি' }
  }
  return { ok: true, email, password }
}

/**
 * ইমেইলের প্রথম অংশ থেকে ব্যবহারনাম বানায় (লাতিন অক্ষর, সংখ্যা ও `_`)।
 * নামটি আগে নেওয়া থাকলে ২, ৩, … যোগ করে অনন্য করা হয়।
 */
export function deriveUsername(email: string, taken: (username: string) => boolean): string {
  const local = (email.split('@')[0] || '').toLowerCase()
  let base = local.replace(/[^a-z0-9_]/g, '').slice(0, 24)
  if (base.length < 3) base = 'admin'
  if (!taken(base)) return base
  for (let i = 2; i <= 50; i++) {
    const candidate = `${base}${i}`
    if (!taken(candidate)) return candidate
  }
  return `${base}${Date.now().toString(36)}`
}

/**
 * ঐচ্ছিক সুরক্ষা: `SETUP_TOKEN` এনভায়রনমেন্ট দেওয়া থাকলে `/setup` ফর্মে সেই টোকেন
 * দিতে হয়। সাইট প্রকাশের পর কেউ যদি `/setup` খুঁজে পায়ও, টোকেন ছাড়া অ্যাডমিন
 * হতে পারবে না। টোকেন না দিলে আগের মতোই: যে আগে ফর্ম পূরণ করবে সে-ই অ্যাডমিন।
 */
export function setupTokenRequired(env: string | undefined): boolean {
  return (env || '').trim().length > 0
}

/** টোকেন মিলেছে কি না — সময়-নিরপেক্ষ তুলনা (সাইড-চ্যানেল এড়াতে) */
export function verifySetupToken(provided: unknown, expected: string): boolean {
  const a = Buffer.from(String(provided ?? '').trim(), 'utf8')
  const b = Buffer.from(String(expected ?? '').trim(), 'utf8')
  if (a.length === 0 || a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
