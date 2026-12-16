import { illustrationKind, ILLUSTRATION_BADGE } from '@/lib/illustration'

/**
 * §12 — প্রকল্পের নিজস্ব চিত্রণের ব্যাজ (ছবির উপরে বসে)।
 * ছবিটি চিত্রণ না হলে কিছুই দেখায় না। ব্যবহারের সময় ছবির মোড়কটি `relative` হতে হবে।
 */
export default function IllustrationBadge({
  image,
  className = 'bottom-2 left-2 text-[9px]',
}: {
  image?: string | null
  className?: string
}) {
  const kind = illustrationKind(image)
  if (!kind) return null
  return (
    <span
      className={`absolute rounded-full bg-black/60 px-2 py-0.5 font-medium text-white backdrop-blur ${className}`}
    >
      {ILLUSTRATION_BADGE[kind]}
    </span>
  )
}
