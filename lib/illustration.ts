/**
 * §12 — প্রকল্পের নিজস্ব চিত্রণ (`public/illustrations/**`) কখনোই প্রকৃত আলোকচিত্র নয়।
 *
 * ছবির পথ থেকে চিত্রণের ধরন ও ব্যাজ-লেবেল বের করে, যাতে কার্ড, অনুসন্ধান-তালিকা ও
 * অন্যান্য জায়গায় একই লেবেল দেখানো যায়:
 *  - `species-realistic/` — রিয়েলস্টিক চিত্রণ (AI-সহায়তায় তৈরি; আসল ছবির মতো দেখতে)
 *  - `species/`           — প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায় তৈরি)
 *  - অন্যান্য (`landscapes/`) — স্থানের সাধারণ ইলাস্ট্রেশন
 */
export type IllustrationKind = 'realistic' | 'species' | 'landscape'

export function illustrationKind(image?: string | null): IllustrationKind | null {
  if (!image) return null
  if (image.startsWith('/illustrations/species-realistic/')) return 'realistic'
  if (image.startsWith('/illustrations/species/')) return 'species'
  if (image.startsWith('/illustrations/')) return 'landscape'
  return null
}

export const ILLUSTRATION_BADGE: Record<IllustrationKind, string> = {
  realistic: 'AI-চিত্রণ · প্রকৃত ছবি নয়',
  species: 'প্রতিনিধিত্বমূলক চিত্রণ',
  landscape: 'প্রতিনিধিত্বমূলক ইলাস্ট্রেশন',
}
