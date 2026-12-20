import { hasDb } from '@/lib/db/client'
import { jsonRepo } from './json'
import { neonRepo } from './neon-repo'
import type { Repo } from './types'

function rawRepo(): Repo {
  return hasDb() ? neonRepo : jsonRepo
}

/** সিঙ্ক রেপো — যেকোনো জায়গায় ব্যবহার করা যায়; প্রথমবারে init() ব্যাকগ্রাউন্ডে চালু করে */
export function getRepo(): Repo {
  void getReadyRepo()
  scheduleCorpusWarm()
  return rawRepo()
}

let readyPromise: Promise<Repo> | null = null

/**
 * প্রথম রেসপন্সের ~৫ সেকেন্ড পর এআই কর্পাস (ইনডেক্স নির্মাণ) পটভূমিতে চালু করে —
 * তাহলে দ্রুত চ্যাট করলে ইউজারকে কোল্ড-স্টার্টের নির্মাণ-সময় অপেক্ষা করতে হয় না
 * (সার্ভারলেসে প্রতি ইনস্ট্যান্সে একবার; ৫ মিনিট TTL ক্যাশ আগে থেকেই আছে)।
 */
let corpusWarmTimer: ReturnType<typeof setTimeout> | null = null
function scheduleCorpusWarm(): void {
  if (corpusWarmTimer) return
  if (process.env.VITEST || process.env.NODE_ENV === 'test') return
  corpusWarmTimer = setTimeout(() => {
    corpusWarmTimer = null
    void getReadyRepo()
      .then((repo) => import('@/lib/ai/corpus').then((m) => m.getCorpus(repo)))
      .catch(() => {
        /* পটভূমিতে ব্যর্থ হলে অনুরোধ-পাথে নিজে থেকেই আবার চেষ্টা হবে */
      })
  }, 5000)
  corpusWarmTimer.unref?.()
}

/**
 * init() একবারই চালায় — সিড ডেটা ঢোকানো নিশ্চিত করে। (প্রথম অ্যাডমিন /setup পাতায় তৈরি হয়।)
 * লগইন, রেজিস্টার, অ্যাডমিন প্যানেল ও সেটআপ রুটে এটি ব্যবহার করা হয়।
 */
export function getReadyRepo(): Promise<Repo> {
  if (!readyPromise) {
    const repo = rawRepo()
    readyPromise = repo
      .init()
      .then(() => repo)
      .catch((e) => {
        console.error('[repo] init ব্যর্থ:', e)
        readyPromise = null
        return repo
      })
  }
  return readyPromise
}

export type { Repo }
export type { SpeciesQuery, PostQuery, PostPage } from './types'
