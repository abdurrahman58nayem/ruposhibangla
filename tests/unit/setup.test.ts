import { describe, expect, it } from 'vitest'
import {
  SETUP_MAX_PASSWORD,
  SETUP_MIN_PASSWORD,
  deriveUsername,
  isSetupOpen,
  isValidEmail,
  normalizeEmail,
  setupTokenRequired,
  validateSetupInput,
  verifySetupToken,
} from '@/lib/setup'

describe('প্রথম অ্যাডমিন সেটআপ — কখন খোলা', () => {
  it('কোনো ইউজার না থাকলে খোলা', () => {
    expect(isSetupOpen([])).toBe(true)
  })

  it('সাধারণ ব্যবহারকারী বা পার্টনার থাকলেও খোলা', () => {
    expect(isSetupOpen([{ role: 'user' }, { role: 'partner' }])).toBe(true)
  })

  it('অ্যাডমিন থাকলে বন্ধ — super_admin/editor অ্যাডমিন নয়', () => {
    expect(isSetupOpen([{ role: 'user' }, { role: 'admin' }])).toBe(false)
    expect(isSetupOpen([{ role: 'super_admin' }, { role: 'editor' }])).toBe(true)
  })
})

describe('প্রথম অ্যাডমিন সেটআপ — ইমেইল', () => {
  it('ট্রিম, ছোট হাতের ও সর্বোচ্চ ১২০ অক্ষর', () => {
    expect(normalizeEmail('  Rahim@Example.COM ')).toBe('rahim@example.com')
    expect(normalizeEmail(undefined)).toBe('')
    expect(normalizeEmail(12345)).toBe('12345')
    expect(normalizeEmail(`${'a'.repeat(200)}@x.com`).length).toBe(120)
  })

  it('সঠিক ও ভুল ইমেইল', () => {
    expect(isValidEmail('a@b.co')).toBe(true)
    expect(isValidEmail('rahim.ahmed+bd@mail.example.org')).toBe(true)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('rahim')).toBe(false)
    expect(isValidEmail('rahim@localhost')).toBe(false)
    expect(isValidEmail('ra him@x.com')).toBe(false)
    expect(isValidEmail('a@b.c')).toBe(false)
  })
})

describe('প্রথম অ্যাডমিন সেটআপ — ইনপুট যাচাই', () => {
  const ok = { email: 'Rahim@Example.com', password: 'strong-pass-1', confirm: 'strong-pass-1' }

  it('সঠিক ইনপুট গ্রহণ করে', () => {
    const r = validateSetupInput(ok)
    expect(r).toEqual({ ok: true, email: 'rahim@example.com', password: 'strong-pass-1' })
  })

  it('confirm না দিলে পাসওয়ার্ডই নিশ্চিতকরণ', () => {
    expect(validateSetupInput({ email: 'a@b.co', password: 'strong-pass-1' }).ok).toBe(true)
  })

  it('ভুল ইমেইল, ছোট/বড় পাসওয়ার্ড ও অমিল প্রত্যাখ্যান করে', () => {
    expect(validateSetupInput({ ...ok, email: 'nope' }).ok).toBe(false)
    expect(validateSetupInput({ ...ok, password: 'a'.repeat(SETUP_MIN_PASSWORD - 1), confirm: 'a'.repeat(SETUP_MIN_PASSWORD - 1) }).ok).toBe(false)
    expect(validateSetupInput({ ...ok, password: 'a'.repeat(SETUP_MIN_PASSWORD), confirm: 'a'.repeat(SETUP_MIN_PASSWORD) }).ok).toBe(true)
    expect(validateSetupInput({ ...ok, password: 'a'.repeat(SETUP_MAX_PASSWORD + 1), confirm: 'a'.repeat(SETUP_MAX_PASSWORD + 1) }).ok).toBe(false)
    expect(validateSetupInput({ ...ok, confirm: 'other-pass-1' }).ok).toBe(false)
    expect(validateSetupInput(null).ok).toBe(false)
    expect(validateSetupInput('x').ok).toBe(false)
  })
})

describe('প্রথম অ্যাডমিন সেটআপ — ব্যবহারনাম', () => {
  const free = () => false

  it('ইমেইলের প্রথম অংশ থেকে লাতিন ব্যবহারনাম', () => {
    expect(deriveUsername('rahim@example.com', free)).toBe('rahim')
    expect(deriveUsername('Ra.Him+bd@x.com', free)).toBe('rahimbd')
    expect(deriveUsername('a_b_c@x.com', free)).toBe('a_b_c')
  })

  it('ছোট বা বাংলা অংশ হলে admin', () => {
    expect(deriveUsername('ab@x.com', free)).toBe('admin')
    expect(deriveUsername('আমার@x.com', free)).toBe('admin')
    expect(deriveUsername('@x.com', free)).toBe('admin')
  })

  it('নাম আগে নেওয়া থাকলে ২, ৩, … যোগ হয়', () => {
    const taken = new Set(['rahim', 'rahim2'])
    expect(deriveUsername('rahim@x.com', (u) => taken.has(u))).toBe('rahim3')
    const all = (u: string) => u === 'admin' || u === 'admin2'
    expect(deriveUsername('ab@x.com', all)).toBe('admin3')
  })

  it('দীর্ঘ অংশ ২৪ অক্ষরে কাটা হয়', () => {
    expect(deriveUsername(`${'a'.repeat(40)}@x.com`, free)).toBe('a'.repeat(24))
  })
})

describe('প্রথম অ্যাডমিন সেটআপ — ঐচ্ছিক টোকেন', () => {
  it('SETUP_TOKEN না থাকলে টোকেন লাগে না', () => {
    expect(setupTokenRequired(undefined)).toBe(false)
    expect(setupTokenRequired('')).toBe(false)
    expect(setupTokenRequired('   ')).toBe(false)
  })

  it('SETUP_TOKEN থাকলে টোকেন লাগে', () => {
    expect(setupTokenRequired('gopta-123')).toBe(true)
  })

  it('সঠিক টোকেন ছাড়া মেলে না', () => {
    expect(verifySetupToken('gopta-123', 'gopta-123')).toBe(true)
    expect(verifySetupToken('  gopta-123  ', 'gopta-123')).toBe(true)
    expect(verifySetupToken('gopta-124', 'gopta-123')).toBe(false)
    expect(verifySetupToken('gopta-1234', 'gopta-123')).toBe(false)
    expect(verifySetupToken('', 'gopta-123')).toBe(false)
    expect(verifySetupToken(undefined, 'gopta-123')).toBe(false)
    expect(verifySetupToken(null, 'gopta-123')).toBe(false)
    expect(verifySetupToken('gopta-123', '')).toBe(false)
  })
})
