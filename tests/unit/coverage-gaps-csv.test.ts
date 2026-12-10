import { describe, expect, it } from 'vitest'
import { COVERAGE_FIELDS, fieldApplies } from '@/lib/coverage'
import type { Species } from '@/lib/types'

/**
 * §২৬গ — কভারেজ-ফাঁক CSV রপ্তানি।
 *
 * রুটটি (app/api/admin/coverage/gaps/route.ts) সেশন ও রেপো ধরে চলে, তাই
 * এখানে তার **দুই মূল নিয়ম** সরাসরি যাচাই করা হচ্ছে:
 *   ১) কোন রেকর্ড সারিতে আসবে → `fieldApplies(type, field)` + খালি-মান নির্ণয়
 *   ২) CSV নিরাপত্তা → উদ্ধৃতি ও সূত্র-ইনজেকশন (=, +, -, @)
 * রুটের `csvCell` ও `isBlank` হুবহু এখানে কপি করা — নিয়ম বদলালে দুটোই
 * একসাথে বদলাতে হবে, তাই এই পরীক্ষা রক্ষাকবচ।
 */

const EMPTYISH = new Set(['', '—', 'absent'])

function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value as object).length === 0
  return EMPTYISH.has(String(value).trim())
}

function csvCell(value: unknown): string {
  const text = String(value ?? '')
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

function sp(partial: Partial<Species> & Pick<Species, 'slug' | 'type' | 'group'>): Species {
  return {
    category: 'অন্যান্য',
    nameBn: partial.slug,
    nameEn: '',
    scientificName: '',
    summary: '',
    description: '',
    habitat: '',
    conservation: 'LC',
    colorTags: [],
    image: '/seed/x.jpg',
    sources: [{ title: 'সূত্র' }],
    dataStatus: 'verified',
    taxonomy: { family: 'Testidae' },
    ...partial,
  } as Species
}

describe('কভারেজ-ফাঁক CSV', () => {
  it('খালি, ড্যাশ ও absent — তিনটিই ফাঁক হিসেবে ধরা পড়ে', () => {
    for (const blank of [undefined, null, [], {}, '', '   ', '—', 'absent']) {
      expect(isBlank(blank), `ফাঁকা হিসেবে ধরেনি: ${JSON.stringify(blank)}`).toBe(true)
    }
  })

  it('সত্যিকারের মান ফাঁক নয়', () => {
    expect(isBlank('কোয়েল')).toBe(false)
    expect(isBlank(['কোয়েল', 'বটেরা'])).toBe(false)
    expect(isBlank('৪৫ সেমি')).toBe(false)
  })

  it('অপ্রযোজ্য ক্ষেত্র CSV-তে আসে না — স্থানের taxonomy নয়', () => {
    // স্থান রেকর্ডে taxonomy প্রযোজ্য নয়, তাই taxonomy ফাঁকা হলেও সারি আসবে না
    expect(fieldApplies('sthan', 'taxonomy')).toBe(false)
    // স্থানের আকার/উচ্চতা (এলাকা/উচ্চতা) প্রযোজ্য — এটাই ৩৭টি আসল ফাঁক
    expect(fieldApplies('sthan', 'sizeOrHeight')).toBe(true)
    // প্রাণীর উৎপত্তি প্রযোজ্য (পাখি = type 'prani', group 'pakhi')
    expect(fieldApplies('prani', 'origin')).toBe(true)
    // অজানা ধরন হলে কিছুই প্রযোজ্য নয়
    expect(fieldApplies(undefined, 'otherNames')).toBe(false)
  })

  it('CSV-এর প্রতিটি ক্ষেত্রই কভারেজের চারটি ক্ষেত্রের একটি', () => {
    // রুট অবৈধ field পেলে 400 দেয় — এখানে নিশ্চিত করি তালিকাটাই সীমা
    expect(COVERAGE_FIELDS).toEqual(['otherNames', 'origin', 'sizeOrHeight', 'taxonomy'])
  })

  it('CSV কোট ও সূত্র-ইনজেকশন ঠেকায়', () => {
    expect(csvCell('কোয়েল')).toBe('"কোয়েল"')
    expect(csvCell('a"b')).toBe('"a""b"')
    expect(csvCell('=1+1')).toBe(`"'=1+1"`)
    expect(csvCell('+SUM(A1)')).toBe(`"'+SUM(A1)"`)
    expect(csvCell('-2')).toBe(`"'-2"`)
    expect(csvCell('@import')).toBe(`"'@import"`)
    expect(csvCell('ক, খ')).toBe('"ক, খ"')
    expect(csvCell(undefined)).toBe('""')
  })
})
