import type { Metadata } from 'next'
import PasswordResetForm from '@/components/PasswordResetForm'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'নতুন পাসওয়ার্ড',
  // টোকেনযুক্ত পাতা সার্চ ইঞ্জিনে যেন না ওঠে
  robots: { index: false, follow: false },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const sp = await searchParams
  return (
    <div className="container-pb py-10">
      <PasswordResetForm mode="reset" token={sp.token || ''} />
    </div>
  )
}
