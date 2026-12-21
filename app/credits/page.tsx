import type { Metadata } from 'next'
import Link from 'next/link'
import { allMediaLicenses } from '@/data/seed/media-licenses'
import { toBn } from '@/lib/utils'

export const metadata: Metadata = {
  alternates: { canonical: '/credits' },
  title: 'মিডিয়া ক্রেডিট ও লাইসেন্স',
  description: 'রূপসী বাংলা প্ল্যাটফর্মে ব্যবহৃত ছবি ও মিডিয়ার উৎস, ফটোগ্রাফার, লাইসেন্স ও যাচাইয়ের কারণ।',
}

/** প্রতি পাতায় কতটি সারি — আগে পুরো তালিকা (১,৯১৪টি সারি, ~৯ MB HTML) একসাথে পাঠানো হতো */
const PAGE_SIZE = 200

type StatusFilter = 'all' | 'verified' | 'pending'

export default async function CreditsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>
}) {
  const sp = await searchParams
  const status: StatusFilter = sp.status === 'verified' || sp.status === 'pending' ? sp.status : 'all'

  // MEDIA_LICENSES একটি অ্যারে — Object.entries() ব্যবহার করলে “ফাইল” কলামে
  // ফাইলের নামের বদলে ক্রমিক নম্বর চলে আসত (আগের বাগ)। সরাসরি অ্যারেই ব্যবহার করছি।
  const all = allMediaLicenses().sort((a, b) => Number(a.verified) - Number(b.verified) || a.subject.localeCompare(b.subject))
  const verified = all.filter((m) => m.verified).length
  const pending = all.length - verified
  const filtered = status === 'verified' ? all.filter((m) => m.verified) : status === 'pending' ? all.filter((m) => !m.verified) : all
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const requested = /^\d{1,6}$/.test(sp.page || '') ? Math.max(1, Number(sp.page)) : 1
  const page = Math.min(requested, pages)
  const entries = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const hrefFor = (next: { page?: number; status?: StatusFilter }) => {
    const params = new URLSearchParams()
    const st = next.status ?? status
    if (st !== 'all') params.set('status', st)
    const pg = next.page ?? page
    if (pg > 1) params.set('page', String(pg))
    const qs = params.toString()
    return qs ? `/credits?${qs}` : '/credits'
  }
  const filterChip = (label: string, value: StatusFilter, count: number, tone: string) => (
    <Link
      key={value}
      href={hrefFor({ status: value, page: 1 })}
      aria-current={status === value ? 'page' : undefined}
      className={`rounded-full px-3 py-1 font-medium transition ${status === value ? tone + ' ring-2 ring-forest-700/40' : 'bg-black/5 text-black/60 hover:bg-black/10'}`}
    >
      {label}: {toBn(count)}
    </Link>
  )
  /** পাতার সংখ্যা — বর্তমান পাতার দুপাশে ২টি করে */
  const pageNumbers: number[] = []
  for (let n = Math.max(1, page - 2); n <= Math.min(pages, page + 2); n++) pageNumbers.push(n)
  const pager = (
    <nav aria-label="পাতা" className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
      {page > 1 ? (
        <Link href={hrefFor({ page: page - 1 })} className="rounded-full border border-black/10 px-3 py-1.5 font-medium text-forest-800 hover:bg-forest-50">
          ← আগের
        </Link>
      ) : (
        <span className="rounded-full border border-black/5 px-3 py-1.5 text-black/30">← আগের</span>
      )}
      {pageNumbers[0] > 1 && <span className="px-1 text-black/40">…</span>}
      {pageNumbers.map((n) => (
        <Link
          key={n}
          href={hrefFor({ page: n })}
          aria-current={n === page ? 'page' : undefined}
          className={`min-w-[2rem] rounded-full px-2.5 py-1.5 text-center font-semibold ${n === page ? 'bg-forest-700 text-white' : 'border border-black/10 text-forest-800 hover:bg-forest-50'}`}
        >
          {toBn(n)}
        </Link>
      ))}
      {pageNumbers[pageNumbers.length - 1] < pages && <span className="px-1 text-black/40">…</span>}
      {page < pages ? (
        <Link href={hrefFor({ page: page + 1 })} className="rounded-full border border-black/10 px-3 py-1.5 font-medium text-forest-800 hover:bg-forest-50">
          পরের →
        </Link>
      ) : (
        <span className="rounded-full border border-black/5 px-3 py-1.5 text-black/30">পরের →</span>
      )}
    </nav>
  )

  return (
    <div className="container-pb py-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-2xl font-bold text-forest-900">মিডিয়া ক্রেডিট ও লাইসেন্স</h1>
        <p className="mt-2 text-sm leading-relaxed text-black/65">
          রূপসী বাংলায় ব্যবহৃত প্রতিটি ছবির ফটোগ্রাফার, উৎস ও লাইসেন্স স্বচ্ছভাবে নথিভুক্ত করা হচ্ছে। যেসব ছবির
          চূড়ান্ত লাইসেন্স ও মূল ফটোগ্রাফারের নাম এখনো যাচাই করা সম্ভব হয়নি, সেগুলোকে কল্পিত ক্রেডিট না দিয়ে{' '}
          <span className="font-semibold text-amber-800">“যাচাই বাকি”</span> এবং কী কারণে যাচাই বাকি তা স্পষ্টভাবে দেখানো হয়েছে।
        </p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {filterChip('মোট নথিভুক্ত ছবি', 'all', all.length, 'bg-forest-50 text-forest-900')}
          {filterChip('লাইসেন্স যাচাইকৃত ✓', 'verified', verified, 'bg-emerald-100 text-emerald-800')}
          {filterChip('যাচাই বাকি (কারণসহ)', 'pending', pending, 'bg-amber-100 text-amber-800')}
        </div>

        <p className="mt-3 text-xs text-black/55">
          দেখানো হচ্ছে {toBn(filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0)}–{toBn(Math.min(page * PAGE_SIZE, filtered.length))} / মোট{' '}
          {toBn(filtered.length)}টি · পাতা {toBn(page)}/{toBn(pages)}
        </p>

        {pages > 1 && <div className="mt-3">{pager}</div>}

        <div className="mt-4 overflow-x-auto rounded-2xl border border-black/10 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-black/10 bg-forest-50/70 text-[11px] font-semibold uppercase tracking-wide text-forest-900">
              <tr>
                <th className="px-3 py-2.5">ফাইল (ক্লিক করে যাচাই করুন)</th>
                <th className="px-3 py-2.5">বিষয়</th>
                <th className="px-3 py-2.5">ক্রেডিট / ফটোগ্রাফার</th>
                <th className="px-3 py-2.5">লাইসেন্স</th>
                <th className="px-3 py-2.5">যাচাই অবস্থা</th>
                <th className="px-3 py-2.5">যাচাইয়ের বিবরণ / কেন যাচাই বাকি</th>
                <th className="px-3 py-2.5">উৎস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {entries.map((m) => (
                <tr key={`${m.file}::${m.slug}`} className="align-top hover:bg-forest-50/30">
                  <td className="max-w-[22rem] px-3 py-2 font-mono text-[11px] text-black/75">
                    <a
                      href={m.file}
                      target="_blank"
                      rel="noreferrer"
                      title={m.file}
                      className="break-all text-forest-700 hover:underline"
                    >
                      {m.file.split('/').slice(-2).join('/')}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-black/70">{m.subject || '—'}</td>
                  <td className="px-3 py-2 text-black/70">{m.credit || '—'}</td>
                  <td className="px-3 py-2 text-black/70 whitespace-nowrap">{m.license}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {m.verified ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        যাচাইকৃত ✓
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        যাচাই বাকি
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 leading-relaxed text-black/70">
                    {m.verified
                      ? m.note || 'মূল ফটোগ্রাফার ও ওপেন লাইসেন্স যাচাইকৃত।'
                      : m.note || 'মূল ফটোগ্রাফারের নাম ও সুনির্দিষ্ট ক্রিয়েটিভ কমন্স লাইসেন্স সংস্করণ চূড়ান্তভাবে মিলিয়ে দেখা বাকি।'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {m.source ? (
                      <a
                        href={m.source}
                        target="_blank"
                        rel="noreferrer"
                        className="text-forest-700 hover:underline"
                      >
                        উৎস দেখুন
                      </a>
                    ) : (
                      <span className="text-black/35">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pages > 1 && <div className="mt-4">{pager}</div>}

        <p className="mt-4 text-xs text-black/55">
          কোনো ছবির সঠিক ফটোগ্রাফার বা লাইসেন্স আপনার জানা থাকলে অথবা কপিরাইট বিষয়ে জানাতে চাইলে{' '}
          <Link href="/jeno" className="font-semibold text-forest-700 hover:underline">
            জেনো পাতায় জানান
          </Link>
          ।
        </p>
      </div>
    </div>
  )
}
