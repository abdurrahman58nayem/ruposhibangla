/** Trusted deployment origin for canonical/sitemap/reset links. Never derive email links from Host. */
export const DEFAULT_SITE_URL = 'https://ruposhibangla.vercel.app'

export function siteUrl(): string {
  const candidate = (process.env.NEXT_PUBLIC_SITE_URL || '').trim()
  if (!candidate) return DEFAULT_SITE_URL
  try {
    const url = new URL(candidate)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return DEFAULT_SITE_URL
    return url.origin
  } catch { return DEFAULT_SITE_URL }
}
