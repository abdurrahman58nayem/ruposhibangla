'use client'

import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { encodeQuery } from '@/lib/navigation'

/**
 * সার্ভার কম্পোনেন্টের GET ফর্মের মতো দেখায়, কিন্তু কোয়েরি `encodeQuery` (ASCII)
 * দিয়ে তৈরি হয় — ঠিকানায় কখনো বাংলা লেখা যায় না। লুকানো ফিল্টার অক্ষত থাকে।
 */
export default function QuerySearchForm({
  action,
  defaultValue = '',
  placeholder,
  hidden = {},
  className = 'mt-4 flex items-center gap-2',
}: {
  action: string
  defaultValue?: string
  placeholder?: string
  hidden?: Record<string, string>
  className?: string
}) {
  const router = useRouter()
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault()
        const value = new FormData(event.currentTarget).get('q')
        const params = new URLSearchParams()
        for (const [key, val] of Object.entries(hidden)) if (val) params.set(key, val)
        const q = String(value || '').trim()
        if (q) params.set('q', encodeQuery(q))
        router.push(q || Object.values(hidden).some(Boolean) ? `${action}?${params.toString()}` : action)
      }}
    >
      <div className="relative flex-1">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/35" />
        <input
          name="q"
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="field pl-9"
        />
      </div>
      <button className="btn-primary shrink-0">খুঁজুন</button>
    </form>
  )
}
