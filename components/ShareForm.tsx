'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { UploadCloud, X, Loader2, CheckCircle2, ImageIcon, FileText, Camera } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORIES } from '@/lib/categories'
import { VIDEO_UPLOAD_NOTICE } from '@/lib/publishing'

type SpeciesOption = { slug: string; nameBn: string; category: string; group?: string }

/**
 * ছবি/লেখা শেয়ার ফর্ম। ভিডিও ও রিলস আপলোড আপাতত বন্ধ (UI + সার্ভার দুইজায়গায়) —
 * শুধু ছবি ও লেখা জমা করা যায়; আগের রিলস দেখা যায়।
 */
export default function ShareForm({
  initialSpecies = null,
  defaultCategory = '',
  userName = '',
  loggedIn = false,
  defaultKind = 'photo',
}: {
  initialSpecies?: { slug: string; nameBn: string; group: string } | null
  defaultCategory?: string
  userName?: string
  loggedIn?: boolean
  defaultKind?: 'photo' | 'video' | 'reel' | 'note'
}) {
  const router = useRouter()
  // ভিডিও-সম্বন্ধীয় kind এলে ছবি হিসেবেই ধরুন (আপলোড বন্ধ)।
  const [kind, setKind] = useState<'photo' | 'note'>(defaultKind === 'note' ? 'note' : 'photo')
  const [category, setCategory] = useState(() =>
    CATEGORIES.some((c) => c.id === defaultCategory) ? defaultCategory : 'pranijogot',
  )
  const [speciesSlug, setSpeciesSlug] = useState(initialSpecies?.slug || '')
  const [speciesName, setSpeciesName] = useState(initialSpecies?.nameBn || '')
  const [suggestions, setSuggestions] = useState<SpeciesOption[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [location, setLocation] = useState('')
  const [tags, setTags] = useState('')
  const [needsIdentification, setNeedsIdentification] = useState(false)
  const [pending, setPending] = useState(false)
  const [name, setName] = useState(userName)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploaded, setUploaded] = useState<{ url: string; mediaType: 'image' | 'video'; storage: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const lockedName = useRef(initialSpecies?.nameBn || '')

  // পূর্বনির্ধারিত প্রজাতি থাকলে ক্যাটাগরি ওই প্রজাতির গ্রুপ থেকে আসে
  // (আগে 'prani'/'udbhid' সেট হতো — বৈধ GroupId নয়, তাই POST 400 হতো)।
  useEffect(() => {
    if (initialSpecies?.group) setCategory(initialSpecies.group)
  }, [initialSpecies])

  // প্রিভিউ object-URL মুক্ত করুন — নতুন ছবি বা আনমাউন্ট হলে মেমোরি লিক হয় না।
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  // প্রজাতি-অটোকমপ্লিট — ৫০০-অপশনের ড্রপডাউনের বদলে প্রয়োজন অনুযায়ী খোঁজ।
  useEffect(() => {
    const q = speciesName.trim()
    if (q.length < 2 || q === lockedName.current) {
      setSuggestions([])
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/species?q=${encodeURIComponent(q)}&limit=8`, { signal: controller.signal })
        const rows = (await res.json()) as SpeciesOption[]
        if (!controller.signal.aborted) setSuggestions(Array.isArray(rows) ? rows : [])
      } catch {
        if (!controller.signal.aborted) setSuggestions([])
      }
    }, 200)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [speciesName])

  function chooseSpecies(s: SpeciesOption) {
    lockedName.current = s.nameBn
    setSpeciesName(s.nameBn)
    setSpeciesSlug(s.slug)
    if (s.group) setCategory(s.group)
    setSuggestions([])
    setSuggestOpen(false)
  }

  function pick(f: File | null) {
    setError('')
    if (!f) return
    if (f.type.startsWith('video')) {
      setError(VIDEO_UPLOAD_NOTICE)
      return
    }
    if (f.size > 25 * 1024 * 1024) {
      setError('ফাইলটি ২৫ মেগাবাইটের বেশি বড় — ছোট করে আবার চেষ্টা করুন।')
      return
    }
    setFile(f)
    setUploaded(null)
    setPreview(URL.createObjectURL(f))
  }

  async function upload(): Promise<string | null> {
    if (!file) return null
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/upload', { method: 'POST', body: fd })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'আপলোড ব্যর্থ')
    setUploaded({ url: data.url, mediaType: data.mediaType, storage: data.storage })
    return data.url
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!loggedIn && name.trim().length < 2) {
      setError('আপনার নাম দিন (অ্যাকাউন্ট না থাকলেও নাম দিয়েই শেয়ার করা যায়)')
      return
    }
    if (kind !== 'note' && !file && !uploaded) {
      setError('একটি ছবি নির্বাচন করুন')
      return
    }
    if (body.trim().length > 4000) {
      setError('লেখাটি অনেক বড়')
      return
    }
    setBusy(true)
    try {
      const mediaUrl = uploaded?.url || (await upload())
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: kind === 'note' ? 'note' : 'photo',
          group: category,
          needsIdentification,
          title,
          body,
          mediaUrl: mediaUrl || '',
          mediaType: uploaded?.mediaType || 'image',
          location,
          speciesSlug,
          tags: tags.split(/[,#،\s]+/).map((t) => t.trim()).filter(Boolean).slice(0, 10),
          authorName: loggedIn ? 'লগইনকৃত' : name.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'জমা দেওয়া যায়নি')
      if (data.pending) {
        setPending(true)
        setBusy(false)
        return
      }
      setDone(true)
      setTimeout(() => router.push(`/post/${data.post.id}`), 900)
    } catch (e: any) {
      setError(e?.message || 'কিছু একটা সমস্যা হয়েছে')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="card grid place-items-center gap-3 p-10 text-center">
        <CheckCircle2 size={44} className="text-forest-600" />
        <h2 className="text-lg font-bold text-forest-900">ধন্যবাদ! আপনার শেয়ারটি প্রকাশিত হয়েছে</h2>
        <p className="text-sm text-black/55">আপনাকে পোস্ট পাতায় নিয়ে যাওয়া হচ্ছে…</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="card p-5">
      {/* Kind — ছবি ও লেখা; ভিডিও/রিলস আপলোড আপাতত বন্ধ */}
      <div className="mb-3 flex gap-2">
        {(
          [
            { id: 'photo', label: 'ছবি', icon: ImageIcon },
            { id: 'note', label: 'লেখা', icon: FileText },
          ] as const
        ).map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setKind(k.id)}
            className={cn(
              'btn flex-1 text-sm',
              kind === k.id ? 'bg-forest-700 text-white' : 'border border-black/10 bg-white text-black/60 hover:bg-forest-50',
            )}
          >
            <k.icon size={15} /> {k.label}
          </button>
        ))}
      </div>
      <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900">
        {VIDEO_UPLOAD_NOTICE}
      </p>

      {/* Upload */}
      {kind !== 'note' && (
        <div className="mb-4">
          {!preview ? (
            <div>
            <label className="grid cursor-pointer place-items-center gap-2 rounded-2xl border-2 border-dashed border-forest-200 bg-forest-50/40 p-8 text-center transition hover:bg-forest-50">
              <UploadCloud size={30} className="text-forest-600" />
              <span className="text-sm font-medium text-forest-900">ছবি নির্বাচন করুন</span>
              <span className="text-[11px] text-black/45">JPG, PNG, WEBP — সর্বোচ্চ ২৫ মেগাবাইট</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pick(e.target.files?.[0] || null)}
              />
            </label>
            <label className="mx-auto mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-forest-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest-800 transition hover:bg-forest-50">
              <Camera size={14} /> ক্যামেরা দিয়ে সোজে তুলুন
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => pick(e.target.files?.[0] || null)}
              />
            </label>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="প্রিভিউ" className="max-h-80 w-full object-contain" />
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPreview(null)
                  setUploaded(null)
                }}
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white"
                aria-label="সরিয়ে দিন"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Name */}
      {!loggedIn && (
        <div className="mb-4">
          <label className="label">আপনার নাম *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="যেমন: রাহাত হোসেন" maxLength={60} />
          <p className="mt-1 text-[11px] text-black/40">
            অ্যাকাউন্ট ছাড়াই শেয়ার করা যায়। চাইলে{' '}
            <a href="/register" className="text-forest-700 hover:underline">
              অ্যাকাউন্ট খুলে
            </a>{' '}
            সব শেয়ার এক জায়গায় রাখুন ও ফলো পান।
          </p>
        </div>
      )}

      {/* Title + body */}
      <div className="mb-4">
        <label className="label">শিরোনাম</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="যেমন: সকালের কুয়াশায় বাগানের দোয়েল" maxLength={140} />
      </div>
      <div className="mb-4">
        <label className="label">বিবরণ / আপনার মতামত</label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          className="field resize-none"
          placeholder="কোথায়, কখন, কীভাবে তুললেন — আর এই প্রাণী বা গাছ নিয়ে আপনার মনে কী ভাব জাগল…"
        />
      </div>

      {/* Category + species */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">ক্যাটাগরি</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field">
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <label className="label">প্রজাতি (ঐচ্ছিক)</label>
          <input
            value={speciesName}
            onChange={(e) => {
              const value = e.target.value
              setSpeciesName(value)
              if (value !== lockedName.current) setSpeciesSlug('')
              setSuggestOpen(true)
            }}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
            className="field"
            placeholder="নাম লিখে খুঁজুন…"
            maxLength={120}
            autoComplete="off"
          />
          {suggestOpen && suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-black/10 bg-white shadow-xl">
              {suggestions.map((s) => (
                <li key={s.slug}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => chooseSpecies(s)}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-forest-50"
                  >
                    <span className="font-semibold text-forest-900">{s.nameBn}</span>
                    <span className="ml-1.5 text-black/45">{s.category}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <label className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={needsIdentification}
          onChange={(e) => setNeedsIdentification(e.target.checked)}
        />
        <span>
          <b>পরিচয় জানতে চাই</b> — এটি কোন প্রজাতি তা নিশ্চিত নই। সম্প্রদায় প্রস্তাব দিতে পারবে; কোনো প্রস্তাবই
          স্বয়ংক্রিয়ভাবে যাচাইকৃত হবে না, সম্পাদক/বিশেষজ্ঞ পর্যালোচনার পরেই “যাচাইকৃত” দেখাবে।
        </span>
      </label>

      {/* Location + tags */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">স্থান</label>
          <input value={location} onChange={(e) => setLocation(e.target.value)} className="field" placeholder="যেমন: সুন্দরবন, খুলনা" maxLength={120} />
        </div>
        <div>
          <label className="label">ট্যাগ (কমা দিয়ে আলাদা করুন)</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} className="field" placeholder="দোয়েল, বাগান, সকাল" maxLength={200} />
        </div>
      </div>

      {error && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {pending && (
        <p className="mb-3 rounded-xl bg-forest-50 px-3 py-2 text-sm text-forest-800">
          ধন্যবাদ! আপনার পোস্ট পর্যালোচনায় পাঠানো হয়েছে — অনুমোদনের পর এটি ফিডে দেখা যাবে।
        </p>
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full py-3">
        {busy ? <Loader2 size={17} className="animate-spin" /> : <UploadCloud size={17} />}
        {busy ? 'আপলোড হচ্ছে…' : 'প্রকাশ করুন'}
      </button>

      <p className="mt-3 text-center text-[11px] text-black/40">
        শেয়ার করার মানে আপনি সম্মত হচ্ছেন যে ছবিটি আপনার নিজের তোলা অথবা শেয়ার করার অনুমতি আপনার আছে এবং সেটি
        বাংলাদেশের প্রকৃতি-সম্পর্কিত।
      </p>
    </form>
  )
}
