import { NextResponse, type NextRequest } from 'next/server'
import { buildCsp, cspMode, parseFrameAncestors } from './lib/csp'
import { canonicalPublicPath } from './lib/navigation'

const GUEST_COOKIE = 'pb_guest'

function isHttps(req: NextRequest): boolean {
  return req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https'
}

/**
 * CSP হেডার — প্রতি রিকোয়েস্টে নতুন ননস।
 * রিকোয়েস্ট হেডারেও CSP দেওয়া হয়, যাতে Next.js নিজের ইনলাইন স্ক্রিপ্টে ননস বসায়
 * (report-only মোডেও এটি দরকার)। সার্ভার কম্পোনেন্টে ননস পেতে `x-nonce` হেডার।
 */
function withCsp(req: NextRequest): NextResponse {
  const mode = cspMode(process.env.CSP_MODE)
  if (mode === 'off') return NextResponse.next()

  const nonce = btoa(crypto.randomUUID())
  const csp = buildCsp({
    nonce,
    dev: process.env.NODE_ENV !== 'production',
    https: isHttps(req),
    vercel: !!process.env.VERCEL,
    frameAncestors: parseFrameAncestors(process.env.CSP_FRAME_ANCESTORS),
  })

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('content-security-policy', csp)

  const res = NextResponse.next({ request: { headers: requestHeaders } })
  res.headers.set(mode === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', csp)
  res.headers.set('x-nonce', nonce)
  return res
}

export function middleware(req: NextRequest) {
  // পুরনো বাংলা-ফিল্টার URLগুলোকে ASCII ক্যানোনিকাল রূপে একবার রিরাইট (৩০৮)।
  // canonicalPublicPath ক্যানোনিকাল URL-এ null ফেরত দেয় — তাই লুপ অসম্ভব।
  if (req.method === 'GET') {
    const canonical = canonicalPublicPath(req.nextUrl)
    if (canonical) return NextResponse.redirect(new URL(canonical, req.nextUrl), 308)
  }
  const res = withCsp(req)
  if (!req.cookies.get(GUEST_COOKIE)) {
    const value = 'g-' + crypto.randomUUID().replace(/-/g, '').slice(0, 24)
    res.cookies.set(GUEST_COOKIE, value, {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      secure: isHttps(req),
      maxAge: 60 * 60 * 24 * 365 * 2,
    })
  }
  return res
}

export const config = {
  // স্ট্যাটিক ফাইলগুলো মিডলওয়্যার পার হয় না — ছবি/ফন্ট/ম্যানিফেস্টে অযথা কুকি-সেট ও ল্যাটেন্সি নেই
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|uploads|seed|brand|illustrations|fonts|manifest.webmanifest|robots.txt|sitemap.xml).*)',
  ],
}
