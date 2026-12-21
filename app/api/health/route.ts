import fs from 'node:fs'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { getRepo, getInitStatus } from '@/lib/repo'
import { getDbSource } from '@/lib/repo/json'
import { getSql, hasDb } from '@/lib/db/client'
import { getBootSyncStatus, getStepTimings } from '@/lib/repo/neon-repo'
import { getHomeData, homeCacheInfo, homeQueryTimings } from '@/lib/home-data'
import type { Corpus } from '@/lib/ai/corpus'
import type { News, Post, SiteSettings } from '@/lib/types'
import type { Engine as EngineType } from '@/lib/ai'
import type { AskResult } from '@/lib/ai/types'

export const dynamic = 'force-dynamic'

const BOOT_AT = Date.now()

/**
 * ডায়াগনস্টিক এন্ডপয়েন্ট — কোল্ড-স্টার্টে কোন পাথ চলছে, কোন ধাপ কত সময়
 * নিয়েছে (init, নিয়ন-পিং, বুট-সিঙ্ক) এবং আর্টিফ্যাক্ট পৌঁছেছে কিনা।
 * কোনো গোপন তথ্য নেই (শুধু সময় ও ফাইল-উপস্থিতি)।
 */
export async function GET(req: Request) {
  const t0 = Date.now()
  try {
    // ১) নিয়ন রাউন্ড-ট্রিপ — কম্পিউট ঘুম থাকলে এখানেই ওয়েক-খরচ প্রকাশ পায়
    let pingMs: number | null = null
    if (hasDb()) {
      const p0 = Date.now()
      await getSql()`select 1`
      pingMs = Date.now() - p0
    }
    // ২) রিপো পাথ (settings কোয়েরি = প্রথম আসল ডাটা-প্রশ্ন)
    const repo = getRepo()
    const s0 = Date.now()
    await repo.getSettings()
    const settingsMs = Date.now() - s0
    // ঐচ্ছিক: ?probe=home — আসল হোমপেজের ৬ কোয়েরি চালিয়ে সময় মাপে
    // (ক্যাশ-হিট হলেও বয়স দেখায়); প্রোবই ক্যাশকে উষ্ণ করে।
    const url = new URL(req.url)
    let home: { ms: number; cache: ReturnType<typeof homeCacheInfo>; queries: Record<string, number> } | null = null
    // ?probe=corpus — AI কর্পাস বিল্ডের সময় (504-ফিক্সের লাইভ যাচাই)
    let corpus: { ms: number; docs: number; species: number; source?: string; buildMs?: number } | null = null
    if (url.searchParams.get('probe') === 'corpus') {
      const c0 = Date.now()
      const { getCorpus } = await import('@/lib/ai/corpus')
      const built = await getCorpus(getRepo())
      corpus = {
        ms: Date.now() - c0,
        docs: built.docs.length,
        species: built.species.length,
        source: built.source,
        buildMs: built.buildMs,
      }
    }
    // ?probe=ai — আসল AI-চ্যাটের প্রতিটি ধাপ আলাদা করে: কোন ধাপ ফেলছে/আটকছে তা ধরার জন্য।
    // (লাইভে POST করা যায় না — তাই GET-প্রোবেই রুটের একই পাথ চালিয়ে যাচাই।)
    type ProbeStep = { ms: number; ok: boolean; info?: unknown; error?: string }
    let ai: Record<string, ProbeStep> | null = null
    if (url.searchParams.get('probe') === 'ai') {
      const { getCorpus } = await import('@/lib/ai/corpus')
      const { Engine, ask, buildDocs, llmAnswer } = await import('@/lib/ai')
      const repo2 = getRepo()
      const steps: Record<string, ProbeStep> = {}
      ai = steps
      const cap = async <T>(p: Promise<T>, ms = 8000): Promise<T> => {
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          return await Promise.race([
            p,
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error('timeout ' + ms + 'ms')), ms)
            }),
          ])
        } finally {
          clearTimeout(timer)
        }
      }
      const step = async <T>(k: string, fn: () => Promise<{ info?: unknown; value: T }>): Promise<T | undefined> => {
        const t = Date.now()
        try {
          const r = await cap(fn())
          steps[k] = { ms: Date.now() - t, ok: true, info: r.info }
          return r.value
        } catch (e) {
          steps[k] = { ms: Date.now() - t, ok: false, error: String(e instanceof Error ? e.message : e).slice(0, 300) }
          return undefined
        }
      }
      // ওয়েভ ১ — চারটি একসাথে, প্রতিটির নিজের টাইমআউট (একটি হ্যাঙ্গ করলেও বাকিগুলোর ফল আসবে)
      const [corpusV, newsV, postsV, settingsV] = await Promise.all([
        step<Corpus>('corpus', async () => {
          const c = await getCorpus(repo2)
          return { value: c, info: { source: c.source, docs: c.docs.length, buildMs: c.buildMs } }
        }),
        step<News[]>('news', async () => {
          const n = await repo2.listNews({ publishedOnly: true, limit: 50 })
          return { value: n, info: { count: n.length } }
        }),
        step<Post[]>('posts', async () => {
          const p = await repo2.listPosts({ status: 'approved', limit: 60 })
          return { value: p.items, info: { count: p.items.length } }
        }),
        step<SiteSettings>('settings', async () => {
          const st = await repo2.getSettings()
          return { value: st, info: { aiName: st.aiName } }
        }),
      ])
      // ওয়েভ ২ — ইনডেক্স বিল্ড, আসল প্রশ্ন ও এলএলএম-গার্ড
      if (corpusV && settingsV) {
        let extraV: EngineType | undefined
        if (newsV && postsV) {
          extraV = await step<EngineType>('extraEngine', async () => ({
            value: new Engine(buildDocs([], newsV, postsV, settingsV)),
            info: { docs: 'built' },
          }))
        } else {
          steps.extraEngine = { ms: 0, ok: false, error: 'skipped: news/posts step failed' }
        }
        if (extraV) {
          await step('ask', async () => {
            const r: AskResult = ask(corpusV.engine, 'বাঘ কোথায় দেখতে পাওয়া যায়?', {
              history: [
                { role: 'user', content: 'বাঘ কোথায় দেখতে পাওয়া যায়?' },
                { role: 'ai', content: '…' },
              ],
              extra: extraV,
              aiName: settingsV.aiName,
              intro: settingsV.aiIntro,
            })
            return { value: r, info: { intent: r.intent, hits: r.hits.length, answerLen: r.answer.length } }
          })
          await step('llm', async () => {
            const r = await llmAnswer('বাঘ কোথায় দেখতে পাওয়া যায়?', [], 'local', {
              aiName: settingsV.aiName,
              intro: settingsV.aiIntro,
            })
            return { value: r, info: { mode: r.mode } }
          })
        }
      } else {
        steps.ask = { ms: 0, ok: false, error: 'skipped: corpus/settings step failed' }
      }
    }
    if (url.searchParams.get('probe') === 'home') {
      const h0 = Date.now()
      await getHomeData()
      home = { ms: Date.now() - h0, cache: homeCacheInfo(), queries: homeQueryTimings() }
    }
    const cwd = process.cwd()
    return NextResponse.json({
      ok: true,
      home,
      corpus,
      ai,
      steps: hasDb() ? getStepTimings() : null,
      uptimeSec: Math.round(process.uptime()),
      bootAt: new Date(BOOT_AT).toISOString(),
      db: {
        repo: hasDb() ? 'neon' : 'json',
        source: getDbSource(),
        pingMs,
        settingsMs,
        loadMs: Date.now() - t0,
        generatedBr: fs.existsSync(path.join(cwd, 'data/generated/db.json.br')),
        dataFile: fs.existsSync(path.join(cwd, '.data/db.json')),
      },
      init: getInitStatus(),
      bootSync: hasDb() ? getBootSyncStatus() : null,
      node: process.version,
      ts: new Date().toISOString(),
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
