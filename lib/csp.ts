/**
 * Content-Security-Policy — ননস (nonce) ভিত্তিক।
 *
 * কেন ননস: Next.js পাতার ভেতরে কয়েকটি ইনলাইন স্ক্রিপ্ট দেয় (RSC পেলোড, হাইড্রেশন)।
 * `'unsafe-inline'` ছাড়াই সেগুলোকে অনুমতি দিতে প্রতি রিকোয়েস্টে একটি র‍্যান্ডম ননস তৈরি করে
 * CSP-তে দেওয়া হয়; Next.js রিকোয়েস্ট হেডারে সেই CSP দেখলে নিজের স্ক্রিপ্টে ননস বসিয়ে দেয়।
 *
 * `script-src`-এ `'strict-dynamic'` দেওয়া হয়নি — তাতে `'self'` অগ্রাহ্য হয়ে যেত এবং
 * ননসবিহীন বাহ্যিক স্ক্রিপ্ট ব্লক হতো; এখন `'self'`-ই একই মূলের স্ক্রিপ্ট ফাইল অনুমতি দেয়।
 */

export type CspOptions = {
  /** প্রতি রিকোয়েস্টের র‍্যান্ডম ননস (base64) */
  nonce: string
  /** ডেভ মোড — HMR-এর eval দরকার */
  dev?: boolean
  /** রিকোয়েস্ট HTTPS-এ এসেছে */
  https?: boolean
  /** Vercel-এ চলছে — প্রিভিউ টুলবারের স্ক্রিপ্ট অনুমতি দিতে */
  vercel?: boolean
  /** সাইটকে iframe-এ যেসব মূল থেকে দেখানো যাবে (ডিফল্ট: শুধু নিজের মূল) */
  frameAncestors?: string[]
}

export function buildCsp({ nonce, dev, https, vercel, frameAncestors }: CspOptions): string {
  const script = ["'self'", `'nonce-${nonce}'`]
  if (dev) script.push("'unsafe-eval'")
  if (vercel) script.push('https://va.vercel-scripts.com')

  const connect = [
    "'self'",
    // স্থান-ভিত্তিক গ্যালারি সরাসরি ব্রাউজার থেকে Wikimedia Commons API-তে কল করে
    'https://commons.wikimedia.org',
  ]
  if (dev) connect.push('ws:', 'wss:')
  if (vercel) connect.push('https://va.vercel-scripts.com', 'https://vercel.com')

  // ভিডিও এমবেড: YouTube (nocookie) ও Wikimedia Commons
  const frame = [
    "'self'",
    'https://www.youtube-nocookie.com',
    'https://www.youtube.com',
    'https://commons.wikimedia.org',
  ]
  if (vercel) frame.push('https://vercel.com')

  const ancestors = ["'self'", ...(frameAncestors || []).filter(Boolean)]

  return [
    "default-src 'self'",
    `script-src ${script.join(' ')}`,
    // ইনলাইন style="" অ্যাট্রিবিউট ও <style> ট্যাগের জন্য (Tailwind ও React)
    "style-src 'self' 'unsafe-inline'",
    // দূরের ছবি (Wikimedia, R2) সরাসরি বা অপ্টিমাইজারের মাধ্যমে; data:/blob: প্রিভিউয়ের জন্য
    "img-src 'self' data: blob: https:",
    // ফন্ট সাইটের ভেতর থেকেই লোড হয়
    "font-src 'self' data:",
    `connect-src ${connect.join(' ')}`,
    `frame-src ${frame.join(' ')}`,
    "media-src 'self' blob: https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${ancestors.join(' ')}`,
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}

/** CSP-র মোড — `CSP_MODE` env: enforce (ডিফল্ট) | report-only | off */
export function cspMode(raw: string | undefined): 'enforce' | 'report-only' | 'off' {
  const m = (raw || '').trim().toLowerCase()
  if (m === 'off' || m === '0' || m === 'false') return 'off'
  if (m === 'report-only' || m === 'reportonly') return 'report-only'
  return 'enforce'
}

/** `CSP_FRAME_ANCESTORS` env — কমা বা স্পেস দিয়ে আলাদা করা অতিরিক্ত iframe মূল */
export function parseFrameAncestors(raw: string | undefined): string[] {
  return (raw || '')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\/[\w.*-]+$/.test(s))
}
