import { describe, expect, it } from 'vitest'
import { createSessionToken, readSessionToken } from '@/lib/auth'
import { canEnterAdmin, verifySessionEdge } from '@/lib/session-edge'
import type { Session } from '@/lib/auth'

/**
 * §২৬ঘ — Edge সেশন যাচাই।
 *
 * `lib/auth.ts` (Node: crypto.createHmac) আর `lib/session-edge.ts` (Web Crypto)
 * — দুই জায়গায় দুই বাস্তবায়ন। এরা যদি একমত না হয়, হয় অ্যাডমিন লগইন করে
 * ঢুকতে পারবেন না, নয়তো অননুমোদিত কেউ ঢুকে পড়বেন। তাই emulated Web Crypto
 * (Node-এর globalThis.crypto.subtle) দিয়ে সত্যিকারের টোকেন যাচাই করা হচ্ছে।
 */

const SAMPLE: Session = {
  id: 'user-admin-1',
  username: 'admin',
  name: 'অ্যাডমিন',
  role: 'admin',
}

describe('Edge সেশন যাচাই', () => {
  it('Node-এ তৈরি টোকেন Edge-এ যাচাই হয় — একই সেশন ফেরে', async () => {
    const token = createSessionToken(SAMPLE)
    const edge = await verifySessionEdge(token)
    expect(edge).not.toBeNull()
    expect(edge!.id).toBe(SAMPLE.id)
    expect(edge!.username).toBe(SAMPLE.username)
    expect(edge!.role).toBe('admin')
    // দুই বাস্তবায়ন একই ফল দেয়
    expect(readSessionToken(token)?.id).toBe(edge!.id)
  })

  it('সব ভূমিকা-ই সঠিকভাবে আসে', async () => {
    for (const role of ['admin', 'super_admin', 'editor', 'user', 'partner'] as const) {
      const edge = await verifySessionEdge(createSessionToken({ ...SAMPLE, role }))
      expect(edge?.role, role).toBe(role)
    }
  })

  it('বদলানো পেলোড প্রত্যাখ্যাত হয় (সিগনেচার মেলে না)', async () => {
    const token = createSessionToken({ ...SAMPLE, role: 'user' })
    const [payload, sig] = token.split('.')
    const forgedPayload = Buffer.from(
      JSON.stringify({ ...SAMPLE, role: 'admin' }),
    ).toString('base64url')
    expect(await verifySessionEdge(`${forgedPayload}.${sig}`)).toBeNull()
    // আসল পেলোড + ভুয়া সিগ
    expect(await verifySessionEdge(`${payload}.${'A'.repeat(sig.length)}`)).toBeNull()
  })

  it('ফাঁকা/বিকৃত টোকেন নিরাপদে null', async () => {
    for (const bad of [undefined, null, '', 'abc', 'a.b', '..', 'x.y.z']) {
      expect(await verifySessionEdge(bad as string | null | undefined)).toBeNull()
    }
  })

  it('প্যানেল-প্রবেশে কে অনুমোদিত', () => {
    expect(canEnterAdmin('admin')).toBe(true)
    expect(canEnterAdmin('super_admin')).toBe(true)
    expect(canEnterAdmin('editor')).toBe(true)
    expect(canEnterAdmin('user')).toBe(false)
    expect(canEnterAdmin('partner')).toBe(false)
    expect(canEnterAdmin(undefined)).toBe(false)
  })
})
