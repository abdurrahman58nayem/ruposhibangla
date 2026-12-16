'use client'

import { useState } from 'react'
import { canOptimizeImage } from '@/lib/image-hosts.mjs'

/** `/_next/image`-এর অনুমোদিত প্রস্থ — next.config-এর ডিফল্ট deviceSizes-এর সাথে মেলে */
const WIDTHS = [640, 828, 1080]

function optimized(src: string, w: number) {
  return `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`
}

type Props = {
  src: string
  alt: string
  className?: string
  /** ব্রাউজারকে জানায় ছবিটি পর্দায় কতটুকু চওড়া হবে — সঠিক আকার বেছে নিতে */
  sizes?: string
  /** পর্দার উপরের অংশের প্রথম ছবি — আগে লোড হবে */
  priority?: boolean
}

/**
 * ফিড/পোস্টের ছবি। এখানে ছবির মূল মাপ আগে থেকে জানা থাকে না, আর next/image-এ
 * width/height বাধ্যতামূলক — তাই অপ্টিমাইজারের URL সরাসরি `srcSet`-এ দেওয়া হয়।
 * ফলে ফোনে তোলা ২–৫ মেগাবাইটের ছবিও প্রায় ৬০–১৫০ কিলোবাইটে নামে।
 * অপ্টিমাইজার ব্যর্থ হলে (কোটা/ত্রুটি) বা অনুমোদিত তালিকার বাইরের হোস্ট হলে মূল ছবি দেখায়।
 */
export default function FeedImage({ src, alt, className, sizes = '(max-width: 640px) 100vw, 640px', priority = false }: Props) {
  const [direct, setDirect] = useState(false)
  // অ্যানিমেটেড GIF অপ্টিমাইজ করলে প্রথম ফ্রেমটি স্থির হয়ে যায় — তাই বাদ
  const optimizable = canOptimizeImage(src) && !/\.gif(\?|$)/i.test(src)

  if (!optimizable || direct) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
        onError={() => setDirect(true)}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={optimized(src, WIDTHS[WIDTHS.length - 1])}
      srcSet={WIDTHS.map((w) => `${optimized(src, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={className}
      onError={() => setDirect(true)}
    />
  )
}
