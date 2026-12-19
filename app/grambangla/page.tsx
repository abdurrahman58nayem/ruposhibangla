import type { Metadata } from 'next'
import Link from 'next/link'
import Feed from '@/components/Feed'
import SmartImage from '@/components/SmartImage'
import { buildFeedPage } from '@/lib/feed'
import { getRepo } from '@/lib/repo'
import { PORTAL_CATEGORIES } from '@/lib/portal-categories'
import { villageTopicId, villageTopicName } from '@/lib/navigation'
import { toBn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'গ্রামবাংলা — গ্রামের ছবি, সহজ সরল মানুষের গল্প',
  description:
    'বাংলাদেশের গ্রামের ছবি, মাঠ-পুকুর-নদী, কৃষক ও জেলের দৈনন্দিন জীবন আর সহজ সরল মানুষের গল্প — শেয়ার করুন আপনার গ্রামের ছবি।',
  alternates: { canonical: '/grambangla' },
}

const HIGHLIGHTS = [
  { src: '/seed/village/paddy-2.jpg', title: 'ধানখেতের সবুজ', note: 'ভোরের কুয়াশায় ভেজা মাঠ' },
  { src: '/seed/village/homestead.jpg', title: 'মাটির ঘর', note: 'বাঁশ আর মাটির হাতের কারিগরি' },
  { src: '/seed/village/nouka.jpg', title: 'নদীর নৌকো', note: 'জেলের সকালের শ্রম' },
  { src: '/seed/village/haat.jpg', title: 'সাপ্তাহিক হাট', note: 'গ্রামের মিলনমেলা' },
]

/** টপিক-ভিত্তিক হিরো ছবি — ASCII topic id → প্রাসঙ্গিক গ্রামের ছবি। */
const TOPIC_HERO: Record<string, string> = {
  market: '/seed/village/haat.jpg',
  boat: '/seed/village/nouka.jpg',
  'boat-ghat': '/seed/village/nouka.jpg',
  homestead: '/seed/village/homestead.jpg',
  'paddy-field': '/seed/village/paddy-2.jpg',
  farming: '/seed/village/paddy-2.jpg',
}

/** টপিক-সম্পর্কিত হাইলাইট — সংশ্লিষ্ট ছবিটি সবার আগে। */
const TOPIC_FIGURE: Record<string, { src: string; title: string; note: string }> = {
  market: { src: '/seed/village/haat.jpg', title: 'সাপ্তাহিক হাট', note: 'গ্রামের মিলনমেলা' },
  boat: { src: '/seed/village/nouka.jpg', title: 'নদীর নৌকো', note: 'জেলের সকালের শ্রম' },
  'boat-ghat': { src: '/seed/village/nouka.jpg', title: 'নদীর নৌকো', note: 'ঘাটে জাল প্রস্তুত' },
  homestead: { src: '/seed/village/homestead.jpg', title: 'মাটির ঘর', note: 'বাঁশ আর মাটির হাতের কারিগরি' },
  'paddy-field': { src: '/seed/village/paddy-2.jpg', title: 'ধানখেতের সবুজ', note: 'ভোরের কুয়াশায় ভেজা মাঠ' },
  farming: { src: '/seed/village/paddy-2.jpg', title: 'ধানখেতের সবুজ', note: 'কৃষিজীবনের দিনশুরু' },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic = '' } = await searchParams
  // topic ASCII id (`path`) হোক বা পুরনো বাংলা — সার্চের জন্য বাংলা টেক্সট দরকার।
  const topicLabel = villageTopicName(topic)
  const feed = await buildFeedPage({ category: 'grambangla', q: topicLabel || undefined, limit: 12, withSpecies: false })
  const repo = getRepo()
  // countPosts — আগে ২০০টি পোস্ট ফিরিয়ে গোনা হতো, এখন একটি কাউন্ট।
  const count = await repo.countPosts({ status: 'approved', category: 'grambangla', q: topicLabel || undefined })
  const villageTopics = PORTAL_CATEGORIES.find((category) => category.id === 'village')?.subcategories || []
  const topicFigure = topic ? TOPIC_FIGURE[topic] : undefined
  const highlights = topicFigure ? [topicFigure, ...HIGHLIGHTS.filter((h) => h.src !== topicFigure.src)].slice(0, 4) : HIGHLIGHTS
  const hero = (topic && TOPIC_HERO[topic]) || '/seed/village/paddy-2.jpg'

  return (
    <div>
      <section className="relative overflow-hidden bg-forest-950">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: `url('${hero}')` }}
        />
        <div className="container-pb relative py-12 text-white">
          <h1 className="text-3xl font-bold sm:text-4xl">গ্রামবাংলা</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
            ধানখেতের সবুজ ঢেউ, পুকুরপাড়ের শৈশব, নদীতে জেলের জাল আর হাটে যাওয়ার পথ — বাংলাদেশের আসল শক্তি এই গ্রামের
            সহজ-সরল মানুষ। এখানে জমা হোক আপনার গ্রামের ছবি আর গল্প।
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <Link href="/share?category=grambangla" className="btn-gold">
              আমার গ্রামের ছবি শেয়ার করুন
            </Link>
            <Link href="/kobirchokhe" className="btn bg-white/10 text-white backdrop-blur hover:bg-white/20">
              কবির চোখে গ্রামবাংলা
            </Link>
          </div>
        </div>
      </section>

      <section className="container-pb mt-5">
        <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-sm font-bold text-forest-900">গ্রামবাংলার বিষয়</h2>{topic && <Link href="/grambangla" className="text-xs font-semibold text-forest-700 hover:underline">সব দেখুন ×</Link>}</div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1"><Link href="/grambangla" className={`chip whitespace-nowrap ${!topic ? 'chip-active' : ''}`}>সব বিষয়</Link>{villageTopics.map((item) => {
          // সাব-ক্যাটাগরির href-এ ASCII topic id আছে; লেবেল আলাদা ফর্মের তাই href থেকেই তুলনা।
          const itemTopic = new URL(item.href, 'https://x.invalid').searchParams.get('topic') || ''
          const active = !!topic && (itemTopic === topic || itemTopic === villageTopicId(topic))
          return <Link key={item.label} href={item.href} className={`chip whitespace-nowrap ${active ? 'chip-active' : ''}`}>{item.label}</Link>
        })}</div>
      </section>

      <section className="container-pb mt-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {highlights.map((h, i) => (
            <figure key={h.src} className="card overflow-hidden">
              <SmartImage src={h.src} alt={h.title} width={400} height={300} sizes="(max-width: 640px) 50vw, 25vw" priority={i < 4} className="aspect-[4/3] w-full" />
              <figcaption className="p-3">
                <p className="text-sm font-semibold text-forest-900">{h.title}</p>
                <p className="text-[11px] text-black/50">{h.note}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="container-pb mt-8">
        <h2 className="section-title mb-1">গ্রাম থেকে শেয়ার করা হয়েছে</h2>
        <p className="mb-4 text-xs text-black/50">মোট {toBn(count)}টি ছবি/ভিডিও</p>
        <Feed
          initialItems={feed.items as any}
          initialCursor={feed.nextCursor}
          query={{ category: 'grambangla', speciesMix: '0', q: topicLabel || undefined }}
          emptyMessage="এখনো কেউ গ্রামের ছবি শেয়ার করেনি — প্রথমটি আপনি দিন!"
        />
      </section>
    </div>
  )
}
