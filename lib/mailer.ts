/**
 * ইমেইল পাঠানো — প্লাগযোগ্য প্রোভাইডার, কোনো অতিরিক্ত প্যাকেজ ছাড়াই (fetch)।
 *
 *   EMAIL_PROVIDER=resend  + RESEND_API_KEY + EMAIL_FROM   (অথবা শুধু RESEND_API_KEY)
 *   EMAIL_PROVIDER=brevo   + BREVO_API_KEY  + EMAIL_FROM   (অথবা শুধু BREVO_API_KEY)
 *   EMAIL_PROVIDER=log     ইমেইল কনসোলে ছাপে — শুধু পরীক্ষার জন্য, প্রোডাকশনে নয়
 *   কিছু না দিলে প্রোভাইডার 'none' — তখন পাসওয়ার্ড রিসেট বন্ধ থাকে।
 *
 * `EMAIL_FROM` উদাহরণ: `Ruposhi Bangla <noreply@ruposhibangla.org>`
 */

export type Mail = { to: string; subject: string; html: string; text: string }
export type MailProvider = 'resend' | 'brevo' | 'log' | 'none'
export type MailResult = { ok: true; provider: MailProvider } | { ok: false; error: string }

type Env = Record<string, string | undefined>

export function mailerProvider(env: Env = process.env): MailProvider {
  const explicit = (env.EMAIL_PROVIDER || '').trim().toLowerCase()
  if (explicit === 'log' || explicit === 'resend' || explicit === 'brevo' || explicit === 'none') return explicit
  if ((env.RESEND_API_KEY || '').trim()) return 'resend'
  if ((env.BREVO_API_KEY || '').trim()) return 'brevo'
  return 'none'
}

/** `Name <email@example.com>` বা শুধু ইমেইল → নাম ও ইমেইল আলাদা করে */
export function parseFrom(raw: string | undefined): { name: string; email: string } {
  const value = (raw || '').trim()
  const m = value.match(/^(.*?)<([^<>]+)>\s*$/)
  if (m) return { name: m[1].trim().replace(/^"|"$/g, ''), email: m[2].trim() }
  return { name: '', email: value }
}

export async function sendMail(
  mail: Mail,
  opts: { env?: Env; fetchImpl?: typeof fetch } = {},
): Promise<MailResult> {
  const env = opts.env || process.env
  const doFetch = opts.fetchImpl || fetch
  const provider = mailerProvider(env)
  const from = parseFrom(env.EMAIL_FROM)

  if (provider === 'none') return { ok: false, error: 'কোনো ইমেইল প্রোভাইডার কনফিগার করা নেই' }
  if (provider === 'log') {
    console.warn('[mail] EMAIL_PROVIDER=log — ইমেইল কনসোলে ছাপা হচ্ছে (প্রোডাকশনে ব্যবহার করবেন না)')
    console.info(`[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}`)
    return { ok: true, provider }
  }
  if (!from.email) return { ok: false, error: 'EMAIL_FROM সেট করা নেই' }

  try {
    if (provider === 'resend') {
      const key = (env.RESEND_API_KEY || '').trim()
      if (!key) return { ok: false, error: 'RESEND_API_KEY সেট করা নেই' }
      const res = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!res.ok) throw new Error(`resend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
      return { ok: true, provider }
    }

    const key = (env.BREVO_API_KEY || '').trim()
    if (!key) return { ok: false, error: 'BREVO_API_KEY সেট করা নেই' }
    const res = await doFetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: from.name || 'Ruposhi Bangla', email: from.email },
        to: [{ email: mail.to }],
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`brevo ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
    return { ok: true, provider }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
