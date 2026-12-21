import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-url'

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl()
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/login', '/register', '/forgot-password', '/reset-password', '/setup', '/settings', '/saved', '/notifications', '/profile'] },
    ],
    // sitemap index — ভেতরে /sitemap/0.xml, /sitemap/1.xml … (প্রতি অংশে ৫০০ রেকর্ড)
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
