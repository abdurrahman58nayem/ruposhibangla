import { describe, expect, it } from 'vitest'
import { measureOf, sizeOf, type SizeMetric } from '@/lib/ai/size'
import { norm, resolveStem, stemCandidates, bnLocative } from '@/lib/ai/text'
import { fixtureSpecies } from '../fixtures/ai'

describe('Bengali measurement parsing', () => {
  it.each<[string, SizeMetric, number]>([
    ['২০–৩০ সেন্টিমিটার', 'len', 0.25], ['১৪০–১৯০ মিলিমিটার', 'len', 0.165],
    ['দৈর্ঘ্য ১৮–২৪ মিটার; ওজন ৪০–৮০ টন', 'len', 21],
    ['দৈর্ঘ্য ১৮–২৪ মিটার; ওজন ৪০–৮০ টন', 'wt', 60000],
    ['উচ্চতা ১০-২০ মিটার; ফল ৩০ কেজি', 'height', 15],
    ['লতা ১০–৫০ মিটার', 'height', 30], ['2.5 কেজি', 'wt', 2.5],
    ['মোট দৈর্ঘ্য ২,৯০০ কিমি', 'len', 2900000], ['২ কিলোমিটার', 'len', 2000],
    ['১০ ফুট', 'len', 3.048], ['৫ মিমি', 'len', 0.005], ['৫০ গ্রাম', 'wt', 0.05],
    ['১ থেকে ৩ মিটার', 'len', 2],
    ['দৈর্ঘ্য সাধারণত ৫–১০ মিলিমিটার (প্রজাতিভেদে ভিন্ন)', 'len', 0.0075],
  ])('%s (%s)', (text, metric, value) => {
    expect(measureOf(text, metric)?.value).toBeCloseTo(value, 8)
  })

  it.each(['দৈর্ঘ্য প্রজাতিভেদে ভিন্ন', 'কয়েক মিটার থেকে ৩০ মিটার', 'কয়েক সেন্টিমিটার থেকে ১–২ মিটার', '', 'উল্লেখ নেই'])('does not invent a size: %s', (text) => {
    expect(measureOf(text, 'height')).toBeNull()
  })

  it('prefers body length to wingspan, using wingspan only as a stated fallback', () => {
    expect(measureOf('ডানার বিস্তার ২ মিটার; দেহ ৫০ সেন্টিমিটার', 'len')?.value).toBe(0.5)
    expect(measureOf('পাখার বিস্তার ১৪০–১৯০ মিলিমিটার', 'len')?.value).toBeCloseTo(0.165)
  })

  it('does not rank plant height by leaf size or body weight by fruit/prey weight', () => {
    expect(measureOf('পাতা ২০ মিটার; উচ্চতা ২ মিটার', 'height')?.value).toBe(2)
    expect(measureOf('ফল ২০ কেজি', 'wt')).toBeNull()
    expect(measureOf('শিকার ৮০ কেজি', 'wt')).toBeNull()
    expect(measureOf('লেজ ৩০ সেমি', 'len')).toBeNull()
  })

  it('does not mistake area, width or depth for a river’s length', () => {
    const place = (sizeOrHeight: string) => fixtureSpecies({ type: 'sthan', sizeOrHeight })
    expect(sizeOf(place('আয়তন ৫০ বর্গকিমি; প্রস্থ ৪ কিমি; গভীরতা ১০ মিটার'), 'len')).toBeNull()
    expect(sizeOf(place('দৈর্ঘ্য ১০০ কিমি; প্রস্থ ৪ কিমি'), 'len')?.value).toBe(100000)
    expect(sizeOf(place('উচ্চতা ১০০০ মিটার'), 'height')).toBeNull()
  })

  it('does not treat literature records as measurable organisms', () => {
    expect(sizeOf(fixtureSpecies({ type: 'sahitto', sizeOrHeight: '১০০ মিটার' }), 'len')).toBeNull()
  })
})

describe('Bengali normalization and inflection', () => {
  it('handles decomposed nukta, vowel signs, joiners and Latin names', () => {
    expect(norm('দোয়েল')).toBe(norm('দোয়েল'))
    expect(norm('ব\u200dাঘ')).toBe(norm('বাঘ'))
    expect(norm('PANTHERA TIGRIS')).toBe('panthera tigris')
  })

  it.each([['ফড়িংয়ের', 'ফড়িং'], ['পদ্মায়', 'পদ্মা'], ['টাঙ্গুয়ার', 'টাঙ্গুয়া'], ['পাখির', 'পাখি']])('can resolve %s to %s', (word, base) => {
    expect(stemCandidates(norm(word)).some((s) => s.s === norm(base))).toBe(true)
    expect(resolveStem(norm(word), new Set([norm(base)]))).toBe(norm(base))
  })

  it('does not blindly remove a lexical ending without a vocabulary match', () => {
    expect(resolveStem(norm('সময়'), new Set([norm('সময়')]))).toBe(norm('সময়'))
    expect(norm(bnLocative('পদ্মা'))).toBe(norm('পদ্মায়'))
  })
})
