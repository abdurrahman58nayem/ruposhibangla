/**
 * ছবি অপ্টিমাইজার (/_next/image) কোন কোন দূরের হোস্টের ছবি প্রসেস করতে পারবে।
 *
 * একই তালিকা দুই জায়গায় ব্যবহৃত হয়:
 *   ১) `next.config.mjs` → `images.remotePatterns` (অপ্টিমাইজারের অনুমতি)
 *   ২) `components/SmartImage.tsx` → তালিকার বাইরের হোস্টের ছবি সরাসরি `<img>`-তে দেখায়,
 *      যাতে অজানা হোস্টের কারণে পাতা কখনো ক্র্যাশ না করে (next/image অনুমতিহীন হোস্টে
 *      সার্ভার রেন্ডারের সময় এরর ছোড়ে)।
 *
 * অতিরিক্ত হোস্ট (যেমন R2-এর নিজস্ব ডোমেইন) দিতে:
 *   NEXT_PUBLIC_IMAGE_REMOTE_HOSTS="media.example.com,*.cdn.example.com"
 * সবসময় HTTPS; `*` শুধু একটি লেবেলের শুরুতে (`*.example.com`)।
 *
 * এই ফাইলটি `.mjs`, কারণ `next.config.mjs` সরাসরি TypeScript ইমপোর্ট করতে পারে না।
 */

// iNaturalist-এর ছবি সরাসরি সার্ভার থেকে আসে (কোনো রিডাইরেক্ট নেই), তাই অপ্টিমাইজারে পাঠানো যায়;
// GBIF-এর ক্যাশ লিংক (api.gbif.org) অন্য হোস্টে রিডাইরেক্ট হয় বলে সেগুলো সরাসরি `<img>`-তে দেখানো হয়।
export const DEFAULT_IMAGE_HOSTS = [
  '*.wikimedia.org',
  '*.r2.dev',
  'inaturalist-open-data.s3.amazonaws.com',
  'static.inaturalist.org',
  // খবরের বাইরের ছবি (BBC সহ) — অপ্টিমাইজার রিসাইজ করে দেয়, অন্যথায় ৬০ কিবি অপ্টিমাইজড
  '*.bbci.co.uk',
]

/** পরিবেশ থেকে অতিরিক্ত হোস্ট — কমা/স্পেস দিয়ে আলাদা */
function extraHosts() {
  const raw = (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_IMAGE_REMOTE_HOSTS) || ''
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^\*?[a-z0-9.-]+\.[a-z]{2,}$/.test(s))
}

/** next.config.mjs-এর `images.remotePatterns`-এর জন্য হোস্ট তালিকা */
export function imageRemoteHosts() {
  return [...new Set([...DEFAULT_IMAGE_HOSTS, ...extraHosts()])]
}

/** হোস্টটি অপ্টিমাইজারের অনুমোদিত তালিকায় আছে কি না */
export function isAllowedImageHost(hostname) {
  const host = String(hostname || '').toLowerCase()
  if (!host) return false
  return imageRemoteHosts().some((pattern) => {
    if (pattern.startsWith('*.')) {
      const base = pattern.slice(2)
      return host === base || host.endsWith('.' + base)
    }
    return host === pattern
  })
}

/**
 * ছবির `src` অপ্টিমাইজারে পাঠানো যাবে কি না।
 * সাইটের নিজের পথ (`/seed/…`, `/uploads/…`) সবসময় যাবে; দূরের ছবি শুধু অনুমোদিত
 * হোস্টের হলে; `data:`/`blob:` কখনো নয়।
 */
export function canOptimizeImage(src) {
  if (typeof src !== 'string' || !src) return false
  if (src.startsWith('/')) return !src.startsWith('//')
  try {
    const u = new URL(src)
    return u.protocol === 'https:' && isAllowedImageHost(u.hostname)
  } catch {
    return false
  }
}
