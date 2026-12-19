import type { Metadata } from 'next'
import Link from 'next/link'
import ShareForm from '@/components/ShareForm'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import { Camera } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'ছবি বা ভিডিও শেয়ার করুন',
  description: 'বাংলাদেশের প্রাণী, উদ্ভিদ, গ্রাম ও মানুষের ছবি-ভিডিও শেয়ার করুন — অ্যাকাউন্ট ছাড়াই, শুধু নাম দিয়ে।',
  alternates: { canonical: '/share' },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ species?: string; category?: string; kind?: string }> }) {
  const sp = await searchParams
  const repo = getRepo()
  // ৫০০-অপশনের তালিকা আর নয় — শুধু লিংকে থাকা ডিফল্ট প্রজাতি; বাকিটা ShareForm-এর
  // লাইভ অটোকমপ্লিট (/api/species?q=) সামলায়। ভিডিও kind ছবিতে ধরা হয় (আপলোড বন্ধ)।
  const [defaultSpecies, session] = await Promise.all([
    sp.species ? repo.getSpecies(sp.species) : Promise.resolve(null),
    getSession(),
  ])
  const defaultKind = sp.kind === 'note' ? 'note' : 'photo'

  return (
    <div className="container-pb py-6">
      <header className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-forest-900 sm:text-3xl">
          <Camera className="text-forest-600" /> প্রকৃতির ছবি শেয়ার করুন
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-black/55">
          বাগানের দোয়েল, মাঠের নীলকণ্ঠ, গ্রামের পুকুর কিংবা রাস্তার পাশের কৃষ্ণচূড়া — যা দেখছেন তা তুলে এখানে দিন।
          অ্যাকাউন্ট না থাকলেও শুধু নাম দিয়েই শেয়ার করা যায়।
        </p>
        {!session && (
          <p className="mt-2 text-xs text-black/45">
            টিপস:{' '}
            <Link href="/register" className="font-medium text-forest-700 hover:underline">
              অ্যাকাউন্ট খুললে
            </Link>{' '}
            আপনার সব ছবি এক প্রোফাইলে থাকবে ও অন্যরা আপনাকে ফলো করতে পারবে।
          </p>
        )}
      </header>

      <div className="mx-auto max-w-2xl">
        <ShareForm
          defaultKind={defaultKind}
          initialSpecies={defaultSpecies ? { slug: defaultSpecies.slug, nameBn: defaultSpecies.nameBn, group: defaultSpecies.group } : null}
          defaultCategory={sp.category || ''}
          userName={session?.name || ''}
          loggedIn={!!session}
        />
      </div>
    </div>
  )
}
