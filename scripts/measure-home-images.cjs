#!/usr/bin/env node
/**
 * হোম পেজের ছবির ডেটা-খরচ মাপে — একটি চালু সার্ভারের বিরুদ্ধে (ডিফল্ট http://127.0.0.1:3000)।
 *
 *   npm start &            # অথবা npm run dev
 *   node scripts/measure-home-images.cjs            # ৩৯০px @2x (মোবাইল)
 *   VIEW=1280 DPR=1 node scripts/measure-home-images.cjs
 *   BASE_URL=https://ruposhibangla.org node scripts/measure-home-images.cjs
 *
 * যা করে: `/`-এর HTML থেকে প্রতিটি `<img>`-এর `sizes` ও `srcSet` পড়ে, প্রদত্ত ভিউপোর্ট ও
 * ডিভাইস-পিক্সেল-রেশিওতে ব্রাউজার যে প্রার্থীটি বেছে নিত (সবচেয়ে ছোট প্রস্থ ≥ প্রয়োজন),
 * সেটি `/_next/image` থেকে নামিয়ে মোট বাইট গোনে; লোকাল ছবির মূল ফাইলের আকারের সাথে তুলনা করে।
 * দূরের ছবি (Wikimedia ইত্যাদি) এই স্ক্রিপ্ট চালানোর মেশিন থেকে নাগালের বাইরে থাকতে পারে —
 * সেগুলোর সংখ্যা আলাদা করে দেখানো হয়, বাইট নয়।
 *
 * এটি কোনো পরীক্ষা নয় (`npm test`-এ যুক্ত নয়): এর জন্য একটি চালু সার্ভার লাগে।
 */
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const base = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')
const VIEW = Number(process.env.VIEW || 390)
const DPR = Number(process.env.DPR || 2)

/** `sizes` অ্যাট্রিবিউট থেকে প্রদত্ত ভিউপোর্টে কার্যকর CSS প্রস্থ */
function effectiveWidth(sizes) {
  for (const clause of (sizes || '100vw').split(',').map((s) => s.trim())) {
    const m = /^(?:\(([^)]*)\)\s*)?(.+)$/.exec(clause)
    if (!m) continue
    let matches = true
    for (const part of (m[1] || '').split(' and ').map((s) => s.trim()).filter(Boolean)) {
      const q = /^(max-width|min-width):\s*(\d+)px$/.exec(part)
      if (!q) { matches = false; break }
      if (q[1] === 'max-width' && !(VIEW <= Number(q[2]))) matches = false
      if (q[1] === 'min-width' && !(VIEW >= Number(q[2]))) matches = false
    }
    if (!matches) continue
    const value = m[2].trim()
    if (value.endsWith('vw')) return (Number(value.slice(0, -2)) / 100) * VIEW
    if (value.endsWith('px')) return Number(value.slice(0, -2))
    return VIEW
  }
  return VIEW
}

const attr = (tag, name) => (new RegExp(`${name}="([^"]*)"`, 'i').exec(tag) || [])[1] || ''
const mb = (n) => (n / 1048576).toFixed(2) + ' MB'

async function main() {
  const res = await fetch(base + '/')
  if (!res.ok) throw new Error(`${base}/ → HTTP ${res.status}`)
  const html = await res.text()
  const tags = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0])

  let local = 0, remote = 0, plain = 0, failed = 0, origBytes = 0, optBytes = 0
  const priority = []
  for (const tag of tags) {
    const srcset = attr(tag, 'srcSet')
    const candidates = srcset
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        const [u, w] = s.split(/\s+/)
        return { url: u.replace(/&amp;/g, '&'), w: Number((w || '').replace(/[wx]$/, '')) || 0 }
      })
      .filter((c) => c.url.includes('/_next/image'))
    if (!candidates.length) { plain++; continue }

    const need = effectiveWidth(attr(tag, 'sizes')) * DPR
    candidates.sort((a, b) => a.w - b.w)
    const pick = candidates.find((c) => c.w >= need) || candidates[candidates.length - 1]
    const target = new URL(pick.url, base).searchParams.get('url') || ''
    const isPriority = /fetchpriority="high"/i.test(tag)
    const row = { w: pick.w, target, bytes: null }

    if (target.startsWith('/') && !target.startsWith('//')) {
      local++
      try {
        origBytes += fs.statSync(path.join(root, 'public', decodeURIComponent(target.split('?')[0]))).size
      } catch { /* ফাইলটি লোকালে নেই (যেমন /uploads) */ }
      const img = await fetch(base + pick.url, { headers: { Accept: 'image/avif,image/webp,image/apng,*/*' } })
      if (img.ok) {
        row.bytes = Number(img.headers.get('content-length')) || (await img.arrayBuffer()).byteLength
        optBytes += row.bytes
      } else {
        failed++
        row.bytes = `HTTP ${img.status}`
      }
    } else {
      remote++
    }
    if (isPriority) priority.push(row)
  }

  console.log(`ভিউপোর্ট ${VIEW}px @${DPR}x · ${tags.length}টি <img> (অপ্টিমাইজার: লোকাল ${local}, দূরের ${remote}; সরাসরি/অ্যাভাটার ${plain}; ব্যর্থ ${failed})`)
  if (local) {
    const saved = origBytes ? Math.round((1 - optBytes / origBytes) * 100) : 0
    console.log(`লোকাল ছবি: মূল ${mb(origBytes)} → অপ্টিমাইজড ${mb(optBytes)} (${saved}% ছোট)`)
  }
  console.log(`উপরের অংশের priority ছবি: ${priority.length}টি`)
  for (const p of priority) {
    const size = typeof p.bytes === 'number' ? `${Math.round(p.bytes / 1024)} KB` : p.bytes || 'দূরের'
    console.log(`  ${String(p.w).padStart(4)}w  ${size.padStart(8)}  ${p.target.slice(0, 70)}`)
  }
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
