import type { Metadata } from 'next'
import AuthForm from '@/components/AuthForm'
import { getReadyRepo } from '@/lib/repo'
import { isSetupOpen } from '@/lib/setup'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'অ্যাকাউন্ট খুলুন',
  robots: { index: false, follow: true },
}

export default async function Page() {
  const setupOpen = isSetupOpen(await (await getReadyRepo()).listUsers())
  return (
    <div className="container-pb py-10">
      <AuthForm mode="register" next="/" setupOpen={setupOpen} />
    </div>
  )
}
