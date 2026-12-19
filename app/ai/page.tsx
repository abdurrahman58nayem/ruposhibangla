import type { Metadata } from 'next'
import { Sparkles, ShieldCheck, Database, Wifi } from 'lucide-react'
import AiChat from '@/components/AiChat'
import { getRepo } from '@/lib/repo'
import { toBn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'প্রকৃতি সহচর — বাংলাদেশের প্রকৃতি বিষয়ক এআই',
  description:
    'আমাদের সাইটের নিজস্ব তথ্যভাণ্ডার থেকে প্রশ্নের উত্তর দেয় — বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, গ্রামবাংলা ও সংরক্ষণ নিয়ে জিজ্ঞেস করুন, ছবি দিয়েও বুঝতে চেষ্টা করবে।',
  alternates: { canonical: '/ai' },
}

export default async function Page() {
  const repo = getRepo()
  const [settings, stats] = await Promise.all([repo.getSettings(), repo.stats()])
  const mode = (process.env.AI_PROVIDER || 'local').toLowerCase()
  const enhanced = ['openai', 'openrouter', 'gemini'].includes(mode) && !!process.env.AI_API_KEY

  return (
    <div className="container-pb py-6">
      <header className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-forest-900 sm:text-3xl">
          <Sparkles className="text-earth-500" /> {settings.aiName}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-black/60">
          এটি বাইরের কোনো সাধারণ চ্যাটবট নয় — এই সাইটেই থাকা বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, খবর আর সম্প্রদায়ের পোস্ট
          থেকে তথ্য খুঁজে উত্তর দেয়। প্রাসঙ্গিক তথ্য পাওয়া গেলে উৎসের লিংকও পাবেন; না পেলে সেটি স্পষ্ট বলা হবে।
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <div className="min-w-0 lg:col-span-3">
          <AiChat settings={settings} />
        </div>

        <aside className="min-w-0 space-y-3">
          <div className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-forest-900">
              <Database size={15} /> তথ্যভাণ্ডার
            </h2>
            <ul className="space-y-1.5 text-[13px] text-black/65">
              <li>জ্ঞানভাণ্ডারের রেকর্ড: {toBn(stats.species)}</li>
              <li>পাখি: {toBn(stats.birds)}</li>
              <li>উদ্ভিদ: {toBn(stats.plants)}</li>
              <li>প্রকাশিত খবর: {toBn((await repo.listNews({ publishedOnly: true })).length)}</li>
              <li>সম্প্রদায়ের পোস্ট: {toBn(stats.posts)}</li>
            </ul>
          </div>

          <div className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-forest-900">
              <Wifi size={15} /> কীভাবে কাজ করে
            </h2>
            <p className="text-[13px] leading-relaxed text-black/65">
              {!enhanced ? (
                <>
                  এখন <b>স্থানীয় অনুসন্ধান মোডে</b> চলছে — আমাদের নিজস্ব রিট্রিভাল ইঞ্জিন প্রশ্নের সাথে মিলিয়ে তথ্য খুঁজে বের করে
                  উত্তর তৈরি করে। উত্তর তৈরির জন্য বাইরের ভাষা-মডেলের API লাগে না। সাইট ব্যবহারে ইন্টারনেট সংযোগ লাগবে।
                  <br />
                  <br />
                  চাইলে সার্ভারের এনভায়রনমেন্টে <code>AI_PROVIDER</code> ও <code>AI_API_KEY</code> সেট করলে
                  ভাষা-মডেল যুক্ত হয়ে উত্তর আরও প্রাঞ্জল হবে।
                </>
              ) : (
                <>
                  কিছু উত্তর প্রাঞ্জল করতে ঐচ্ছিক ভাষা-মডেল ব্যবহার করা হতে পারে। তালিকা, গণনা, ছবির মিল ও অনিশ্চিত উত্তর স্থানীয় ইঞ্জিন থেকেই আসে। উৎস মিলিয়ে তথ্য যাচাই করুন।
                </>
              )}
            </p>
          </div>

          <div className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-forest-900">
              <ShieldCheck size={15} /> ছবি দিয়ে প্রশ্ন
            </h2>
            <p className="text-[13px] leading-relaxed text-black/65">
              কোনো প্রাণী বা গাছের ছবি দিলে আমরা ছবির প্রধান রঙ বিশ্লেষণ করে আমাদের তথ্যভাণ্ডার থেকে সম্ভাব্য মিল খুঁজে
              দেখাই। এটি ভিশন-মডেল দিয়ে শনাক্তকরণ নয়; রঙের মিল নিশ্চিত পরিচয় প্রমাণ করে না। ছবি পাঠালে সেটি সাইটের স্টোরেজে জমা হয়। বিশেষজ্ঞের কাছে পাঠালে প্রশ্ন ও উত্তরের প্রসঙ্গও সংরক্ষিত থাকে।
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
