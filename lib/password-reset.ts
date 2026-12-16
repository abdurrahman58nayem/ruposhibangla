import crypto from 'node:crypto'

/**
 * পাসওয়ার্ড রিসেট — বিশুদ্ধ ফাংশন (ডেটাবেজ/নেটওয়ার্ক নেই), তাই ইউনিট টেস্টযোগ্য।
 *
 * নিরাপত্তার মূল কথা:
 *  - ইমেইলে যে টোকেন যায়, ডেটাবেজে শুধু তার SHA-256 হ্যাশ রাখা হয় — ডেটাবেজ
 *    ফাঁস হলেও কেউ টোকেন বানাতে পারে না;
 *  - টোকেন ৩০ মিনিট পরে মেয়াদোত্তীর্ণ এবং একবারই ব্যবহারযোগ্য;
 *  - রিসেটের সময় নতুন পাসওয়ার্ডের ন্যূনতম দৈর্ঘ্য যাচাই করা হয়।
 */

/** রিসেট লিংক কতক্ষণ কার্যকর থাকে */
export const RESET_TTL_MS = 30 * 60 * 1000
export const RESET_MIN_PASSWORD = 6
export const RESET_MAX_PASSWORD = 128

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

/** নতুন টোকেন — `token` ইমেইলে যায়, `tokenHash` ডেটাবেজে থাকে */
export function newResetToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('base64url')
  return { token, tokenHash: hashResetToken(token) }
}

/** রেকর্ডটি এখন ব্যবহারযোগ্য কি না (ব্যবহৃত নয় এবং মেয়াদ আছে) */
export function isResetUsable(record: { expiresAt: string; usedAt?: string | null } | null | undefined, now = Date.now()): boolean {
  if (!record || record.usedAt) return false
  const t = Date.parse(record.expiresAt)
  return Number.isFinite(t) && t > now
}

export type NewPasswordResult = { ok: true; password: string } | { ok: false; error: string }

/** নতুন পাসওয়ার্ড ও নিশ্চিতকরণ যাচাই */
export function validateNewPassword(body: unknown): NewPasswordResult {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const password = String(b.password ?? '')
  const confirm = b.confirm === undefined ? password : String(b.confirm)
  if (password.length < RESET_MIN_PASSWORD) {
    return { ok: false, error: `পাসওয়ার্ড কমপক্ষে ${RESET_MIN_PASSWORD} অক্ষরের হতে হবে` }
  }
  if (password.length > RESET_MAX_PASSWORD) {
    return { ok: false, error: `পাসওয়ার্ড ${RESET_MAX_PASSWORD} অক্ষরের বেশি হতে পারবে না` }
  }
  if (password !== confirm) {
    return { ok: false, error: 'দুইবার লেখা পাসওয়ার্ড মেলেনি' }
  }
  return { ok: true, password }
}

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

/** রিসেট ইমেইলের বিষয়, HTML ও টেক্সট */
export function buildResetEmail({ siteName, url, minutes }: { siteName: string; url: string; minutes: number }): { subject: string; html: string; text: string } {
  const name = escapeHtml(siteName)
  const link = escapeHtml(url)
  const subject = `${siteName} — পাসওয়ার্ড রিসেট`
  const text = [
    `${siteName}`,
    '',
    'আপনার অ্যাকাউন্টের পাসওয়ার্ড রিসেট করার অনুরোধ এসেছে।',
    'নিচের লিংকে গিয়ে নতুন পাসওয়ার্ড দিন:',
    url,
    '',
    `লিংকটি ${minutes} মিনিট পর্যন্ত কার্যকর এবং একবারই ব্যবহার করা যাবে।`,
    'আপনি যদি এই অনুরোধ না করে থাকেন, তবে এই ইমেইলটি উপেক্ষা করুন — পাসওয়ার্ড অপরিবর্তিত থাকবে।',
  ].join('\n')
  const html = `<!doctype html>
<html lang="bn">
<body style="margin:0;padding:24px;background:#f7faf7;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#14301f">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #e3ece5">
    <h1 style="margin:0 0 12px;font-size:20px">${name}</h1>
    <p style="margin:0 0 16px;line-height:1.6">আপনার অ্যাকাউন্টের পাসওয়ার্ড রিসেট করার অনুরোধ এসেছে। নিচের বোতামে গিয়ে নতুন পাসওয়ার্ড দিন।</p>
    <p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;background:#1e4a35;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">নতুন পাসওয়ার্ড দিন</a></p>
    <p style="margin:0 0 8px;font-size:13px;color:#55705f;line-height:1.6">লিংকটি ${minutes} মিনিট পর্যন্ত কার্যকর এবং একবারই ব্যবহার করা যাবে।</p>
    <p style="margin:0;font-size:13px;color:#55705f;line-height:1.6">আপনি যদি এই অনুরোধ না করে থাকেন, তবে এই ইমেইলটি উপেক্ষা করুন — পাসওয়ার্ড অপরিবর্তিত থাকবে।</p>
  </div>
</body>
</html>`
  return { subject, html, text }
}
