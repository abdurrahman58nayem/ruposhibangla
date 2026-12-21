import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { speciesPath } from '@/lib/categories'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import { Engine, ask, buildDocs, describeImage, fallbackText, llmAnswer, matchByColors } from '@/lib/ai'
import { getCorpus } from '@/lib/ai/corpus'
import { chatInput } from '@/lib/ai/input'
import type { AskResult, Hit } from '@/lib/ai/types'
import type { News, Species } from '@/lib/types'
import type { PostPage } from '@/lib/repo/types'
import { DEFAULT_SETTINGS } from '@/data/seed'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type ImageMatch = { slug: string; name: string; scientificName: string; score: number; image: string; href: string }

/** একই ডক বারবার না দেখানো */
function uniqueHits(hits: Hit[]): Hit[] {
  const seen = new Set<string>()
  return hits.filter((h) => !seen.has(h.doc.id) && !!seen.add(h.doc.id))
}

/** কোয়েরি হ্যাঙ্গ/ফেল করলেও ফলব্যাক ফিরায় — টাইমার পরিষ্কার করে */
async function withFallback<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      p.catch(() => fallback),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export async function POST(req: Request) {
  try {
    const _rl = await rateGuard(req, RULES.ai, 'ai')
    if (!_rl.ok) return tooManyRequests(_rl)

    const parsed = chatInput.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'প্রশ্ন, ছবির রং বা আগের বার্তার তথ্য সঠিক নয়। প্রশ্ন সর্বোচ্চ ৫০০ অক্ষরের হতে পারে।' }, { status: 400 })
    const { message, palette, history } = parsed.data

    try {
      const repo = getRepo()
      /**
       * প্রজাতির ইনডেক্স কিছুক্ষণের জন্য ক্যাশ করা থাকে (lib/ai/corpus) — পূর্ণ রেকর্ডসহ।
       * খবর, পোস্ট ও সেটিংস প্রতি অনুরোধে নতুন করে আনা হয়।
       */
      // নিরাপত্তা-জাল: কর্পাস যেকোনো কারণে আটকলে ৪৫সে-পর 503 (গেটওয়ে 504 নয়)
      const corpusWithGuard = async (): Promise<Awaited<ReturnType<typeof getCorpus>>> => {
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          return await Promise.race([
            getCorpus(repo),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error('corpus timeout after 45s')), 45_000)
            }),
          ])
        } finally {
          clearTimeout(timer)
        }
      }
      // প্রতিটি সহায়ক কোয়েরি নিজস্ব ফলব্যাকসহ — খবর/পোস্ট/সেটিংস ফেললে বা আটকলেও
      // প্রজাতি-কর্পাস দিয়ে চ্যাট চলতে থাকে (আগে একটি রেজেকশনেই পুরো অনুরোধ 503 হতো)।
      const [corpus, news, posts, settings] = await Promise.all([
        corpusWithGuard(),
        withFallback(repo.listNews({ publishedOnly: true, limit: 50 }), 10_000, [] as News[]),
        withFallback(repo.listPosts({ status: 'approved', limit: 60 }), 10_000, { items: [], nextCursor: null } as PostPage),
        withFallback(repo.getSettings(), 10_000, { ...DEFAULT_SETTINGS }),
      ])
      const postItems = posts.items
      let extra: Engine
      try {
        extra = new Engine(buildDocs([], news, postItems, settings))
      } catch {
        // খবর/পোস্ট ইনডেক্স বানানো গেলেও প্রশ্নের উত্তর চলবে
        extra = new Engine([])
      }

      // ---- ছবি দেওয়া হলে রঙের মিল থেকে সম্ভাব্য প্রজাতি ----
      let colors: string[] = []
      let rivals = 0
      let imageRaw: { species: Species; score: number }[] = []
      let imageMatches: ImageMatch[] = []
      let imageHits: Hit[] = []
      if (palette.length) {
        const m = matchByColors(palette, corpus.species)
        colors = m.colors
        rivals = m.rivals
        imageRaw = m.matches.filter((x) => !!x.species.image).slice(0, 5)
        imageMatches = imageRaw.map((x) => ({
          slug: x.species.slug,
          name: x.species.nameBn,
          scientificName: x.species.scientificName,
          score: Math.round(x.score * 10) / 10,
          image: x.species.image,
          href: speciesPath(x.species),
        }))
        imageHits = imageRaw
          .map((x) => corpus.engine.entryBySlug(x.species.slug)?.doc)
          .filter((doc): doc is NonNullable<typeof doc> => !!doc)
          .map((doc) => ({ doc, score: 1 }))
      }
      const imageNote = imageRaw.length ? describeImage(colors, imageRaw, rivals) : ''

      // ---- পাঠ্য প্রশ্ন ----
      const question = message || (imageRaw.length ? 'এই ছবির প্রাণী বা উদ্ভিদটি সম্পর্কে বলুন' : '')
      let local: AskResult | null = null
      if (question) {
        try {
          local = ask(corpus.engine, question, { history, extra, aiName: settings.aiName, intro: settings.aiIntro })
        } catch {
          local = null
        }
      }
      // ছবির সাথে “এটি কী?” রকম প্রশ্ন, কিংবা কোনো লেখা নেই — উত্তর ছবির রঙের বিশ্লেষণ
      const identify =
        palette.length > 0 &&
        (!imageRaw.length || !message || !local || ['empty', 'unknown', 'clarify', 'greeting', 'identity'].includes(local.intent))

      let answer: string
      let hits: Hit[] = []
      let lowConfidence = true
      let missingInfo = ''
      let followUps: string[] = []
      if (identify) {
        answer = imageNote || `ছবির প্রধান রং: ${colors.join(', ') || 'শনাক্ত করা যায়নি'}। এই রঙের সাথে মিলে এমন কোনো প্রজাতি পাওয়া যায়নি।`
        hits = imageHits
        // Colour similarity is never a confirmed visual identification.
        lowConfidence = true
        missingInfo = lowConfidence
          ? [
              imageRaw.length ? `ছবির রঙের সেরা মিল: ${Math.round(imageRaw[0].score)}%` : 'ছবির রঙের সাথে মিলে কোনো প্রজাতি পাওয়া যায়নি',
              rivals > 3 ? `কাছাকাছি মিল: ${rivals}টি প্রজাতি` : '',
              'রঙের মিল দিয়ে নিশ্চিত শনাক্তকরণ সম্ভব নয়',
            ]
              .filter(Boolean)
              .join(' · ')
          : ''
        followUps = imageRaw.slice(0, 2).map((x) => `${x.species.nameBn} সম্পর্কে বলুন`)
      } else if (local) {
        answer = local.answer
        hits = local.hits
        lowConfidence = local.lowConfidence
        missingInfo = local.missingInfo
        followUps = local.followUps
        if (imageRaw.length) {
          answer = `${imageNote}\n\n${answer}`
          hits = [...imageHits, ...hits]
          lowConfidence = true
          missingInfo = missingInfo || 'রঙের মিল দিয়ে নিশ্চিত শনাক্তকরণ সম্ভব নয়'
        }
      } else {
        answer = fallbackText()
        missingInfo = 'প্রশ্ন পাওয়া যায়নি'
      }

      // Do not replace exact counts, uncertain answers or image caveats using a small LLM context.
      const rewrite = local && !lowConfidence && ['about', 'field', 'why', 'compare'].includes(local.intent) && !palette.length
      const result = rewrite ? await llmAnswer(question || message, uniqueHits(hits).slice(0, 6), answer, {
        aiName: settings.aiName,
        intro: settings.aiIntro,
      }) : { answer, mode: 'local' as const }

      return NextResponse.json({
        answer: result.answer,
        mode: result.mode,
        lowConfidence,
        missingInfo,
        sources: uniqueHits(hits)
          .slice(0, 5)
          .map((h) => ({ title: h.doc.title, href: h.doc.href, type: h.doc.type })),
        imageMatches,
        followUps,
        intent: identify ? 'image' : (local?.intent ?? 'empty'),
        confidence: palette.length ? 0.3 : (local?.confidence ?? 0),
      })
    } catch {
      return NextResponse.json({ error: 'তথ্যভাণ্ডার এখন পড়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।' }, { status: 503 })
    }
  } catch {
    // রেট-লিমিট/পার্স বা যেকোনো অপ্রত্যাশিত ত্রুটি — কখনো কাঁচা টেক্সট পাঠাবে না, সবসময় JSON।
    return NextResponse.json({ error: 'একটু সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' }, { status: 500 })
  }
}
