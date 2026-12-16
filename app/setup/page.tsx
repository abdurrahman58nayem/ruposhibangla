import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import SetupForm from '@/components/SetupForm'
import { getReadyRepo } from '@/lib/repo'
import { isSetupOpen, setupTokenRequired } from '@/lib/setup'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'প্রথম অ্যাডমিন তৈরি',
  // সার্চ ইঞ্জিনে যেন এই পাতা না ওঠে
  robots: { index: false, follow: false },
}

/**
 * প্রথম অ্যাডমিন তৈরির পাতা — ডেটাবেজে অ্যাডমিন না থাকলেই কেবল দেখা যায়।
 * একবার অ্যাডমিন তৈরি হয়ে গেলে পাতাটি ৪০৪ দেয় (আর কখনো খোলে না)।
 */
export default async function Page() {
  const repo = await getReadyRepo()
  if (!isSetupOpen(await repo.listUsers())) notFound()

  return (
    <div className="container-pb py-10">
      <SetupForm tokenRequired={setupTokenRequired(process.env.SETUP_TOKEN)} />
    </div>
  )
}
