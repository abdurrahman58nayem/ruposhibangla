#!/usr/bin/env node
/**
 * `data/generated/db.json.br` তৈরি করে — সিড থেকে সম্পূর্ণ ডাটাবেজের
 * ব্রটলি-সংকুচিত প্রি-বিল্ড আর্টিফ্যাক্ট।
 *
 * কেন: লাইভ সাইটে (Vercel, ডাটাবেজ-ছাড়া কনফিগ) প্রতিটি কোল্ড-স্টার্টে
 * `read()` পুরো ৬০ এমবি সিড বারেল ইম্পোর্ট করে ডাটাবেজ বানাত — ফলে GTmetrix-এ
 * TTFB ≈ ১৯ সেকেন্ড। এই ফাইলটি প্রি-বিল্ডে তৈরি হয়, তাই অনুরোধ-পাথে কেবল
 * ডিকম্প্রেস + JSON.parse (~১–২ সে.) লাগে — বারেল ইম্পোর্ট লাগে না।
 *
 * `prebuild` হুক এটি চালায় — সিডে যোগ/বদল হলেই নিজে থেকেই হালনাগাদ।
 * হাতে সম্পাদনা করবেন না।
 */
require('./register-typescript.cjs')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

async function main() {
  const { seedDb } = require('../lib/repo/json.ts')

  const t0 = Date.now()
  const db = await seedDb()
  const t1 = Date.now()

  const json = JSON.stringify(db)
  const t2 = Date.now()

  // কোয়ালিটি ৭: q১১-এর চেয়ে অনেক দ্রুত, আকার-পার্থক্য প্রায় শূন্য
  const br = zlib.brotliCompressSync(Buffer.from(json, 'utf8'), {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 7 },
  })
  const t3 = Date.now()

  const outDir = path.join(__dirname, '..', 'data', 'generated')
  fs.mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, 'db.json.br')
  fs.writeFileSync(outFile, br)

  // বান্ডেল-নির্ভর কপি: base64(brotli) একটি টাইপস্ক্রিপ্ট কনস্ট্যান্ট হিসেবে —
  // fs/NFT-ট্রেসিং না চললেও webpack এটিকে কোডের অংশ করে বান্ডেলে রাখে।
  const b64 = br.toString('base64')
  const CHUNK = 64 * 1024
  const parts = []
  for (let i = 0; i < b64.length; i += CHUNK) parts.push(JSON.stringify(b64.slice(i, i + CHUNK)))
  const tsFile = path.join(__dirname, '..', 'data', 'seed', 'db-embedded.gen.ts')
  fs.writeFileSync(
    tsFile,
    '/* eslint-disable */\n' +
      '// স্বয়ংক্রিয়ভাবে scripts/gen-db.cjs তৈরি করে — হাতে সম্পাদনা করবেন না।\n' +
      '// base64(brotli(db.json)) — কোল্ড-স্টার্টে fs-ট্রেস ছাড়াই বান্ডেল থেকে ডাটাবেজ লোড হয়।\n' +
      'export const DB_B64 = [\n' +
      parts.join(',\n') +
      "\n].join('')\n",
  )

  const mb = (n) => (n / 1e6).toFixed(1) + ' MB'
  console.log(
    `[gen-db] ${db.species.length} প্রজাতি · সিড ${t1 - t0}ms · stringify ${t2 - t1}ms · ` +
      `brotli(q7) ${t3 - t2}ms · ${mb(json.length)} → ${mb(br.length)} → ${outFile} + ${mb(tsFile.length) && ''}embedded ${mb(b64.length)}`,
  )
}

main().catch((e) => {
  console.error('[gen-db] ব্যর্থ:', e)
  process.exit(1)
})
