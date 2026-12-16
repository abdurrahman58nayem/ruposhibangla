import { describe, expect, it, vi } from 'vitest'
import {
  RESET_MAX_PASSWORD,
  RESET_MIN_PASSWORD,
  RESET_TTL_MS,
  buildResetEmail,
  hashResetToken,
  isResetUsable,
  newResetToken,
  validateNewPassword,
} from '@/lib/password-reset'
import { mailerProvider, parseFrom, sendMail } from '@/lib/mailer'

describe('পাসওয়ার্ড রিসেট — টোকেন', () => {
  it('টোকেন দীর্ঘ, এলোমেলো ও base64url; ডেটাবেজে শুধু SHA-256 হ্যাশ', () => {
    const a = newResetToken()
    const b = newResetToken()
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43,}$/)
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(a.tokenHash).toBe(hashResetToken(a.token))
    expect(a.token).not.toBe(b.token)
    expect(a.tokenHash).not.toBe(b.tokenHash)
    expect(hashResetToken('')).toHaveLength(64)
  })

  it('টোকেনের মেয়াদ ৩০ মিনিট', () => {
    expect(RESET_TTL_MS).toBe(30 * 60 * 1000)
  })

  it('ব্যবহৃত, মেয়াদোত্তীর্ণ বা অবৈধ রেকর্ড ব্যবহারযোগ্য নয়', () => {
    const now = Date.parse('2026-01-01T00:00:00.000Z')
    const fresh = { expiresAt: '2026-01-01T00:10:00.000Z' }
    expect(isResetUsable(fresh, now)).toBe(true)
    expect(isResetUsable({ expiresAt: '2026-01-01T00:10:00.000Z', usedAt: '2026-01-01T00:01:00.000Z' }, now)).toBe(false)
    expect(isResetUsable({ expiresAt: '2025-12-31T23:59:00.000Z' }, now)).toBe(false)
    expect(isResetUsable({ expiresAt: 'not-a-date' }, now)).toBe(false)
    expect(isResetUsable(null, now)).toBe(false)
    expect(isResetUsable(undefined, now)).toBe(false)
  })
})

describe('পাসওয়ার্ড রিসেট — নতুন পাসওয়ার্ড যাচাই', () => {
  it('কমপক্ষে ৬ অক্ষর ও দুইবার মিলতে হবে', () => {
    expect(validateNewPassword({ password: '12345' }).ok).toBe(false)
    expect(validateNewPassword({ password: 'abcdef', confirm: 'abcdeg' }).ok).toBe(false)
    expect(validateNewPassword({ password: 'x'.repeat(RESET_MAX_PASSWORD + 1) }).ok).toBe(false)
    expect(validateNewPassword(null).ok).toBe(false)
    expect(validateNewPassword({}).ok).toBe(false)
    const ok = validateNewPassword({ password: 'abcdef', confirm: 'abcdef' })
    expect(ok).toEqual({ ok: true, password: 'abcdef' })
    expect(RESET_MIN_PASSWORD).toBe(6)
  })

  it('confirm না দিলে একবারের পাসওয়ার্ডই যথেষ্ট', () => {
    expect(validateNewPassword({ password: 'abcdef' })).toEqual({ ok: true, password: 'abcdef' })
  })
})

describe('পাসওয়ার্ড রিসেট — ইমেইল', () => {
  it('বিষয়, লিংক ও মেয়াদের কথা থাকে; HTML-এ ইনজেকশন নিরাপদ', () => {
    const mail = buildResetEmail({ siteName: 'রূপসী বাংলা', url: 'https://example.org/reset-password?token=abc', minutes: 30 })
    expect(mail.subject).toContain('রূপসী বাংলা')
    expect(mail.text).toContain('https://example.org/reset-password?token=abc')
    expect(mail.text).toContain('30')
    expect(mail.html).toContain('href="https://example.org/reset-password?token=abc"')
  })

  it('সাইটের নাম ও লিংক HTML-escape হয়', () => {
    const mail = buildResetEmail({ siteName: '<script>x</script>', url: 'https://e.org/?a=1&b="2"', minutes: 30 })
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).toContain('&lt;script&gt;')
    expect(mail.html).toContain('&amp;b=&quot;2&quot;')
  })
})

describe('ইমেইল পাঠানো — প্রোভাইডার নির্বাচন', () => {
  it('কিছু না থাকলে none', () => {
    expect(mailerProvider({})).toBe('none')
    expect(mailerProvider({ RESEND_API_KEY: '  ' })).toBe('none')
  })

  it('API কী থাকলে সেই প্রোভাইডার; স্পষ্ট সেটিংস অগ্রাধিকার পায়', () => {
    expect(mailerProvider({ RESEND_API_KEY: 'r' })).toBe('resend')
    expect(mailerProvider({ BREVO_API_KEY: 'b' })).toBe('brevo')
    expect(mailerProvider({ RESEND_API_KEY: 'r', BREVO_API_KEY: 'b' })).toBe('resend')
    expect(mailerProvider({ EMAIL_PROVIDER: 'log', RESEND_API_KEY: 'r' })).toBe('log')
    expect(mailerProvider({ EMAIL_PROVIDER: 'none', RESEND_API_KEY: 'r' })).toBe('none')
    expect(mailerProvider({ EMAIL_PROVIDER: 'brevo', RESEND_API_KEY: 'r' })).toBe('brevo')
  })

  it('প্রেরকের নাম ও ইমেইল আলাদা করে', () => {
    expect(parseFrom('Ruposhi Bangla <noreply@example.org>')).toEqual({ name: 'Ruposhi Bangla', email: 'noreply@example.org' })
    expect(parseFrom('"Ruposhi, Bangla" <noreply@example.org>')).toEqual({ name: 'Ruposhi, Bangla', email: 'noreply@example.org' })
    expect(parseFrom('noreply@example.org')).toEqual({ name: '', email: 'noreply@example.org' })
    expect(parseFrom(undefined)).toEqual({ name: '', email: '' })
  })
})

describe('ইমেইল পাঠানো — sendMail', () => {
  const mail = { to: 'user@example.org', subject: 'বিষয়', html: '<p>hi</p>', text: 'hi' }

  it('Resend: সঠিক URL, হেডার ও বডি', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"id":"1"}', { status: 200 }))
    const res = await sendMail(mail, { env: { RESEND_API_KEY: 'key-1', EMAIL_FROM: 'Site <no@example.org>' }, fetchImpl: fetchImpl as any })
    expect(res).toEqual({ ok: true, provider: 'resend' })
    const [url, init] = fetchImpl.mock.calls[0] as any
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer key-1')
    const body = JSON.parse(init.body)
    expect(body.from).toBe('Site <no@example.org>')
    expect(body.to).toEqual(['user@example.org'])
    expect(body.subject).toBe('বিষয়')
    expect(body.html).toBe('<p>hi</p>')
    expect(body.text).toBe('hi')
  })

  it('Brevo: প্রেরক ও প্রাপক সঠিক', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"messageId":"1"}', { status: 201 }))
    const res = await sendMail(mail, { env: { BREVO_API_KEY: 'key-2', EMAIL_FROM: 'no@example.org' }, fetchImpl: fetchImpl as any })
    expect(res).toEqual({ ok: true, provider: 'brevo' })
    const [url, init] = fetchImpl.mock.calls[0] as any
    expect(url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(init.headers['api-key']).toBe('key-2')
    const body = JSON.parse(init.body)
    expect(body.sender).toEqual({ name: 'Ruposhi Bangla', email: 'no@example.org' })
    expect(body.to).toEqual([{ email: 'user@example.org' }])
    expect(body.htmlContent).toBe('<p>hi</p>')
    expect(body.textContent).toBe('hi')
  })

  it('প্রোভাইডারের ত্রুটি হলে ব্যর্থতা ফেরে (গোপন কী ছাড়া)', async () => {
    const fetchImpl = vi.fn(async () => new Response('invalid api key', { status: 401 }))
    const res = await sendMail(mail, { env: { RESEND_API_KEY: 'key-1', EMAIL_FROM: 'no@example.org' }, fetchImpl: fetchImpl as any })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.error).toContain('401')
      expect(res.error).not.toContain('key-1')
    }
  })

  it('EMAIL_FROM বা কী না থাকলে পাঠায় না', async () => {
    const fetchImpl = vi.fn()
    expect((await sendMail(mail, { env: { RESEND_API_KEY: 'k' }, fetchImpl: fetchImpl as any })).ok).toBe(false)
    expect((await sendMail(mail, { env: { EMAIL_PROVIDER: 'resend', EMAIL_FROM: 'no@example.org' }, fetchImpl: fetchImpl as any })).ok).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('none হলে নেটওয়ার্ক কল ছাড়াই ব্যর্থ', async () => {
    const fetchImpl = vi.fn()
    const res = await sendMail(mail, { env: {}, fetchImpl: fetchImpl as any })
    expect(res.ok).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('log প্রোভাইডার কনসোলে ছাপে', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = await sendMail(mail, { env: { EMAIL_PROVIDER: 'log' } })
    expect(res).toEqual({ ok: true, provider: 'log' })
    expect(info.mock.calls.join(' ')).toContain('user@example.org')
    info.mockRestore()
    warn.mockRestore()
  })
})
