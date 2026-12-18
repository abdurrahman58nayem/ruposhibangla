'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Leaf, Loader2, ShieldCheck, TriangleAlert } from 'lucide-react'

/**
 * প্রথম অ্যাডমিন তৈরির ফর্ম — শুধু ইমেইল ও পাসওয়ার্ড।
 * সফল হলে সাথে সাথে লগইন হয়ে /admin-এ নিয়ে যায়।
 */
export default function SetupForm({ tokenRequired = false }: { tokenRequired?: boolean }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('দুইবার লেখা পাসওয়ার্ড মেলেনি')
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, confirm, token }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'সমস্যা হয়েছে')
      router.push(data.redirect || '/admin')
      router.refresh()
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
          <ShieldCheck size={26} />
        </span>
        <h1 className="text-2xl font-bold text-forest-900">প্রথম অ্যাডমিন তৈরি করুন</h1>
        <p className="mt-1 text-sm text-black/55">
          এই সাইটে এখনো কোনো অ্যাডমিন নেই। নিচের ইমেইল ও পাসওয়ার্ড দিয়েই আপনি অ্যাডমিন হবেন।
        </p>
      </div>

      <div className="mb-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
        <TriangleAlert size={16} className="mt-0.5 shrink-0" />
        <p>
          <span className="font-semibold">সতর্কতা:</span> যে আগে এই ফর্ম পূরণ করবে, সে-ই অ্যাডমিন হবে।
          সাইটের ঠিকানা কাউকে দেওয়ার আগেই এটি সেরে নিন। ফর্মটি একবারই কাজ করে — এরপর{' '}
          <code className="font-mono">/setup</code> চিরতরে বন্ধ হয়ে যাবে।
        </p>
      </div>

      <form onSubmit={submit} className="card space-y-4 p-5">
        {tokenRequired && (
          <div>
            <label className="label" htmlFor="setup-token">
              সেটআপ টোকেন
            </label>
            <input
              id="setup-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="field"
              required
              autoComplete="off"
            />
            <p className="mt-1 text-[11px] text-black/40">
              সার্ভারের <code className="font-mono">SETUP_TOKEN</code> এনভায়রনমেন্টে যে মান দেওয়া আছে সেটি লিখুন
            </p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="setup-email">
            ইমেইল
          </label>
          <input
            id="setup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
            required
            maxLength={120}
            placeholder="name@example.com"
            autoComplete="email"
          />
          <p className="mt-1 text-[11px] text-black/40">এই ইমেইল দিয়েই পরে লগইন করবেন</p>
        </div>
        <div>
          <label className="label" htmlFor="setup-password">
            পাসওয়ার্ড
          </label>
          <input
            id="setup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
            required
            minLength={8}
            maxLength={80}
            autoComplete="new-password"
          />
          <p className="mt-1 text-[11px] text-black/40">কমপক্ষে ৮ অক্ষর</p>
        </div>
        <div>
          <label className="label" htmlFor="setup-confirm">
            পাসওয়ার্ড আবার লিখুন
          </label>
          <input
            id="setup-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="field"
            required
            minLength={8}
            maxLength={80}
            autoComplete="new-password"
          />
        </div>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Loader2 size={17} className="animate-spin" />}
          অ্যাডমিন অ্যাকাউন্ট তৈরি করুন
        </button>

        <p className="text-center text-sm text-black/55">
          <Link href="/login" className="inline-flex items-center gap-1 font-medium text-forest-700 hover:underline">
            <Leaf size={14} /> লগইন পাতায় ফিরে যান
          </Link>
        </p>
      </form>
    </div>
  )
}
