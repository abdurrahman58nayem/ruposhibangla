import { describe, expect, it } from 'vitest'
import {
  createSessionToken,
  hashPassword,
  readSessionToken,
  verifyPassword,
  type Session,
} from '@/lib/auth'

const session: Session = { id: 'user-1', username: 'tester', name: 'Tester', role: 'user' }

function parts(token: string) {
  const [payload, sig] = token.split('.')
  return { payload, sig }
}

describe('session token', () => {
  it('round-trips a session', () => {
    expect(readSessionToken(createSessionToken(session))).toEqual(session)
  })

  it('gives every session its own signature', () => {
    const other: Session = { ...session, id: 'user-2', role: 'admin' }
    expect(createSessionToken(session)).not.toBe(createSessionToken(other))
    expect(readSessionToken(createSessionToken(other))?.role).toBe('admin')
  })

  it('rejects a tampered payload (role escalation)', () => {
    const { payload, sig } = parts(createSessionToken(session))
    const forged = Buffer.from(JSON.stringify({ ...session, role: 'admin' })).toString('base64url')
    expect(forged).not.toBe(payload)
    expect(readSessionToken(`${forged}.${sig}`)).toBeNull()
  })

  it('rejects a tampered signature', () => {
    const { payload, sig } = parts(createSessionToken(session))
    const flipped = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)
    expect(readSessionToken(`${payload}.${flipped}`)).toBeNull()
  })

  it('rejects signatures of the wrong length', () => {
    const { payload, sig } = parts(createSessionToken(session))
    expect(readSessionToken(`${payload}.${sig.slice(0, -1)}`)).toBeNull()
    expect(readSessionToken(`${payload}.${sig}x`)).toBeNull()
    expect(readSessionToken(`${payload}.`)).toBeNull()
    expect(readSessionToken(`${payload}`)).toBeNull()
  })

  it('rejects tokens with extra segments', () => {
    const token = createSessionToken(session)
    expect(readSessionToken(`${token}.extra`)).toBeNull()
    expect(readSessionToken(`.${token}`)).toBeNull()
  })

  it('rejects empty and malformed tokens', () => {
    expect(readSessionToken(undefined)).toBeNull()
    expect(readSessionToken('')).toBeNull()
    expect(readSessionToken('...')).toBeNull()
    expect(readSessionToken('not-a-token')).toBeNull()
  })
})

describe('password hashing', () => {
  it('accepts the right password and rejects wrong ones', () => {
    const stored = hashPassword('correct horse battery')
    expect(verifyPassword('correct horse battery', stored)).toBe(true)
    expect(verifyPassword('Correct horse battery', stored)).toBe(false)
    expect(verifyPassword('', stored)).toBe(false)
  })

  it('never stores the password and salts every hash', () => {
    const a = hashPassword('same-password')
    const b = hashPassword('same-password')
    expect(a).not.toBe(b)
    expect(a).not.toContain('same-password')
    expect(verifyPassword('same-password', a)).toBe(true)
    expect(verifyPassword('same-password', b)).toBe(true)
  })

  it('rejects malformed or empty stored hashes', () => {
    expect(verifyPassword('x', '')).toBe(false)
    expect(verifyPassword('x', 'no-colon')).toBe(false)
    expect(verifyPassword('x', 'salt:')).toBe(false)
    expect(verifyPassword('x', ':hash')).toBe(false)
    expect(verifyPassword('x', 'salt:zz')).toBe(false)
  })
})
