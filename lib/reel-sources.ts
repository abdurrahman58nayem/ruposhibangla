/**
 * রিল-উৎস পরিসংখ্যান — “রিলগুলো এলো কোথা থেকে” প্রশ্নের সৎ উত্তর।
 *
 * নীতি: প্রতিটি সংখ্যা সত্যিকারের ডেটা থেকে গোনা হয়, কোথাও হাতে লেখা নয়।
 * কোনো রিল দেখানো হয়নি এমন প্রজাতিও আলাদা করে গোনা হয়, যাতে “ভিডিও আছে”
 * আর “রিলে দেখা যাচ্ছে” — এই দুইয়ের ফারাক লুকিয়ে না যায়।
 */
import type { Species } from './types'
import { CURATED_REELS, speciesMediaReels } from './curated-reels'
import { CATEGORIES } from './categories'

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]))

export type ReelSourceRow = {
  key: string
  label: string
  count: number
  note: string
}

export type ReelGroupGap = {
  group: string
  population: number
  withReel: number
}

export type ReelStats = {
  curated: number
  speciesReels: number
  total: number
  /** হোস্ট → কতটি রিল (mediaUrl থেকে গোনা) */
  hosts: { host: string; count: number }[]
  /** লাইসেন্স → কতটি রিল */
  licenses: { license: string; count: number }[]
  /** প্রজাতির মিডিয়া আছে কিন্তু রিল হিসেবে দেখানো যাচ্ছে না */
  blocked: {
    total: number
    species: number
    reasons: ReelSourceRow[]
  }
  /** জীবগোষ্ঠীভিত্তিক ফারাক — কোন দলে রিল নেই/কম */
  groupGaps: ReelGroupGap[]
}

const DIRECT_VIDEO = /\.(webm|mp4|ogv|ogg|mov|m4v)(\?.*)?$/i

export type MediaBlockReason =
  | 'not-direct'
  | 'no-credit'
  | 'no-license'
  | 'uncertain-license'
  | 'no-license-url'
  | 'no-source'

/**
 * একটি ভিডিও রিল-ফিডে আসতে বাধা কেন — একই নিয়ম ড্যাশবোর্ড, CSV ও টেস্টে।
 * (আগে শর্তগুলো তিন জায়গায় আলাদা লেখা ছিল, তাই সংখ্যা মিলত না।)
 */
export function blockerReasons(media: {
  url?: string
  kind?: string
  credit?: string
  license?: string
  licenseUrl?: string
  sourceUrl?: string
}): MediaBlockReason[] {
  if (media.kind !== 'video') return []
  const out: MediaBlockReason[] = []
  if (!media.url || !DIRECT_VIDEO.test(media.url)) out.push('not-direct')
  if (!media.credit) out.push('no-credit')
  if (!media.license) out.push('no-license')
  else if (media.license === 'যাচাই বাকি') out.push('uncertain-license')
  if (!media.licenseUrl) out.push('no-license-url')
  if (!media.sourceUrl) out.push('no-source')
  return out
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return 'অজানা'
  }
}

export function summarizeReelSources(species: Species[]): ReelStats {
  const speciesReels = speciesMediaReels(species)
  const all = [...CURATED_REELS, ...speciesReels]

  const hostCount = new Map<string, number>()
  const licenseCount = new Map<string, number>()
  for (const reel of all) {
    if (reel.mediaUrl) {
      const host = hostOf(reel.mediaUrl)
      hostCount.set(host, (hostCount.get(host) || 0) + 1)
    }
    const license = reel.curatedAttribution?.license || 'ক্রেডিট নেই'
    licenseCount.set(license, (licenseCount.get(license) || 0) + 1)
  }
  const toRows = (map: Map<string, number>) =>
    [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }))

  // কোন কারণে ভিডিও থাকা সত্ত্বেও রিল হয়নি — প্রতিটি কারণ আলাদা করে গোনা
  let notDirectFile = 0
  let noLicenseUrl = 0
  let noCredit = 0
  let noLicense = 0
  let uncertainLicense = 0
  let noSource = 0
  let totalVideos = 0
  const videoSlugs = new Set<string>()
  const reelSlugs = new Set(speciesReels.map((r) => r.speciesSlug).filter(Boolean) as string[])

  const reasonCount: Record<MediaBlockReason, number> = {
    'not-direct': 0,
    'no-credit': 0,
    'no-license': 0,
    'uncertain-license': 0,
    'no-license-url': 0,
    'no-source': 0,
  }
  for (const s of species) {
    for (const media of s.media || []) {
      if (media.kind !== 'video') continue
      totalVideos++
      videoSlugs.add(s.slug)
      for (const reason of blockerReasons(media)) reasonCount[reason]++
    }
  }
  notDirectFile = reasonCount['not-direct']
  noCredit = reasonCount['no-credit']
  noLicense = reasonCount['no-license']
  uncertainLicense = reasonCount['uncertain-license']
  noLicenseUrl = reasonCount['no-license-url']
  noSource = reasonCount['no-source']

  const reasons: ReelSourceRow[] = [
    {
      key: 'not-direct',
      label: 'সরাসরি ভিডিও-ফাইল নয় (YouTube/এম্বেড পেজ)',
      count: notDirectFile,
      note: 'রিলস ফিড HTML5 <video> চালায় — YouTube লিংক ওখানে চলবে না। প্রজাতি-পেজে এম্বেড হিসেবে দেখা যায়।',
    },
    {
      key: 'no-license-url',
      label: 'লাইসেন্স-লিংক নেই',
      count: noLicenseUrl,
      note: 'রিলে লাইসেন্সের লিংক দেখানো বাধ্যতামূলক (§১২); লিংক না থাকলে ক্রেডিট অসম্পূর্ণ।',
    },
    {
      key: 'uncertain-license',
      label: 'লাইসেন্স “যাচাই বাকি”',
      count: uncertainLicense,
      note: 'যাচাই না হওয়া লাইসেন্স নিয়ে দেখানো হয় না।',
    },
    { key: 'no-credit', label: 'ক্রেডিট নেই', count: noCredit, note: 'ক্রেডিট ছাড়া মিডিয়া দেখানো হয় না।' },
    { key: 'no-license', label: 'লাইসেন্স-নাম নেই', count: noLicense, note: 'লাইসেন্স লেখা না থাকলে দেখানো হয় না।' },
    { key: 'no-source', label: 'মূল উৎসের লিংক নেই', count: noSource, note: 'মূল উৎস ছাড়া যাচাই করা যায় না।' },
  ].filter((row) => row.count > 0)

  const blockedSlugs = [...videoSlugs].filter((slug) => !reelSlugs.has(slug))

  // জীবগোষ্ঠীভিত্তিক: জনসংখ্যা বনাম রিলে দেখা যাওয়া প্রজাতি
  const groupPop = new Map<string, number>()
  for (const s of species) {
    if (!['prani', 'udbhid', 'sthan'].includes(s.type)) continue
    const key = s.group || s.type
    groupPop.set(key, (groupPop.get(key) || 0) + 1)
  }
  const groupReel = new Map<string, number>()
  for (const slug of reelSlugs) {
    const s = species.find((x) => x.slug === slug)
    if (!s) continue
    const key = s.group || s.type
    groupReel.set(key, (groupReel.get(key) || 0) + 1)
  }
  const groupGaps: ReelGroupGap[] = [...groupPop.entries()]
    .map(([group, population]) => ({ group, population, withReel: groupReel.get(group) || 0 }))
    .sort((a, b) => a.withReel - b.withReel || b.population - a.population)

  return {
    curated: CURATED_REELS.length,
    speciesReels: speciesReels.length,
    total: all.length,
    hosts: toRows(hostCount).map((r) => ({ host: r.label, count: r.count })),
    licenses: toRows(licenseCount).map((r) => ({ license: r.label, count: r.count })),
    blocked: {
      total: totalVideos,
      species: blockedSlugs.length,
      reasons,
    },
    groupGaps,
  }
}

/** জীবগোষ্ঠীর বাংলা নাম — ক্যাটাগরি তালিকা থেকে, নতুন করে লিখতে হয় না */
export function groupLabel(group: string): string {
  return CATEGORY_LABELS[group] || group
}
