'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Send, SendHorizontal, ImagePlus, Loader2, X, Info } from 'lucide-react'
import type { SiteSettings } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MAX_AI_HISTORY, MAX_AI_MESSAGE, MAX_AI_TURN } from '@/lib/ai/limits'

/**
 * API রেসপন্স পড়ে JSON হিসেবে ফেরত দেয়। সার্ভার/প্ল্যাটফর্ম-স্তরের ত্রুটির কাঁচা
 * টেক্সট (যেমন "An error o…") JSON.parse-এর SyntaxError তৈরি করে যা ইউজারকে
 * কাঁচা এরর দেখাত — এখানে সেটি বাংলা বার্তায় রূপান্তর হয়।
 */
type JsonLike = Awaited<ReturnType<Response['json']>>
async function readJson(res: Response): Promise<JsonLike> {
  const text = await res.text().catch(() => '')
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    if (!res.ok) throw new Error(`সার্ভার সমস্যা হয়েছে (HTTP ${res.status})। কিছুক্ষণ পর আবার চেষ্টা করুন।`)
    throw new Error('সার্ভার থেকে অপ্রত্যাশিত উত্তর এসেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।')
  }
}

type Msg = {
  id: string
  role: 'ai' | 'user'
  text: string
  image?: string
  sources?: { title: string; href: string; type: string }[]
  matches?: { slug: string; name: string; scientificName: string; image: string; href: string; score: number }[]
  mode?: 'llm' | 'local'
  /** এআই নিশ্চিত নয় — বিশেষজ্ঞের কাছে পাঠানোর প্রস্তাব */
  lowConfidence?: boolean
  /** উত্তরে কী কী তথ্য পাওয়া যায়নি */
  missingInfo?: string
  question?: string
  /** পরবর্তী প্রশ্নের পরামর্শ */
  followUps?: string[]
  escalated?: string
  questionImage?: string
  imageUploadFailed?: boolean
  error?: boolean
  escalationError?: string
}

const SUGGESTIONS = [
  'দোয়েল সম্পর্কে সব কিছু বলুন',
  'সুন্দরবনে কী কী প্রাণী আছে?',
  'বাংলাদেশের বিপন্ন প্রজাতি কোনগুলো?',
  'কবির চোখে কোকিল কেমন?',
  'গ্রামবাংলার গাছপালা কী কী?',
  'ইলিশ কেন নদীতে ওঠে?',
]

/** ছবি থেকে প্রধান রং বের করা (ক্যানভাস দিয়ে — সার্ভারে পাঠানোর জন্য) */
function extractPalette(file: File): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new window.Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 40
        canvas.height = 40
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve([])
        ctx.drawImage(img, 0, 0, 40, 40)
        const data = ctx.getImageData(0, 0, 40, 40).data
        const buckets = new Map<string, { r: number; g: number; b: number; n: number }>()
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          const key = `${r >> 5}-${g >> 5}-${b >> 5}`
          const cur = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 }
          cur.r += r; cur.g += g; cur.b += b; cur.n += 1
          buckets.set(key, cur)
        }
        const colors = [...buckets.values()]
          .sort((a, b) => b.n - a.n)
          .slice(0, 5)
          .map((c) => {
            const r = Math.round(c.r / c.n), g = Math.round(c.g / c.n), b = Math.round(c.b / c.n)
            return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
          })
        resolve(colors)
      } catch {
        resolve([])
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve([])
    }
    img.src = url
  })
}

export default function AiChat({ settings }: { settings: SiteSettings }) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 'm0',
      role: 'ai',
      text: `${settings.aiIntro}\n\nযেমন জিজ্ঞেস করতে পারেন: “দোয়েল কোথায় দেখা যায়?”, “বাঘ কেন বিপন্ন?”, “কবির চোখে কোকিল” — অথবা কোনো ছবি দিন, আমি চেষ্টা করব চিনতে।`,
    },
  ])
  const [input, setInput] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [palette, setPalette] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [notice, setNotice] = useState('')
  const [escalating, setEscalating] = useState<string[]>([])
  const busyRef = useRef(false)
  const selection = useRef(0)
  const blobUrls = useRef(new Set<string>())
  const escalatingRef = useRef(new Set<string>())
  useEffect(() => {
    const urls = blobUrls.current
    return () => { for (const url of urls) URL.revokeObjectURL(url) }
  }, [])
  // Replaced/removed previews are released promptly; transcript images remain until unmount.
  useEffect(() => {
    const active = new Set([imageUrl, ...messages.map((m) => m.image)])
    for (const url of blobUrls.current) if (!active.has(url)) {
      URL.revokeObjectURL(url)
      blobUrls.current.delete(url)
    }
  }, [imageUrl, messages])
  const fileRef = useRef<HTMLInputElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  async function pickImage(file: File | null) {
    if (!file || busyRef.current) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setNotice('৮ মেগাবাইটের মধ্যে JPEG, PNG, WebP, GIF বা AVIF ছবি দিন।')
      return
    }
    setNotice('')
    const id = ++selection.current
    const url = URL.createObjectURL(file)
    blobUrls.current.add(url)
    setImage(file)
    setImageUrl(url)
    setPalette([])
    setPreparing(true)
    const colors = await extractPalette(file)
    if (selection.current === id) {
      setPalette(colors)
      setPreparing(false)
      if (!colors.length) setNotice('ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।')
    }
  }

  function clearImage() {
    selection.current++
    setPreparing(false)
    setImage(null)
    setImageUrl(null)
    setPalette([])
    if (fileRef.current) fileRef.current.value = ''
  }

  async function send(text?: string) {
    const message = (text ?? input).trim()
    if ((!message && !image) || busyRef.current || preparing) return
    if (message.length > MAX_AI_MESSAGE) { setNotice('প্রশ্ন সর্বোচ্চ ৫০০ অক্ষরের মধ্যে লিখুন।'); return }
    if (!message && !palette.length) { setNotice('ছবিটি পড়া যায়নি। অন্য ছবি দিন বা প্রশ্ন লিখুন।'); return }
    busyRef.current = true
    setNotice('')
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', text: message || 'এই ছবিটি দেখুন', image: imageUrl || undefined }
    setMessages((m) => [...m, userMsg])
    setInput('')
    setBusy(true)

    let uploadedImage = ''
    let imageUploadFailed = false
    // ছবি থাকলে আগে আপলোড (R2/লোকাল) — পরে রঙের তথ্য দিয়ে প্রশ্ন পাঠানো হবে
    if (image && !String(imageUrl).startsWith('http')) {
      try {
        const fd = new FormData()
        fd.append('file', image)
        const res = await fetch('/api/upload', { method: 'POST', body: fd })
        const data = await readJson(res)
        if (!res.ok || typeof data?.url !== 'string' || !data.url) throw new Error('upload failed')
        uploadedImage = data.url
        setMessages((m) => m.map((x) => (x.id === userMsg.id ? { ...x, image: data.url } : x)))
      } catch {
        imageUploadFailed = true
      }
    }

    // আগের কয়েকটি বার্তা — “এর খাদ্য কী?” রকম প্রশ্নে প্রসঙ্গ বোঝার জন্য
    const history = messages
      .filter((m) => m.id !== 'm0' && !m.error && m.text.trim())
      .slice(-MAX_AI_HISTORY)
      .map((m) => ({ role: m.role, content: m.text.slice(0, MAX_AI_TURN) }))

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, palette, history }),
      })
      const data = await readJson(res)
      if (!res.ok) throw new Error(data.error || 'এখন উত্তর দেওয়া যাচ্ছে না। একটু পরে চেষ্টা করুন।')
      const previous = [...history].reverse().find((h) => h.role === 'user')?.content
      const question = message || (image ? 'এই ছবির প্রাণী বা উদ্ভিদটি চিনতে পারছি না' : '')
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: 'ai',
          text: data.answer || 'দুঃখিত, উত্তর তৈরি করতে পারিনি।',
          sources: data.sources,
          matches: data.imageMatches,
          mode: data.mode,
          lowConfidence: !!data.lowConfidence,
          missingInfo: typeof data.missingInfo === 'string' ? data.missingInfo : '',
          followUps: Array.isArray(data.followUps) ? data.followUps.filter((f: unknown): f is string => typeof f === 'string').slice(0, 4) : [],
          question: previous ? `আগের প্রশ্ন: ${previous.slice(0, 440)}\nবর্তমান প্রশ্ন: ${question}` : question,
          questionImage: uploadedImage,
          imageUploadFailed,
        },
      ])
      clearImage()
    } catch (err) {
      setMessages((m) => [...m.map((x) => x.id === userMsg.id ? { ...x, error: true } : x), { id: `a-err-${Date.now()}`, role: 'ai', error: true, text: err instanceof Error ? err.message : 'সংযোগে সমস্যা হয়েছে, একটু পরে চেষ্টা করুন।' }])
    } finally {
      busyRef.current = false
      setBusy(false)
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    }
  }

  async function escalate(msg: Msg) {
    const msgId = msg.id
    if (escalatingRef.current.has(msgId)) return
    escalatingRef.current.add(msgId)
    setEscalating([...escalatingRef.current])
    setMessages((items) => items.map((m) => m.id === msgId ? { ...m, escalationError: '' } : m))
    try {
      const res = await fetch('/api/ai/questions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: (msg.question || 'প্রশ্ন পাঠানো হয়েছে').slice(0, 1000),
          imageUrl: msg.questionImage || '',
          aiAnalysis: msg.text.slice(0, 6000),
          missingInfo: (msg.missingInfo || 'তথ্যভাণ্ডারে যথেষ্ট প্রসঙ্গ পাওয়া যায়নি').slice(0, 1500),
        }),
      })
      const data = await readJson(res)
      if (!res.ok || !data?.trackCode) throw new Error(data.error || 'প্রশ্ন পাঠানো যায়নি। আবার চেষ্টা করুন।')
      if (data.trackCode) {
        setMessages((m) => m.map((x) => (x.id === msgId ? { ...x, escalated: data.trackCode } : x)))
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'প্রশ্ন পাঠানো যায়নি। আবার চেষ্টা করুন।'
      setMessages((items) => items.map((m) => m.id === msgId ? { ...m, escalationError: message } : m))
    } finally {
      escalatingRef.current.delete(msgId)
      setEscalating([...escalatingRef.current])
    }
  }

  const lastAiId = [...messages].reverse().find((m) => m.role === 'ai')?.id

  return (
    <div className="card w-full min-w-0 overflow-hidden">
      <div role="log" aria-live="polite" aria-label="কথোপকথন" className="max-h-[62vh] space-y-4 overflow-y-auto p-4 sm:p-6">
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'min-w-0 max-w-[88%] break-words rounded-2xl px-4 py-3 text-[14px] leading-relaxed',
                m.role === 'user' ? 'bg-forest-700 text-white' : 'bg-forest-50 text-black/80',
              )}
            >
              {m.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.image} alt="আপলোড" className="mb-2 max-h-56 w-full rounded-xl object-cover" />
              )}
              <p className="whitespace-pre-wrap break-words">{m.text}</p>

              {!!m.matches?.length && (
                <div className="mt-3 space-y-2">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-forest-700">
                    <Info size={12} /> ছবির রঙের সাথে মিলে যাওয়া সম্ভাব্য প্রজাতি
                  </p>
                  {m.matches.map((mm) => (
                    <Link
                      key={mm.slug}
                      href={mm.href}
                      className="flex items-center gap-2 rounded-xl bg-white p-2 text-black/80 transition hover:bg-white/80"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mm.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold">{mm.name}</span>
                        <span className="block truncate text-[11px] italic text-black/50">{mm.scientificName}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {!!m.sources?.length && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.sources.map((s, i) => (
                    <Link
                      key={i}
                      href={s.href}
                      className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-forest-800 hover:bg-white"
                    >
                      {s.title}
                    </Link>
                  ))}
                </div>
              )}

              {/* পরবর্তী প্রশ্নের পরামর্শ — সর্বশেষ উত্তরের নিচে */}
              {m.role === 'ai' && m.id === lastAiId && !!m.followUps?.length && !busy && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.followUps.map((f) => (
                    <button
                      key={f}
                      onClick={() => void send(f)}
                      disabled={preparing}
                      className="rounded-full border border-forest-200 bg-white px-2.5 py-1 text-[11px] font-medium text-forest-800 transition hover:bg-forest-100"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}

              {m.mode === 'local' && m.role === 'ai' && (
                <p className="mt-2 text-[10px] text-black/40">— সাইটের নিজস্ব তথ্যভাণ্ডার থেকে; বাহ্যিক ভাষা-মডেল ব্যবহার হয়নি</p>
              )}

              {m.imageUploadFailed && (
                <p role="alert" className="mt-2 text-xs text-red-700">ছবি আপলোড হয়নি। বিশেষজ্ঞের কাছে ছবিটি যাবে না—শুধু প্রশ্ন ও রঙের মিল যাবে। ছবি সংযুক্ত করতে আবার চেষ্টা করুন।</p>
              )}

              {/* এআই অনিশ্চিত — বিশেষজ্ঞের কাছে পাঠানোর পথ */}
              {m.role === 'ai' && m.lowConfidence && (
                <div className="mt-3 rounded-xl border border-earth-200 bg-earth-50/70 p-3">
                  <p className="text-[11px] leading-relaxed text-earth-900">
                    এই প্রশ্নের নির্ভরযোগ্য উত্তর দিতে আরও যাচাই প্রয়োজন। চাইলে প্রশ্নটি রূপসী বাংলার
                    বিশেষজ্ঞ/অ্যাডমিন টিমের কাছে পাঠান।
                  </p>
                  {m.missingInfo && <p className="mt-1 text-[10px] leading-relaxed text-earth-900/70">কারণ: {m.missingInfo}</p>}
                  {m.escalationError && <p role="alert" className="mt-1 text-xs text-red-700">{m.escalationError}</p>}
                  {m.escalated ? (
                    <Link
                      href={`/ai/q/${m.escalated}`}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-forest-700 px-3 py-1.5 text-[11px] font-semibold text-white"
                    >
                      <SendHorizontal size={12} /> উত্তর ট্র্যাক করুন
                    </Link>
                  ) : (
                    <button
                      onClick={() => void escalate(m)}
                      disabled={escalating.includes(m.id)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-earth-500 px-3 py-1.5 text-[11px] font-semibold text-white"
                    >
                      {escalating.includes(m.id) ? <Loader2 size={12} className="animate-spin" /> : <SendHorizontal size={12} />} বিশেষজ্ঞের কাছে পাঠান
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl bg-forest-50 px-4 py-3 text-sm text-forest-800">
              <Loader2 size={15} className="animate-spin" /> ভাবছি…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-black/5 bg-white p-3">
        {notice && <p role="alert" className="mb-2 text-xs text-red-700">{notice}</p>}
        {preparing && <p role="status" className="mb-2 text-xs text-forest-700">ছবির রং পড়ছি…</p>}
        {imageUrl && (
          <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-xl bg-forest-50 p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
            <span className="min-w-0 max-w-[100px] truncate text-[11px] text-black/60 sm:max-w-[160px]">{image?.name}</span>
            <div className="flex gap-0.5">
              {palette.slice(0, 4).map((c) => (
                <span key={c} className="h-4 w-4 rounded-full border border-white" style={{ background: c }} />
              ))}
            </div>
            <button onClick={clearImage} disabled={busy} className="rounded-full p-1 hover:bg-black/5" aria-label="সরিয়ে দিন">
              <X size={14} />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            disabled={busy}
            className="hidden"
            onChange={(e) => pickImage(e.target.files?.[0] || null)}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-black/10 text-forest-700 transition hover:bg-forest-50"
            aria-label="ছবি যোগ করুন"
          >
            <ImagePlus size={19} />
          </button>
          <textarea
            value={input}
            maxLength={MAX_AI_MESSAGE}
            aria-label="আপনার প্রশ্ন"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send()
              }
            }}
            rows={1}
            placeholder="প্রকৃতি নিয়ে যেকোনো প্রশ্ন করুন…"
            className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none rounded-2xl border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-forest-400"
          />
          <button
            onClick={() => void send()}
            disabled={busy || preparing || (!input.trim() && !image)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest-700 text-white transition hover:bg-forest-800 disabled:opacity-40"
            aria-label="পাঠান"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>

        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => void send(s)}
              disabled={busy || preparing}
              className="whitespace-nowrap rounded-full border border-forest-100 bg-white px-3 py-1 text-[11px] text-forest-800 transition hover:bg-forest-50"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
