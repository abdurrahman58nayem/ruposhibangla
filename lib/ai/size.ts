/** Parse recorded measurements, not biological maxima. Ranges use their midpoint. */
import type { Species } from '@/lib/types'
import { norm } from './text'
import { plantFormOf } from './facts'

export type SizeMetric = 'len' | 'height' | 'wt'
export type Measurement = { value: number; text: string }

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
function num(s: string): number {
  return parseFloat(s.replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c))).replace(/,/g, ''))
}

/** [unit, metres or kilograms, dimension] — longest unit names must match first. */
const UNITS: [string, number, 'len' | 'wt'][] = [
  ['সেন্টিমিটার', 0.01, 'len'], ['মিলিমিটার', 0.001, 'len'], ['কিলোমিটার', 1000, 'len'],
  ['মিটার', 1, 'len'], ['সেমি', 0.01, 'len'], ['মিমি', 0.001, 'len'],
  ['কিমি', 1000, 'len'], ['ফুট', 0.3048, 'len'], ['ইঞ্চি', 0.0254, 'len'], ['মি', 1, 'len'],
  ['কিলোগ্রাম', 1, 'wt'], ['মিলিগ্রাম', 0.000001, 'wt'], ['কেজি', 1, 'wt'], ['গ্রাম', 0.001, 'wt'], ['টন', 1000, 'wt'],
].sort((a, b) => String(b[0]).length - String(a[0]).length) as [string, number, 'len' | 'wt'][]

const pattern = (s: string) => new RegExp(norm(s))
/** Body/whole-plant measurements only, never a tail, a leaf or the weight of prey. */
const SKIP: Record<SizeMetric, RegExp> = {
  len: pattern('লেজ|ঠোঁট|ডিম'),
  height: pattern('পাতা|ফুল|ফল|শিকড়|বীজ'),
  wt: pattern('ডিম|খাদ্য|শিকার|বোঝা|পালক|ফল'),
}
const WING = pattern('ডানার বিস্তার|ডানা মেললে|ডানা ছড়ালে|পাখার বিস্তার')
const PLACE_SKIP = pattern('আয়তন|বর্গ|হেক্টর|প্রস্থ|গভীরতা|নির্ভরযোগ্য তথ্য')
const VAGUE = norm('কয়েক')
const NUM = '[০-৯0-9][০-৯0-9,]*(?:\\.[০-৯0-9]+)?'
const RE = new RegExp(`(${NUM})\\+?\\s*(?:(?:[-–—]|থেকে)\\s*(${NUM})\\+?\\s*)?(${UNITS.map(([u]) => u).join('|')})(?![ঀ-৿])`, 'g')

function scan(text: string, metric: SizeMetric, skipWing: boolean, place = false): Measurement | null {
  for (const seg of norm(text).split(/[;।]|\sএবং\s/)) {
    if ((place ? PLACE_SKIP : SKIP[metric]).test(seg)) continue
    // “কয়েক মিটার থেকে ৩০ মিটার” has no definite lower endpoint.
    if (seg.includes(VAGUE) && seg.includes('থেকে')) continue
    if (skipWing && WING.test(seg)) continue
    RE.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = RE.exec(seg))) {
      const u = UNITS.find(([unit]) => unit === m![3])
      if (!u || u[2] !== (metric === 'height' ? 'len' : metric)) continue
      const a = num(m[1])
      const b = m[2] ? num(m[2]) : a
      if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) continue
      if (/বর্গ/.test(seg.slice(Math.max(0, m.index - 12), m.index))) continue
      return { value: ((a + b) / 2) * u[1], text: m[0].trim() }
    }
  }
  return null
}

/** First relevant measurement. Wing span is only a fallback when body length is absent. */
export function measureOf(text: string | undefined | null, metric: SizeMetric): Measurement | null {
  if (!text) return null
  if (metric !== 'len') return scan(text, metric, false)
  return scan(text, metric, true) ?? scan(text, metric, false)
}

export function sizeOf(sp: Species, metric: SizeMetric): Measurement | null {
  if (sp.type === 'sthan') return metric === 'len' ? scan(sp.sizeOrHeight || '', metric, false, true) : null
  if (sp.type !== 'prani' && sp.type !== 'udbhid') return null
  if (metric === 'height' && plantFormOf(sp) === 'vine') return null
  return measureOf(sp.sizeOrHeight, metric)
}
