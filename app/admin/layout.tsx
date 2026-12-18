import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ADMIN_ROLES } from '@/lib/admin-guard'
import { getReadyRepo } from '@/lib/repo'
import AdminNav from '@/components/admin/AdminNav'
import LogoutButton from '@/components/admin/LogoutButton'
import { ShieldAlert, ArrowLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'অ্যাডমিন প্যানেল',
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()

  /**
   * লগইন ছাড়া অ্যাডমিন পাতা রেন্ডারই হয় না — সরাসরি /login-এ পাঠানো হয়।
   *
   * আগে এখানে একটি “লগইন করুন” বার্তা দেখানো হতো (HTTP 200)। কিন্তু লেআউট ও পাতা
   * সমান্তরালে রেন্ডার হওয়ায় পাতার সার্ভার-কোড তখনো চলত (যেমন /admin/species-এ
   * ৩০০টি প্রজাতির তালিকা DB থেকে এনে HTML-এর RSC পেলোডে ঢুকে যেত)। রিডাইরেক্ট
   * করলে পেলোডে কোনো ডেটা যায় না।
   */
  if (!session) redirect('/login?next=/admin')

  if (!ADMIN_ROLES.includes(session.role)) {
    return (
      <div className="container-pb py-16">
        <div className="mx-auto max-w-md card p-8 text-center">
          <ShieldAlert size={40} className="mx-auto mb-3 text-amber-600" />
          <h1 className="text-xl font-bold text-forest-900">অ্যাডমিন প্যানেল</h1>
          <p className="mt-2 text-sm text-black/60">আপনার অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই।</p>
          <Link href="/" className="mt-3 inline-flex items-center gap-1 text-xs text-black/45 hover:underline">
            <ArrowLeft size={12} /> সাইটে ফিরুন
          </Link>
        </div>
      </div>
    )
  }

  const repo = await getReadyRepo()
  const stats = await repo.stats()

  return (
    <div className="container-pb py-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-forest-900 sm:text-2xl">অ্যাডমিন প্যানেল</h1>
          <p className="text-xs text-black/50">স্বাগতম, {session.name} (@{session.username})</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link href="/" className="btn-outline px-3 py-1.5">সাইট দেখুন</Link>
          <Link href="/share" className="btn-outline px-3 py-1.5">নতুন পোস্ট</Link>
          <LogoutButton className="btn-outline px-3 py-1.5 text-red-600" />
        </div>
      </div>

      <AdminNav pending={stats.pending} aiPending={stats.aiPending} reports={stats.reports} />

      <div className="mt-5">{children}</div>
    </div>
  )
}
