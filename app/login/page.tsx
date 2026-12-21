import type { Metadata } from 'next'
import AuthForm from '@/components/AuthForm'
import { getReadyRepo } from '@/lib/repo'
import { isSetupOpen } from '@/lib/setup'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'লগইন',
  robots: { index: false, follow: true },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams
  const setupOpen = isSetupOpen(await (await getReadyRepo()).listUsers())
  return (
    <div className="container-pb py-10">
      <AuthForm
        mode="login"
        next={sp.next || '/'}
        setupOpen={setupOpen}
        notice={sp.reset === '1' ? 'পাসওয়ার্ড বদলে গেছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।' : undefined}
      />
    </div>
  )
}
