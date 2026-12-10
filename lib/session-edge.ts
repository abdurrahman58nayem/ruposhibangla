/**
 * Edge-নিরাপত্তা: middleware-এ সেশন যাচাই।
 *
 * কেন আলাদা ফাইল: `lib/auth.ts` Node-এর `crypto.createHmac` ব্যবহার করে, যা
 * Edge রানটাইমে নেই। এখানে Web Crypto (`crypto.subtle`) দিয়ে **হুবহু একই**
 * HMAC-SHA256 সিগনেচার যাচাই করা হয় — একই গোপন কী, একই base64url ফরম্যাট।
 *
 * কেন দরকার (§ নিরাপত্তা): Next.js-এ layout আর page একসাথে রেন্ডার হয়। তাই
 * `app/admin/layout.tsx`-এ “অ্যাডমিন নন” লেখা ফেরত দিলেও পেজের ডেটা (ইউজার
 * তালিকা, সেটিংস) RSC payload-এ বেরিয়ে যাচ্ছিল। middleware রিকোয়েস্টটাই
 * আটকালে পেজ আর রেন্ডারই হয় না।
 */

export type EdgeSession = {
  id: string
  username: string
  name: string
  role: string
}

const SECRET = process.env.AUTH_SECRET || 'prakriti-bangla-dev-secret-change-me'

function b64urlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : ''
  const bin = atob(b64 + pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToB64url(buffer: ArrayBuffer): string {
  const arr = new Uint8Array(buffer)
  let bin = ''
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** সেশন টোকেন যাচাই — অবৈধ/পরিবর্তিত হলে null */
export async function verifySessionEdge(token: string | undefined | null): Promise<EdgeSession | null> {
  if (!token) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
    const expected = bytesToB64url(mac)

    // দৈর্ঘ্য আলাদা হলে সরাসরি ব্যর্থ — সময়-নিরপেক্ষ তুলনা
    if (expected.length !== sig.length) return null
    let diff = 0
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i)
    if (diff !== 0) return null

    const data = JSON.parse(new TextDecoder().decode(b64urlToBytes(payload)))
    if (!data?.id || !data?.role) return null
    return data as EdgeSession
  } catch {
    return null
  }
}

/**
 * অ্যাডমিন প্যানেলে ঢোকার অনুমতি আছে কি — `lib/roles.ts`-এর
 * `isStaffRole` (admin / super_admin / editor)-এর Edge-সংস্করণ।
 * `lib/roles.ts` ইমপোর্ট করা যাচ্ছে না কারণ সেটি `lib/types` টেনে আনে;
 * middleware ঝরঝরে রাখতে একই নিয়ম এখানে পাশাপাশি রাখা হলো।
 */
export function canEnterAdmin(role: string | undefined): boolean {
  return role === 'admin' || role === 'super_admin' || role === 'editor'
}
