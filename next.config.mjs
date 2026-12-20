import { imageRemoteHosts } from './lib/image-hosts.mjs'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // সার্ভার-সাইড বান্ডেলে প্রি-বিল্ড ডাটাবেজ আর্টিফ্যাক্ট অন্তর্ভুক্ত থাকে —
  // কোল্ড-স্টার্টে read() এটি পড়ে (fs-পাথ স্থির না হওয়ায় ট্রেসিং নিজে ধরতে পারে না)।
  outputFileTracingIncludes: {
    '/**': ['./data/generated/**'],
  },
  // Preview / dev on proxied hosts (e2b.app, vercel preview etc.)
  allowedDevOrigins: ['*.e2b.app', '*.vercel.app', '*.localhost'],
  images: {
    // অপ্টিমাইজার (/_next/image) শুধু অনুমোদিত হোস্টের ছবি প্রসেস করে — খোলা প্রক্সি নয়।
    // অতিরিক্ত হোস্ট: NEXT_PUBLIC_IMAGE_REMOTE_HOSTS (দেখুন lib/image-hosts.mjs)
    remotePatterns: imageRemoteHosts().map((hostname) => ({ protocol: 'https', hostname })),
    formats: ['image/avif', 'image/webp'],
    // অপ্টিমাইজ করা ছবি ১ দিন ক্যাশ থাকে (ডিফল্ট ৬০ সেকেন্ড) — পুনরায় এনকোডিং কমে
    minimumCacheTTL: 86400,
    // কোটা-সীমিত হোস্টিংয়ে (যেমন Vercel Hobby) অপ্টিমাইজার বন্ধ করতে: NEXT_IMAGE_UNOPTIMIZED=1
    unoptimized: process.env.NEXT_IMAGE_UNOPTIMIZED === '1',
  },
  async headers() {
    return [
      {
        source: '/uploads/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // সাইটের সাথে বান্ডেল করা ছবি — আগে `max-age=0` ছিল, তাই প্রতিবার দেখার সময়
      // ব্রাউজার প্রতিটি ছবির জন্য আবার শর্তসাপেক্ষ রিকোয়েস্ট (৩০৪) পাঠাত।
      // ১ দিন ফ্রেশ + ৭ দিন stale-while-revalidate: পুরোনো ছবি এক দিন পর বদলালেও
      // পরের ভিজিটেই নতুনটি দেখায়।
      ...['/seed/:path*', '/illustrations/:path*', '/brand/:path*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
      // §20 — নিরাপত্তা হেডার (CSP মিডলওয়্যারে, প্রতি রিকোয়েস্টে ননসসহ)
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // A configured CSP frame-ancestors allowlist must not be contradicted by X-Frame-Options.
          // Without an enforced allowlist, retain same-origin protection (also in off/report-only mode).
          ...(!['off', '0', 'false', 'report-only', 'reportonly'].includes((process.env.CSP_MODE || '').trim().toLowerCase()) &&
            (process.env.CSP_FRAME_ANCESTORS || '').split(/[\s,]+/).some((s) => /^https?:\/\/[\w.*-]+$/.test(s))
            ? []
            : [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }]),
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ]
  },
}

export default nextConfig
