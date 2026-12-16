import { describe, expect, it } from 'vitest'
import { buildDocs, retrieve, tokenize } from '@/lib/ai'
import { toLiteSpecies } from '@/lib/repo/lite'
import { DEFAULT_SETTINGS, SPECIES } from '@/data/seed'
import type { Species } from '@/lib/types'

const docs = buildDocs(SPECIES.map(toLiteSpecies), [], [], DEFAULT_SETTINGS)
const top = (q: string) => retrieve(docs, q, 1)[0]

describe('এআই অনুসন্ধান — টোকেনাইজার', () => {
  it('যতিচিহ্ন, হাইফেন ও স্ল্যাশে শব্দ ভাগ হয়', () => {
    expect(tokenize('বাঘ-লেজ বানর')).toEqual(['বাঘ', 'লেজ', 'বানর'])
    expect(tokenize('ধামন / দাঁড়াশ সাপ')).toEqual(['ধামন', 'দাঁড়াশ', 'সাপ'])
  })

  it('যুক্তাক্ষরের দুই রকম রূপ একই টোকেন দেয় (য়/য়, ড়/ড়, ঢ়/ঢ়)', () => {
    // আগে একত্রিত (U+09DF) ও বিচ্ছিন্ন (য + ়) রূপ আলাদা টোকেন হতো
    expect(tokenize('স্তন্যপা\u09DFী')).toEqual(tokenize('স্তন্যপা\u09AF\u09BCী'))
    expect(tokenize('দো\u09DFেল')).toEqual(tokenize('দো\u09AF\u09BCেল'))
    expect(tokenize('ড়া\u09A1\u09BCক')).toEqual(tokenize('ড়া\u09DCক'))
    expect(tokenize('ঢ়া\u09A2\u09BCন')).toEqual(tokenize('ঢ়া\u09DDন'))
  })

  it('স্টপ-ওয়ার্ড ও এক অক্ষরের শব্দ বাদ যায়', () => {
    expect(tokenize('বলুন দোয়েল সম্পর্কে')).toEqual(['দোয়েল'])
    expect(tokenize('')).toEqual([])
  })
})

describe('এআই অনুসন্ধান — র‍্যাঙ্কিং', () => {
  it('“বাঘ” প্রশ্নে বাংলার বাঘ সবার আগে (মাছ বা বানর নয়)', () => {
    expect(top('বাঘ').doc.id).toBe('species:bagh')
    expect(top('বাঘ কোথায় থাকে?').doc.id).toBe('species:bagh')
  })

  it('“মাছি” প্রশ্নে মৌমাছি নয়, সঠিক মাছি আগে', () => {
    expect(top('ঘরের মাছি').doc.id).toBe('species:ghorer-machhi')
    expect(top('ফলের মাছি').doc.id).toBe('species:phol-machhi')
  })

  it('যুক্তাক্ষরের অন্য রূপে লিখলেও একই প্রজাতি পাওয়া যায়', () => {
    expect(top('দো\u09DFেল').doc.id).toBe('species:doyel')
    expect(top('দো\u09AF\u09BCেল').doc.id).toBe('species:doyel')
  })

  it('একাধিক শব্দের নামে শেষ শব্দটি মিললে সেটি এগিয়ে থাকে', () => {
    expect(top('নোনা কুমির').doc.id).toBe('species:nona-kumir')
    expect(top('এশীয় হাতি').doc.id).toBe('species:hati')
  })

  it('সিডের বাইরের প্রশ্নে কিছুই না পাওয়া ভালো — অনুমান করে উত্তর দেওয়া হয় না', () => {
    expect(retrieve(docs, 'কোয়ান্টাম টেলিপোর্টেশন জাইরোস্কোপ', 5)).toEqual([])
  })

  it('অর্থহীন প্রশ্নে স্কোর শূন্য', () => {
    expect(retrieve(docs, '   ', 5)).toEqual([])
    expect(retrieve(docs, 'বলুন', 5)).toEqual([])
  })
})

describe('এআই অনুসন্ধান — lite রেকর্ডে কাজ করে', () => {
  it('lite রেকর্ডে description না থাকলেও ডক তৈরি হয়', () => {
    const lite = toLiteSpecies(SPECIES[0] as Species)
    expect(lite).not.toHaveProperty('description')
    const built = buildDocs([lite], [], [], DEFAULT_SETTINGS)
    expect(built[0].text).not.toContain('undefined')
    expect(built[0].text.length).toBeGreaterThan(20)
  })
})
