/** Local-only benchmark. No database writes, network calls or model downloads. */
require('./register-typescript.cjs')
const { performance } = require('node:perf_hooks')
const { SPECIES, DEFAULT_SETTINGS } = require('../data/seed/index.ts')
const { Engine, buildSpeciesDocs, buildDocs, ask } = require('../lib/ai/index.ts')

const t0 = performance.now()
const docs = buildSpeciesDocs(SPECIES)
const t1 = performance.now()
const engine = new Engine(docs)
const t2 = performance.now()
const extra = new Engine(buildDocs([], [], [], DEFAULT_SETTINGS))
const questions = [
  'বাঘ', 'দোয়েলের খাদ্য কী?', 'পাখির সংখ্যা কত?', 'সুন্দরবনে পাখি',
  'পদ্মা ও মেঘনার মাছ', 'বিপন্ন প্রাণী', 'জাতীয় ফল কী?', 'ছবি শেয়ার করব কীভাবে?',
  'সবচেয়ে বড় প্রাণী', 'সবচেয়ে বড় প্রজাপতি', 'সবচেয়ে লম্বা লতা', 'সাপ ও কুমিরের তালিকা',
  'মৌমাছি', 'টাঙ্গুয়ার হাওরে পাখি', 'কোয়ান্টাম টেলিপোর্টেশন',
]
const samples = []
for (let round = 0; round < 3; round++) {
  for (const question of questions) {
    const start = performance.now()
    ask(engine, question, { extra })
    samples.push(performance.now() - start)
  }
}
samples.sort((a, b) => a - b)
const mb = (bytes) => Math.round(bytes / 1024 / 1024)
console.log(JSON.stringify({
  species: SPECIES.length,
  docs: docs.length,
  docsMs: Math.round(t1 - t0),
  engineMs: Math.round(t2 - t1),
  queries: samples.length,
  queryMedianMs: Math.round(samples[Math.floor(samples.length / 2)] * 10) / 10,
  queryP95Ms: Math.round(samples[Math.floor(samples.length * 0.95)] * 10) / 10,
  rssMB: mb(process.memoryUsage().rss),
  heapUsedMB: mb(process.memoryUsage().heapUsed),
  maxRssMB: Math.round(process.resourceUsage().maxRSS / 1024),
}, null, 2))
