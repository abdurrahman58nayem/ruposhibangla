'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'
import { canOptimizeImage } from '@/lib/image-hosts.mjs'
import { useApp } from '@/components/Providers'
import { Leaf, PawPrint, Mountain, BookOpenText, Home } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = Omit<ImageProps, 'src' | 'alt'> & {
  src?: string
  alt: string
  fallbackLabel?: string
  fallbackKind?: 'prani' | 'udbhid' | 'gram' | 'sthan' | 'sahitto'
  className?: string
  imgClassName?: string
}

export default function SmartImage(props: Props) {
  // A new URL must get a fresh attempt, even after the previous one failed.
  return <ImageAttempt key={props.src || ''} {...props} />
}

function ImageAttempt({
  src,
  alt,
  fallbackLabel,
  fallbackKind = 'prani',
  className,
  imgClassName,
  unoptimized = false,
  onError,
  ...rest
}: Props) {
  const [failed, setFailed] = useState(!src)
  const [retryOriginal, setRetryOriginal] = useState(false)
  // ডেটা সাশ্রয়ী মোডে ছবির মান কম (সেটিংসে যেমন বলা আছে)
  const { dataSaver } = useApp()
  // অপ্টিমাইজারে পাঠানো যায় না এমন ছবি (অনুমোদিত তালিকার বাইরের হোস্ট, data:/blob:)
  // সরাসরি <img>-তে দেখানো হয় — next/image অনুমতিহীন হোস্টে রেন্ডার-এরর দিত।
  const plain = !!src && !canOptimizeImage(src)
  // বান্ডেল করা ছবিও (/seed/…) এখন অপ্টিমাইজারে যায়: পর্দার আকার অনুযায়ী ছোট WebP/AVIF
  // (মোবাইলে সাধারণত ৩–৫ গুণ কম ডেটা)। অপ্টিমাইজার ব্যর্থ হলে (কোটা বা ত্রুটি)
  // onError-এ মূল ছবিতে ফিরে যায়, তাই ছবি কখনো হারায় না।
  const direct = unoptimized || retryOriginal

  if (failed) {
    const Icon =
      fallbackKind === 'udbhid'
        ? Leaf
        : fallbackKind === 'sthan'
          ? Mountain
          : fallbackKind === 'sahitto'
            ? BookOpenText
            : fallbackKind === 'gram'
              ? Home
              : PawPrint
    const gradient =
      fallbackKind === 'udbhid'
        ? 'from-forest-500 via-forest-700 to-forest-950'
        : fallbackKind === 'gram'
          ? 'from-earth-400 via-forest-600 to-forest-900'
          : fallbackKind === 'sthan'
            ? 'from-sky-500 via-forest-700 to-forest-950'
            : fallbackKind === 'sahitto'
              ? 'from-earth-500 via-forest-700 to-forest-950'
              : 'from-forest-400 via-forest-700 to-forest-950'
    return (
      <div className={cn('relative grid place-items-center overflow-hidden bg-gradient-to-br', gradient, className)}>
        <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_20%_20%,rgba(255,255,255,.5),transparent_45%)]" />
        <div className="relative flex flex-col items-center gap-2 px-3 text-center text-white">
          <Icon size={30} />
          <span className="text-xs font-semibold leading-tight opacity-95">{fallbackLabel || alt}</span>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('relative overflow-hidden bg-forest-50', className)}>
      {plain ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={rest.priority ? 'eager' : 'lazy'}
          fetchPriority={rest.priority ? 'high' : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      ) : (
        <Image
          src={src as string}
          alt={alt}
          {...rest}
          // Next 15-এ `priority` শুধু লেজি-লোডিং বন্ধ করে; হাই প্রায়োরিটি পেতে
          // `fetchPriority` আলাদাভাবে দিতে হয় (React 19 সরাসরি সমর্থন করে)।
          fetchPriority={rest.priority ? 'high' : rest.fetchPriority}
          quality={rest.quality ?? (dataSaver ? 50 : 75)}
          key={direct ? 'original' : 'optimized'}
          unoptimized={direct}
          onError={(event) => {
            if (!direct) {
              setRetryOriginal(true)
            } else {
              setFailed(true)
              onError?.(event)
            }
          }}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      )}
    </div>
  )
}
