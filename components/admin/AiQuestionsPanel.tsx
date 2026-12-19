'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Send, CheckCircle2 } from 'lucide-react'
import type { AiQuestion } from '@/lib/types'
import { timeAgoBn, toBn } from '@/lib/utils'

const STATUS: { id: AiQuestion['status']; label: string }[] = [
  { id: 'new', label: 'নতুন প্রশ্ন' },
  { id: 'ai_checking', label: 'এআই যাচাই করছে' },
  { id: 'admin_review', label: 'অ্যাডমিন পর্যালোচনায়' },
  { id: 'answer_ready', label: 'উত্তর প্রস্তুত' },
  { id: 'answered', label: 'উত্তর জানানো হয়েছে' },
  { id: 'need_info', label: 'অতিরিক্ত তথ্য প্রয়োজন' },
  { id: 'resolved', label: 'সমাধান সম্পন্ন' },
]

export default function AiQuestionsPanel({ initial }: { initial: AiQuestion[] }) {
  const router = useRouter()
  const [items, setItems] = useState(initial)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const saving = useRef(false)

  async function patch(id: string, body: Partial<AiQuestion>) {
    if (saving.current) return
    saving.current = true
    setBusy(id)
    setError('')
    try {
      const res = await fetch(`/api/ai/questions/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || 'সংরক্ষণ করা যায়নি')
      if (data.question) {
        setItems((prev) => prev.map((q) => (q.id === id ? data.question : q)))
      }
      if (body.answer) setEditing(null)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সংযোগে সমস্যা হয়েছে')
    } finally {
      saving.current = false
      setBusy('')
    }
  }

  const pending = items.filter((q) => q.status !== 'answered' && q.status !== 'resolved')

  return (
    <div>
      <h2 className="text-lg font-bold text-forest-900">এআই প্রশ্ন পর্যালোচনা</h2>
      <p className="mb-4 text-xs text-black/50">
        এআই যে প্রশ্নের নির্ভরযোগ্য উত্তর দিতে পারেনি — সেগুলো এখানে। উত্তর প্রকাশ করলে প্রশ্নকারী
        নোটিফিকেশন ও ট্র্যাকিং লিংক পাবেন। ({toBn(pending.length)}টি অপেক্ষমান / মোট {toBn(items.length)})
      </p>

      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      <div className="space-y-3">
        {items.map((q) => (
          <div key={q.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-semibold text-forest-800">
                {STATUS.find((s) => s.id === q.status)?.label || q.status}
              </span>
              <span className="text-[11px] text-black/40">{timeAgoBn(q.createdAt)}</span>
              {q.userName && <span className="text-[11px] text-black/45">· {q.userName}</span>}
              <span className="ml-auto text-[10px] text-black/35">কোড: {q.trackCode}</span>
            </div>

            <p className="mt-2 text-sm font-semibold text-forest-900">{q.question}</p>
            {q.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={q.imageUrl} alt="" className="mt-2 max-h-48 rounded-lg object-contain" />
            )}
            {q.aiAnalysis && (
              <p className="mt-2 rounded-xl bg-forest-50/70 p-2 text-[11px] text-forest-900">
                <b>এআই-এর প্রাথমিক বিশ্লেষণ:</b> {q.aiAnalysis}
              </p>
            )}
            {q.missingInfo && (
              <p className="mt-1 text-[11px] text-black/45">কী পাওয়া যায়নি: {q.missingInfo}</p>
            )}

            {q.answer && editing !== q.id ? (
              <div className="mt-3 rounded-xl bg-emerald-50 p-3">
                <p className="text-[11px] font-semibold text-emerald-800">প্রকাশিত উত্তর</p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-black/75">{q.answer}</p>
                <p className="mt-1 text-[10px] text-black/45">{q.answeredBy}</p>
                <button disabled={!!busy} onClick={() => { setDraft({ ...draft, [q.id]: q.answer || '' }); setEditing(q.id) }} className="btn-soft mt-2 px-3 py-1.5 text-xs">উত্তর সংশোধন</button>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <textarea
                  value={draft[q.id] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [q.id]: e.target.value })}
                  rows={3}
                  maxLength={12000}
                  aria-label="বিশেষজ্ঞের উত্তর"
                  disabled={!!busy}
                  className="field resize-none"
                  placeholder="নির্ভরযোগ্য উৎস খুঁজে উত্তর লিখুন…"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => patch(q.id, { answer: draft[q.id] || '', status: 'answered' })}
                    className="btn-primary px-3 py-1.5 text-xs"
                    disabled={!!busy || !(draft[q.id] || '').trim()}
                  >
                    {busy === q.id ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} উত্তর প্রকাশ
                  </button>
                  <button
                    onClick={() => patch(q.id, { status: 'admin_review' })}
                    className="btn-soft px-3 py-1.5 text-xs"
                    disabled={!!busy}
                  >
                    পর্যালোচনায় নিন
                  </button>
                  <button
                    onClick={() => patch(q.id, { status: 'need_info' })}
                    className="btn-soft px-3 py-1.5 text-xs"
                    disabled={!!busy}
                  >
                    অতিরিক্ত তথ্য চাই
                  </button>
                  <button
                    onClick={() => patch(q.id, { status: 'resolved' })}
                    className="ml-auto rounded-full p-1.5 text-black/40 hover:bg-emerald-50 hover:text-emerald-700"
                    title="পর্যালোচনা বন্ধ করুন (প্রশ্ন মুছবে না)"
                    disabled={!!busy}
                  >
                    <CheckCircle2 size={15} />
                  </button>
                </div>
              </div>
            )}
            <label className="mt-2 flex items-center gap-2 text-[11px] text-black/55">
              <input type="checkbox" checked={!!q.suggestToKnowledgeBase} disabled={!!busy}
                onChange={(e) => patch(q.id, { suggestToKnowledgeBase: e.target.checked })} />
              জ্ঞানভান্ডারে যুক্ত করার সুপারিশ (স্বয়ংক্রিয়ভাবে যুক্ত হবে না)
            </label>
          </div>
        ))}
        {!items.length && (
          <div className="card p-8 text-center text-sm text-black/50">কোনো প্রশ্ন জমা পড়েনি।</div>
        )}
      </div>
    </div>
  )
}
