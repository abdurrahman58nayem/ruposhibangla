import { beforeAll, describe, expect, it } from 'vitest'
import { Engine, ask, buildDocs, buildSpeciesDocs, colorConfidence, matchByColors } from '@/lib/ai'
import { getCorpus, invalidateCorpus } from '@/lib/ai/corpus'
import { speciesFacts } from '@/lib/ai/facts'
import { norm, toBn } from '@/lib/ai/text'
import { DEFAULT_SETTINGS, SPECIES, SEED_NEWS, SEED_POSTS } from '@/data/seed'
import { iucnInfo } from '@/lib/utils'
import type { AskResult, ChatTurn } from '@/lib/ai/types'
import type { Repo } from '@/lib/repo'

/**
 * রূপসী সহচরের নতুন ইঞ্জিন — পূর্ণ সিড-ডেটার ওপর।
 * উত্তরের লেখা স্বাভাবিকীকরণ করে মেলানো হয়, যাতে যুক্তাক্ষরের রূপভেদে পরীক্ষা না ভাঙে।
 */
const docs = buildSpeciesDocs(SPECIES)
let engine: Engine
let extra: Engine

beforeAll(() => {
  engine = new Engine(docs)
  extra = new Engine(buildDocs([], SEED_NEWS, SEED_POSTS, DEFAULT_SETTINGS))
}, 120_000)

const q = (query: string, history: ChatTurn[] = []): AskResult =>
  ask(engine, query, { history, extra, aiName: DEFAULT_SETTINGS.aiName, intro: DEFAULT_SETTINGS.aiIntro })
const has = (r: AskResult, text: string) => norm(r.answer).includes(norm(text))
const ids = (r: AskResult) => r.hits.map((h) => h.doc.id)
const factsText = (s: Parameters<typeof speciesFacts>[0]) => norm(Object.values(speciesFacts(s)).filter(Boolean).join(' '))
const mentions = (word: string) => (s: Parameters<typeof speciesFacts>[0]) => factsText(s).includes(norm(word))
const user = (content: string): ChatTurn => ({ role: 'user', content })
const ai = (content: string): ChatTurn => ({ role: 'ai', content })

describe('রূপসী সহচর — প্রশ্নের ধরন বোঝা', () => {
  it('নাম বললে সেই রেকর্ডের পরিচিতি দেয়', () => {
    const r = q('বাঘ')
    expect(r.intent).toBe('about')
    expect(r.hits[0].doc.id).toBe('species:bagh')
    expect(r.answer).toContain('Panthera tigris')
    expect(r.lowConfidence).toBe(false)
  })

  it('নির্দিষ্ট তথ্য জিজ্ঞেস করলে শুধু সেটিই দেয়', () => {
    const r = q('দোয়েলের খাদ্য কী')
    expect(r.intent).toBe('field')
    expect(r.hits[0].doc.id).toBe('species:doyel')
    expect(has(r, 'খাদ্য')).toBe(true)
  })

  it('“কেন” প্রশ্নে হুমকি ও সংরক্ষণের উপায় দেয়', () => {
    const r = q('বাঘ কেন বিপন্ন?')
    expect(r.intent).toBe('why')
    expect(has(r, 'হুমকি')).toBe(true)
    expect(has(r, 'সংরক্ষণের উপায়')).toBe(true)
  })

  it('দুটি প্রজাতির তুলনা করে', () => {
    const r = q('বাঘ ও হাতির মধ্যে পার্থক্য কী?')
    expect(r.intent).toBe('compare')
    expect(ids(r)).toEqual(expect.arrayContaining(['species:bagh', 'species:hati']))
  })

  it('“কবির চোখে” প্রশ্নে সাহিত্যের অংশ দেয়', () => {
    const r = q('কবির চোখে কোকিল কেমন?')
    expect(r.intent).toBe('literature')
    expect(has(r, 'রবীন্দ্রনাথ')).toBe(true)
  })

  it('সংরক্ষণ-কোডের অর্থ বোঝায়', () => {
    const r = q('LC মানে কী?')
    expect(r.intent).toBe('meaning')
    expect(r.answer).toContain('Least Concern')
  })

  it('সাইট ব্যবহারের প্রশ্নে সহায়িকা দেখায় — নামের সাথে মিলে যাওয়া প্রজাতি নয়', () => {
    const r = q('ছবি শেয়ার করব কীভাবে?')
    expect(r.intent).toBe('help')
    expect(ids(r)).toContain('help:share')
  })

  it('শুভেচ্ছা, পরিচয় ও ধন্যবাদ আলাদা করে চেনে', () => {
    expect(q('হ্যালো').intent).toBe('greeting')
    expect(q('তুমি কে?').intent).toBe('identity')
    expect(q('ধন্যবাদ').intent).toBe('thanks')
    expect(q('তুমি কে?').answer).toContain(DEFAULT_SETTINGS.aiName)
  })

  it('খালি প্রশ্নে কিছু অনুমান করে না', () => {
    const r = q('')
    expect(r.intent).toBe('empty')
    expect(r.lowConfidence).toBe(true)
    expect(r.hits).toEqual([])
  })

  it('তথ্যভাণ্ডারের বাইরের প্রশ্নে অনুমান নয় — বিশেষজ্ঞের পথ দেখায়', () => {
    const r = q('কোয়ান্টাম টেলিপোর্টেশন জাইরোস্কোপ')
    expect(r.lowConfidence).toBe(true)
    expect(r.hits).toEqual([])
    expect(has(r, 'অনুমান করে')).toBe(true)
  })

  it('প্রসঙ্গ ছাড়া সর্বনামে (“এর খাদ্য কী?”) প্রশ্নটি ফিরিয়ে দেয়', () => {
    const r = q('এর খাদ্য কী?')
    expect(r.intent).toBe('clarify')
    expect(r.lowConfidence).toBe(true)
  })
})

describe('রূপসী সহচর — তালিকা ও গণনা', () => {
  it('পাখির গণনা ও বিভাজন পুরো সেট থেকে আসে', () => {
    const r = q('কতগুলো পাখি আছে?')
    const pakhi = SPECIES.filter((s) => s.group === 'pakhi').length
    expect(r.intent).toBe('count')
    expect(r.result.total).toBe(pakhi)
    expect(r.result.species).toHaveLength(pakhi)
    expect(r.result.species.every((x) => x.species.group === 'pakhi')).toBe(true)
    expect(r.answer).toContain(toBn(pakhi))
  })

  it('স্থানের ছাঁকনি কাজ করে — সুন্দরবনের প্রাণী', () => {
    const r = q('সুন্দরবনে কী কী প্রাণী আছে?')
    const expected = SPECIES.filter((s) => s.type === 'prani' && mentions('সুন্দরবন')(s)).length
    expect(r.intent).toBe('list')
    expect(expected).toBeGreaterThan(100)
    expect(r.result.total).toBe(expected)
    expect(r.result.species.every((x) => mentions('সুন্দরবন')(x.species))).toBe(true)
    expect(r.answer).toContain('/sthan/sundarban')
  })

  it('স্থান-নির্দিষ্ট প্রশ্নে স্থান বা সাহিত্য-রেকর্ড নিজে তালিকায় আসে না', () => {
    const r = q('সুন্দরবনে কী আছে?')
    expect(r.result.species.length).toBeGreaterThan(0)
    expect(r.result.species.every((x) => x.species.type === 'prani' || x.species.type === 'udbhid')).toBe(true)
  })

  it('বিপন্ন প্রজাতির তালিকা সংরক্ষণ-শ্রেণি মেনে চলে', () => {
    const r = q('বাংলাদেশের বিপন্ন প্রজাতি কোনগুলো?')
    const threatened = SPECIES.filter((s) => iucnInfo(s.conservation).threatened).length
    expect(r.intent).toBe('list')
    expect(r.result.total).toBe(threatened)
    expect(r.result.species.every((x) => iucnInfo(x.species.conservation).threatened)).toBe(true)
  })

  it('দলের ভেতরে সূক্ষ্ম শব্দ (“সাপ”) ছাঁকনির মতো কাজ করে', () => {
    const r = q('সাপ')
    const sarisrip = SPECIES.filter((s) => s.group === 'sarisrip').length
    expect(r.intent).toBe('overview')
    expect(r.result.species.every((x) => x.species.group === 'sarisrip')).toBe(true)
    expect(r.result.total).toBeGreaterThan(50)
    expect(r.result.total).toBeLessThan(sarisrip)
    expect(r.answer).toContain('group=sarisrip')
  })

  it('বহুশব্দের স্থান-নাম বিভক্তিসহ মেলে (“টাঙ্গুয়ার হাওরে”)', () => {
    const r = q('টাঙ্গুয়ার হাওরে কী পাখি আছে?')
    expect(r.plan.placeKeys.map(norm)).toContain(norm('টাঙ্গুয়ার'))
    expect(r.result.species.length).toBeGreaterThan(10)
    expect(r.result.species.every((x) => x.species.group === 'pakhi' && mentions('টাঙ্গুয়ার')(x.species))).toBe(true)
  })
})

describe('রূপসী সহচর — প্রসঙ্গ, বানান ও নাম', () => {
  it('আগের প্রশ্নের প্রজাতি ধরে নেয় (“এর খাদ্য কী?”)', () => {
    const r = q('এর খাদ্য কী?', [user('দোয়েল সম্পর্কে বলুন'), ai('দোয়েল (Oriental Magpie-Robin)')])
    expect(r.intent).toBe('field')
    expect(r.hits[0].doc.id).toBe('species:doyel')
  })

  it('আগের তালিকার ধারাবাহিকতা বোঝে (“এর মধ্যে বিপন্ন কোনগুলো?”)', () => {
    const r = q('এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?', [user('পাখি'), ai('পাখি — তথ্যভাণ্ডারে মোট ৮৪৮টি প্রজাতি।')])
    expect(r.intent).toBe('list')
    expect(r.result.species.length).toBeGreaterThan(10)
    expect(r.result.species.every((x) => x.species.group === 'pakhi' && iucnInfo(x.species.conservation).threatened)).toBe(true)
  })

  it('আগের স্থান ধরে নেয় (“এখানে কী কী প্রাণী আছে?”)', () => {
    const r = q('এখানে কী কী প্রাণী আছে?', [user('সুন্দরবন সম্পর্কে বলুন'), ai('সুন্দরবন (The Sundarbans)')])
    const expected = SPECIES.filter((s) => s.type === 'prani' && mentions('সুন্দরবন')(s)).length
    expect(r.intent).toBe('list')
    expect(r.result.total).toBe(expected)
  })

  it('যুক্তাক্ষরের ভুল ও বানানভেদ সামলায়', () => {
    expect(q('বাঘ্গ').hits[0].doc.id).toBe('species:bagh')
    expect(q('দোযেল').hits[0].doc.id).toBe('species:doyel')
  })

  it('মূল শব্দ মিললেও ভিন্ন রেকর্ডের নাম দেখায় না', () => {
    const r = q('বাঘের বৈজ্ঞানিক নাম কী')
    expect(r.hits[0].doc.id).toBe('species:bagh')
    expect(r.answer).toContain('Panthera tigris')
    expect(has(r, 'একই বা কাছাকাছি নামে')).toBe(false)
  })

  it('সর্বনাম কখনো প্রজাতির নাম হয় না (“তারা”)', () => {
    const r = q('তারা কী খায়?', [user('বাঘ ও হাতির মধ্যে পার্থক্য কী?'), ai('বাংলার বাঘ (Royal Bengal Tiger)')])
    expect(r.hits[0].doc.id).toBe('species:bagh')
  })
})

describe('রূপসী সহচর — সংবেদনশীল তথ্য', () => {
  it('সংবেদনশীল প্রজাতির নির্দিষ্ট অবস্থান প্রকাশ করে না', () => {
    const sp = SPECIES.find((s) => s.sensitive && s.whereToSee)
    expect(sp).toBeTruthy()
    if (!sp) return
    const r = q(`${sp.nameBn} কোথায় দেখা যায়?`)
    expect(r.hits[0].doc.id).toBe(`species:${sp.slug}`)
    expect(has(r, 'অবস্থান গোপন')).toBe(true)
    expect(norm(r.answer)).not.toContain(norm(sp.whereToSee!.slice(0, 24)))
  })
})

describe('রূপসী সহচর — খবর', () => {
  it('সাধারণ “খবর কী?” প্রশ্নে প্রকাশিত খবর দেখায়', () => {
    const r = q('সাম্প্রতিক খবর কী?')
    expect(r.intent).toBe('news')
    expect(ids(r).some((id) => id.startsWith('news:'))).toBe(true)
  })

  it('নির্দিষ্ট বিষয়ের খবর খুঁজে বের করে', () => {
    const r = q('সুন্দরবনের বাঘের খবর কী?')
    expect(r.intent).toBe('news')
    expect(ids(r)).toContain('news:sundarban-tiger-survey-2026')
  })
})

describe('রূপসী সহচর — ছবির রঙ', () => {
  const tiger = ['#e08a2e', '#1a1a1a', '#f2efe6', '#3f6b3a', '#6b4a2a']

  it('রঙের মিল ০–১০০ স্কেলে আসে এবং ক্রমানুসারে সাজানো থাকে', () => {
    const m = matchByColors(tiger, SPECIES)
    expect(m.colors.length).toBeGreaterThan(0)
    expect(m.matches.length).toBeGreaterThan(0)
    for (let i = 0; i < m.matches.length; i++) {
      expect(m.matches[i].score).toBeGreaterThanOrEqual(20)
      expect(m.matches[i].score).toBeLessThanOrEqual(100)
      if (i) expect(m.matches[i - 1].score).toBeGreaterThanOrEqual(m.matches[i].score)
    }
  })

  it('একই রকম রঙের প্রজাতি অনেক থাকলে নিশ্চিত বলে না', () => {
    const m = matchByColors(tiger, SPECIES)
    expect(m.rivals).toBeGreaterThan(3)
    expect(colorConfidence(m)).toBe(false)
  })

  it('রঙ না থাকলে কিছুই মেলে না', () => {
    const m = matchByColors([], SPECIES)
    expect(m.matches).toEqual([])
    expect(colorConfidence(m)).toBe(false)
  })
})

describe('রূপসী সহচর — কর্পাস ক্যাশ', () => {
  it('একই সময়ের মধ্যে ইনডেক্স একবারই বানায়; বাতিল করলে নতুন করে বানায়', async () => {
    let calls = 0
    const fake = {
      listSpecies: async () => {
        calls++
        return SPECIES.slice(0, 40)
      },
    } as unknown as Repo
    invalidateCorpus()
    const a = await getCorpus(fake, 60_000, { seedLoader: () => null, refresh: false })
    const b = await getCorpus(fake, 60_000, { seedLoader: () => null, refresh: false })
    expect(b).toBe(a)
    expect(calls).toBe(1)
    expect(a.species).toHaveLength(40)
    invalidateCorpus()
    const c = await getCorpus(fake, 60_000, { seedLoader: () => null, refresh: false })
    expect(c).not.toBe(a)
    expect(calls).toBe(2)
  })

  it('ক্যাশের সময় শেষ হলে নতুন করে বানায়', async () => {
    let calls = 0
    const fake = {
      listSpecies: async () => {
        calls++
        return SPECIES.slice(0, 10)
      },
    } as unknown as Repo
    invalidateCorpus()
    await getCorpus(fake, 0, { seedLoader: () => null, refresh: false })
    await getCorpus(fake, 0, { seedLoader: () => null, refresh: false })
    expect(calls).toBe(2)
  })
})

describe('রূপসী সহচর — নামের দল, স্থান ও মাপের regression', () => {
  it.each(['মৌমাছি', 'মশা', 'পিঁপড়া', 'বাদুড়'])('%s একটিমাত্র মূল-নামের রেকর্ডে আটকে থাকে না', (word) => {
    const r = q(word)
    expect(r.intent).toBe('overview')
    expect(r.result.total).toBeGreaterThan(10)
    expect(r.plan.entities).toEqual([])
  })

  it('সব পোকা Insecta-এর মধ্যে পড়ে; প্রজাপতির নামের উল্লেখই শর্ত নয়', () => {
    const r = q('পোকা')
    expect(r.result.total).toBe(SPECIES.filter((s) => s.group === 'kitpotongo' && s.taxonomy?.class === 'Insecta').length)
    const butterfly = q('প্রজাপতি')
    const families = new Set(['Papilionidae', 'Nymphalidae', 'Pieridae', 'Lycaenidae', 'Hesperiidae', 'Riodinidae'])
    expect(butterfly.result.total).toBeGreaterThan(100)
    expect(butterfly.result.species.every((r) => families.has(r.species.taxonomy?.family || ''))).toBe(true)
    expect(butterfly.result.species.some((r) => r.species.slug === 'atlas-moth')).toBe(false)
  })

  it('সাপ ও কুমির একই দলের দুটি বিকল্প ছাঁকনি—অসম্ভব AND নয়', () => {
    const union = new Set([...q('সাপ').result.species, ...q('কুমির').result.species].map((r) => r.species.slug))
    const r = q('সাপ ও কুমিরের তালিকা')
    expect(r.result.relaxed).toEqual([])
    expect(new Set(r.result.species.map((r) => r.species.slug))).toEqual(union)
  })

  it('ফড়িংয়ের বিভক্তি ও কুমিরের বর্গ মেনে চলে', () => {
    expect(q('ফড়িংয়ের নাম বলুন').result.total).toBe(q('ফড়িং').result.total)
    const r = q('সবচেয়ে বড় কুমির')
    expect(r.result.species.every((r) => /^(Crocodilia|Crocodylia)$/.test(r.species.taxonomy?.order || ''))).toBe(true)
    expect(r.result.species.some((r) => r.species.slug === 'nona-kumir')).toBe(true)
  })

  it('হরিণের খাদ্যে নাম থাকা অন্য প্রাণী হরিণ নয়', () => {
    const r = q('হরিণ')
    expect(r.result.species.length).toBeGreaterThan(1)
    expect(r.result.species.every((r) => r.species.taxonomy?.family === 'Cervidae')).toBe(true)
  })

  it.each(['নদী', 'দ্বীপ', 'হাওর', 'পাহাড়'])('%s স্থান-রেকর্ড, প্রাণী নয়', (word) => {
    const r = q(word)
    expect(r.result.total).toBeGreaterThan(1)
    expect(r.result.species.every((r) => r.species.type === 'sthan')).toBe(true)
    expect(r.followUps.every((f) => !norm(f).includes(norm('বিপন্ন প্রজাতি')))).toBe(true)
  })

  it.each(['সাজেকে পাখি', 'সিংড়ায় পাখি', 'সিংড়ায় কী আছে'])('অসংলগ্ন স্টেম বা উদ্ভিদের নামকে স্থানের প্রমাণ ধরে না: %s', (query) => {
    const r = q(query)
    expect(r.result.total).toBe(0)
    expect(r.result.relaxed).toEqual([])
    expect(r.lowConfidence).toBe(true)
    expect(r.plan.keys.some((k) => k.k === norm('সাজে'))).toBe(false)
  })

  it('চিটাগাংয়ের বানানভেদ স্থান-ছাঁকনি হিসেবেই থাকে', () => {
    const a = q('চিটাগাংয়ে পাখি')
    const b = q('চট্টগ্রামে পাখি')
    expect(a.plan.placeKeys).toContain(norm('চট্টগ্রাম'))
    expect(a.result.total).toBeGreaterThan(0)
    expect(new Set(a.result.species.map((r) => r.species.slug))).toEqual(new Set(b.result.species.map((r) => r.species.slug)))
  })

  it('লতা বা গুল্ম তালিকায় কবিতার শব্দ ধরে গাছ ঢোকে না', () => {
    const r = q('সবচেয়ে লম্বা লতা')
    expect(r.result.species[0].species.slug).toBe('beto')
    expect(r.result.species.some((r) => ['bel', 'sonalu'].includes(r.species.slug))).toBe(false)
    expect(q('গুল্ম').result.species.some((r) => r.species.slug === 'guloncho')).toBe(false)
  })

  it('নাম না বলে সবচেয়ে বড় জানতে চাইলে ভিন্ন জিনিসের মাপ মিশিয়ে উত্তর দেয় না', () => {
    const r = q('সবচেয়ে বড় কোনটি')
    expect(r.intent).toBe('clarify')
    expect(r.lowConfidence).toBe(true)
    expect(r.result.total).toBe(0)
  })

  it('স্থান ও ক্রম একসাথে রাখে, মাপ-পাওয়া রেকর্ডের সীমাও জানায়', () => {
    const r = q('সুন্দরবনের সবচেয়ে বড় প্রাণী')
    expect(r.plan.rank?.metric).toBe('len')
    expect(r.result.species[0].species.slug).toBe('nona-kumir')
    expect(r.result.filtered).toBeGreaterThan(r.result.measured!)
    expect(has(r, 'মাপ পাওয়া')).toBe(true)
    expect(has(r, 'গড় ধরে')).toBe(true)
  })

  it('ওজন নেই মানে দৈর্ঘ্যকে ওজন বলে চালায় না', () => {
    const r = q('সবচেয়ে ভারী পোকা')
    expect(r.result.measured).toBe(0)
    expect(has(r, 'ক্রম দেওয়া হলো না')).toBe(true)
  })

  it('একাধিক কথোপকথনেও আগের তালিকার স্থান ও সংরক্ষণ-ছাঁকনি হারায় না', () => {
    const first = q('সুন্দরবনের পাখি')
    const history: ChatTurn[] = [user('সুন্দরবনের পাখি'), ai(first.answer)]
    const second = q('এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?', history)
    const third = q('এর মধ্যে কতগুলো?', [...history, user('এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?'), ai(second.answer)])
    expect(third.result.total).toBe(second.result.total)
    expect(third.result.species.every((r) => r.species.group === 'pakhi' && iucnInfo(r.species.conservation).threatened)).toBe(true)
  })

  it('রঙের মতো পাঠ্য-ছাঁকনিও পরের প্রশ্নে থাকে', () => {
    const first = q('লাল পাখি')
    const r = q('এর মধ্যে বিপন্ন প্রজাতি কোনগুলো?', [user('লাল পাখি'), ai(first.answer)])
    const expected = first.result.species.filter((r) => iucnInfo(r.species.conservation).threatened).map((r) => r.species.slug)
    expect(new Set(r.result.species.map((r) => r.species.slug))).toEqual(new Set(expected))
  })

  it('আগের তালিকা থাকলে সবচেয়ে বড় প্রশ্নে সেই দলেই তুলনা করে', () => {
    const r = q('সবচেয়ে বড় কোনটি?', [user('পাখি'), ai('পাখির তালিকা')])
    expect(r.intent).toBe('list')
    expect(r.result.species.every((r) => r.species.group === 'pakhi')).toBe(true)
  })

  it('আরও বলুন আগের প্রজাতির প্রসঙ্গ ধরে', () => {
    const r = q('আরও বলুন', [user('দোয়েল সম্পর্কে বলুন'), ai('দোয়েল')])
    expect(r.hits[0].doc.id).toBe('species:doyel')
  })

  it('জাতীয় ফল কাঁঠাল; আলাদা help-index থাকলেও নির্দিষ্ট তথ্য দেয়', () => {
    const fruit = q('জাতীয় ফল কী?')
    expect(ids(fruit)[0]).toBe('species:kanthal')
    expect(has(fruit, 'কাঁঠাল')).toBe(true)
    const bird = q('জাতীয় পাখির খাদ্য কী?')
    expect(ids(bird)[0]).toBe('species:doyel')
    expect(has(bird, 'খাদ্য')).toBe(true)
  })
})

describe('মাপের সীমা', () => {
  it.each(['সবচেয়ে বড় ফুল', 'সবচেয়ে বড় ফল'])('গাছের উচ্চতা দিয়ে %s বলে না', (query) => {
    const r = q(query)
    expect(r.plan.rank).toBeUndefined()
    expect(r.plan.rankNote).toBeTruthy()
    expect(r.lowConfidence).toBe(true)
    expect(has(r, 'ক্রম দেওয়া হলো না')).toBe(true)
  })

  it('মাপের অনুপস্থিতিও পর্যালোচনাযোগ্য ঘাটতি', () => {
    const r = q('সবচেয়ে ভারী পোকা')
    expect(r.lowConfidence).toBe(true)
    expect(r.missingInfo).toBeTruthy()
  })
})
