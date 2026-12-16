import type { Species } from '@/lib/types'

/**
 * তালিকা/কার্ডে লাগে না এমন ভারী বিস্তারিত লেখার ফিল্ড।
 *
 * সিডের ১,৯২৭টি রেকর্ডের মোট আকারের প্রায় ৮৮% এই ফিল্ডগুলোতেই থাকে
 * (stubArchive, description, ecologicalRole, conservationActions, distribution,
 * identification, physical, threats, behavior, reproduction, sources, whereToSee,
 * season)। হোম/ফিড/তালিকা পাতা আগে পুরো টেবিল (`limit: 5000`) তুলে আনত — Neon-এ
 * প্রতি রিকোয়েস্টে ~২০ MB। `fields: 'lite'` দিলে কেবল কার্ডের জন্য দরকারি ফিল্ডগুলো
 * আসে (~১২%)।
 *
 * `conflictingInfo` রাখা হয়েছে — /songrokkhon-এর “যাচাই করা যায়নি” তালিকায় এটি দেখানো হয়
 * (মাত্র ১৭ KB)।
 */
export const HEAVY_SPECIES_FIELDS = [
  'stubArchive',
  'description',
  'ecologicalRole',
  'conservationActions',
  'distribution',
  'identification',
  'physical',
  'threats',
  'behavior',
  'reproduction',
  'sources',
  'whereToSee',
  'season',
] as const

/** নতুন অবজেক্ট দেয় (ইন-মেমোরি রেকর্ড কখনো বদলায় না) */
export function toLiteSpecies(s: Species): Species {
  const out: Record<string, unknown> = { ...s }
  for (const k of HEAVY_SPECIES_FIELDS) delete out[k]
  return out as Species
}
