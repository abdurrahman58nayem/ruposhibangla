import type { Metadata } from 'next'
import PasswordResetForm from '@/components/PasswordResetForm'

export const metadata: Metadata = {
  title: 'পাসওয়ার্ড ভুলে গেছেন?',
  robots: { index: false, follow: true },
}

export default function Page() {
  return (
    <div className="container-pb py-10">
      <PasswordResetForm mode="forgot" />
    </div>
  )
}
