import { NextResponse, type NextRequest } from 'next/server'
import { canEnterAdmin, verifySessionEdge } from '@/lib/session-edge'

const GUEST_COOKIE = 'pb_guest'
const SESSION_COOKIE = 'pb_session'

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  /**
   * § নিরাপত্তা — অ্যাডমিন পাতা আগেভাগে আটকানো।
   *
   * শুধু `app/admin/layout.tsx`-এ চেক করলে যথেষ্ট নয়: Next.js layout ও page
   * একসাথে রেন্ডার করে, তাই লেআউট “অনুমতি নেই” ফেরত দিলেও পেজের ডেটা RSC
   * payload-এ ক্লায়েন্টে চলে যাচ্ছিল। এখানে অননুমোদিত রিকোয়েস্ট রেন্ডারের
   * আগেই ফেরত পাঠানো হয় — কোনো পেজ কোড চলে না।
   */
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const session = await verifySessionEdge(req.cookies.get(SESSION_COOKIE)?.value)
    if (!session || !canEnterAdmin(session.role)) {
      const url = req.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('next', pathname)
      return NextResponse.redirect(url)
    }
  }

  const res = NextResponse.next()
  if (!req.cookies.get(GUEST_COOKIE)) {
    const value = 'g-' + crypto.randomUUID().replace(/-/g, '').slice(0, 24)
    res.cookies.set(GUEST_COOKIE, value, {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365 * 2,
    })
  }
  return res
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads|seed|brand|robots.txt|sitemap.xml).*)'],
}
