import { describe, it, expect } from 'vitest'
import { SPECIES } from '@/data/seed'
import { CURATED_REELS, speciesMediaReels } from '@/lib/curated-reels'
import { summarizeReelSources, groupLabel } from '@/lib/reel-sources'

describe('রিলের উৎস ও গ্যাপের হিসাব', () => {
  const stats = summarizeReelSources(SPECIES)

  it('মোট = নির্বাচিত + প্রজাতি-ভিডিও', () => {
    expect(stats.total).toBe(stats.curated + stats.speciesReels)
    expect(stats.curated).toBe(CURATED_REELS.length)
    expect(stats.speciesReels).toBe(speciesMediaReels(SPECIES).length)
  })

  it('প্রতিটি রিলের হোস্ট গোনা হয় — হোস্টের যোগফল = মোট', () => {
    const sum = stats.hosts.reduce((a, h) => a + h.count, 0)
    expect(sum).toBe(stats.total)
    expect(stats.hosts.every((h) => h.host !== 'অজানা')).toBe(true)
  })

  it('প্রতিটি রিলের লাইসেন্স গোনা হয় — যোগফল = মোট', () => {
    const sum = stats.licenses.reduce((a, l) => a + l.count, 0)
    expect(sum).toBe(stats.total)
    // রিল ফিডে লাইসেন্সহীন কিছু ঢোকে না
    expect(stats.licenses.find((l) => l.license === 'ক্রেডিট নেই')).toBeUndefined()
  })

  it('প্রকাশিত রিল শুধু মুক্ত লাইসেন্সের — কপিরাইটেড কিছু নয়', () => {
    const free = /^(CC0|CC BY)/i
    expect(stats.licenses.every((l) => free.test(l.license))).toBe(true)
  })

  it('যে ভিডিও রিলে আসছে না, তার প্রতিটি কারণের সংখ্যা ধনাত্মক', () => {
    for (const reason of stats.blocked.reasons) {
      expect(reason.count).toBeGreaterThan(0)
      expect(reason.note.length).toBeGreaterThan(10)
    }
    // কারণগুলো কখনোই মোট ভিডিও-সংখ্যার চেয়ে বেশি হতে পারে না
    for (const reason of stats.blocked.reasons) {
      expect(reason.count).toBeLessThanOrEqual(stats.blocked.total)
    }
  })

  it('জীবগোষ্ঠীর জনসংখ্যা কখনো ঋণাত্মক নয় এবং রিল ≤ জনসংখ্যা', () => {
    for (const gap of stats.groupGaps) {
      expect(gap.population).toBeGreaterThan(0)
      expect(gap.withReel).toBeGreaterThanOrEqual(0)
      expect(gap.withReel).toBeLessThanOrEqual(gap.population)
    }
  })

  it('জীবগোষ্ঠীর বাংলা নাম ক্যাটাগরি তালিকা থেকেই আসে', () => {
    expect(groupLabel('pakhi')).toBe('পাখি')
    expect(groupLabel('unknown-group')).toBe('unknown-group')
  })

  it('প্রজাতি-রিলের প্রতিটি প্রজাতির লিংক সঠিক পথে যায়', () => {
    for (const reel of speciesMediaReels(SPECIES)) {
      expect(reel.speciesHref).toBeTruthy()
      expect(reel.speciesSlug).toBeTruthy()
      expect(reel.mediaUrl).toMatch(/\.(webm|mp4|ogv|ogg|mov|m4v)$/i)
      expect(reel.curatedAttribution?.sourceUrl).toBeTruthy()
      expect(reel.curatedAttribution?.licenseUrl).toBeTruthy()
    }
  })
})
