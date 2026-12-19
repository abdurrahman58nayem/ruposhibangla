import type { GroupId, PostCategory } from '@/lib/types'

/** Temporary publishing policy. Viewing existing editorial/community videos remains available. */
export const VIDEO_UPLOADS_ENABLED = false
export const VIDEO_UPLOAD_NOTICE = 'নতুন ভিডিও ও রিলস আপলোড আপাতত বন্ধ। ছবি শেয়ার করতে এবং আগের রিলস দেখতে পারবেন।'
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'] as const

/** Current canonical GroupIds, not the old misspellings (stonyopayi/ful/nodi/etc.). */
export function postCategoryForGroup(group: GroupId | string): PostCategory {
  if (['pranijogot', 'pakhi', 'machh', 'stanapayi', 'sarisrip', 'ubhochor', 'kitpotongo', 'ameruddondi'].includes(group)) return 'prani'
  if (['udbhidful', 'gachhbon', 'chhatrak', 'onujib'].includes(group)) return 'udbhid'
  if (['nadi', 'pahar', 'grambangla'].includes(group)) return 'grambangla'
  if (group === 'songrokkhon') return 'songrokkhon'
  return 'other'
}

export function isVideoSubmission(data: { kind?: unknown; mediaType?: unknown; mediaUrl?: unknown }): boolean {
  if (data.kind === 'video' || data.kind === 'reel' || data.mediaType === 'video') return true
  if (typeof data.mediaUrl !== 'string') return false
  try {
    const url = new URL(data.mediaUrl, 'https://internal.invalid')
    return /\.(mp4|webm|mov|m4v|ogg|ogv|avi|m3u8)$/i.test(url.pathname) || /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(url.hostname)
  } catch { return false }
}

/** Browser-facing media references cannot contain javascript:, credentials or protocol-relative URLs. */
export function isSafeMediaUrl(value: string): boolean {
  if (!value) return true
  if (/[\\\u0000-\u0020]/.test(value)) return false
  if (value.startsWith('/')) return !value.startsWith('//')
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && !u.username && !u.password
  } catch { return false }
}
