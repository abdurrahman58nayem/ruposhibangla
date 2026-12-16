'use client'

import { useState } from 'react'
import Link from 'next/link'
import { KeyRound, Leaf, Loader2 } from 'lucide-react'

/**
 * পাসওয়ার্ড রিসেটের দুটি ধাপ:
 *  - `forgot`: ইমেইল দিন → সার্ভার লিংক পাঠায় (অ্যাকাউন্ট আছে কি না তা জানায় না)
 *  - `reset`: ইমেইলের লিংকের টোকেন দিয়ে নতুন পাসওয়ার্ড দিন
 */
export default function PasswordResetForm({ mode, token = '' }: { mode: 'forgot' | 'reset'; token?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (mode === 'reset' && password !== confirm) {
      setError('দুইবার লেখা পাসওয়ার্ড মেলেনি')
      return
    }
    setBusy(true)
    try {
      const res = await fetch(mode === 'forgot' ? '/api/auth/forgot-password' : '/api/auth/reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(mode === 'forgot' ? { email } : { token, password, confirm }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'সমস্যা হয়েছে')
      setDone(
        mode === 'forgot'
          ? data.message || 'রিসেট লিংক পাঠানো হয়েছে।'
          : 'পাসওয়ার্ড বদলে গেছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
      )
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-forest-700 text-white">
          <KeyRound size={26} />
        </span>
        <h1 className="text-2xl font-bold text-forest-900">
          {mode === 'forgot' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'নতুন পাসওয়ার্ড দিন'}
        </h1>
        <p className="mt-1 text-sm text-black/55">
          {mode === 'forgot'
            ? 'অ্যাকাউন্টের ইমেইল দিন — সেখানে রিসেট লিংক পাঠানো হবে।'
            : 'লিংকটি ৩০ মিনিট পর্যন্ত কার্যকর এবং একবারই ব্যবহার করা যাবে।'}
        </p>
      </div>

      {done ? (
        <div className="card space-y-4 p-5">
          <p className="rounded-xl bg-forest-50 px-3 py-2.5 text-sm leading-relaxed text-forest-900">{done}</p>
          <Link href="/login" className="btn-primary block w-full py-3 text-center">
            লগইন পাতায় যান
          </Link>
        </div>
      ) : mode === 'reset' && !token ? (
        <div className="card space-y-4 p-5">
          <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
            লিংকটিতে টোকেন নেই। ইমেইলের লিংকটি পুরোটা কপি করে আবার চেষ্টা করুন।
          </p>
          <Link href="/forgot-password" className="btn-outline block w-full py-3 text-center">
            নতুন লিংক নিন
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="card space-y-4 p-5">
          {mode === 'forgot' ? (
            <div>
              <label className="label" htmlFor="reset-email">
                ইমেইল
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
                required
                maxLength={120}
                placeholder="name@example.com"
                autoComplete="email"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="reset-password">
                  নতুন পাসওয়ার্ড
                </label>
                <input
                  id="reset-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <p className="mt-1 text-[11px] text-black/40">কমপক্ষে ৬ অক্ষর</p>
              </div>
              <div>
                <label className="label" htmlFor="reset-confirm">
                  পাসওয়ার্ড আবার লিখুন
                </label>
                <input
                  id="reset-confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="field"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </div>
            </>
          )}

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy && <Loader2 size={17} className="animate-spin" />}
            {mode === 'forgot' ? 'রিসেট লিংক পাঠান' : 'পাসওয়ার্ড বদলান'}
          </button>

          <p className="text-center text-sm text-black/55">
            <Link href="/login" className="inline-flex items-center gap-1 font-medium text-forest-700 hover:underline">
              <Leaf size={14} /> লগইন পাতায় ফিরে যান
            </Link>
          </p>
        </form>
      )}
    </div>
  )
}
