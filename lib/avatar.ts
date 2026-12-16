/**
 * অবতার/লোগোর ছোট সংস্করণ।
 *
 * `/brand/logo-mark.png` ও `/brand/logo-mark-512.png` প্রতিটি ২৪০–৩৪৫ KB। চ্যানেলের
 * অবতার হিসেবে এটি প্রতিটি পোস্ট কার্ডে (হোম পাতায় ১১টি `<img>`) eager লোড হতো —
 * অর্থাৎ প্রথম পেইন্টের সাথে সাথে ~২.৭ MB। ৪০ px-এর অবতারের জন্য ৯৬ px সংস্করণ
 * (১৫ KB) যথেষ্ট। ডেটাবেজে পুরোনো পথ থাকলেও এই ফাংশন ছোট ফাইলে পাঠিয়ে দেয়।
 */
const SMALL_AVATAR = '/brand/logo-mark-96.png'
const SMALL_LOGO = '/brand/logo-mark-192.png'
const BIG_LOGO = new Set(['/brand/logo-mark.png', '/brand/logo-mark-512.png'])

/** ৩২–৪০ px অবতারের জন্য উপযুক্ত src; বড় প্রোফাইল ছবির (৮০ px+) জন্য `size: 'md'` */
export function avatarSrc(url?: string | null, size: 'sm' | 'md' = 'sm'): string {
  if (!url) return ''
  if (!BIG_LOGO.has(url)) return url
  return size === 'md' ? SMALL_LOGO : SMALL_AVATAR
}

/** হেডার/ফুটারের লোগো (৪০–৪৮ px, ২×–৩× ডিসপ্লের জন্য ১৯২ px) */
export function logoSrc(url?: string | null): string {
  if (!url) return SMALL_LOGO
  return BIG_LOGO.has(url) ? SMALL_LOGO : url
}
