import fs from 'node:fs'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { getRepo, getInitStatus } from '@/lib/repo'
import { getDbSource } from '@/lib/repo/json'
import { getSql, hasDb } from '@/lib/db/client'
import { getBootSyncStatus } from '@/lib/repo/neon-repo'

export const dynamic = 'force-dynamic'

const BOOT_AT = Date.now()

/**
 * ডায়াগনস্টিক এন্ডপয়েন্ট — কোল্ড-স্টার্টে কোন পাথ চলছে, কোন ধাপ কত সময়
 * নিয়েছে (init, নিয়ন-পিং, বুট-সিঙ্ক) এবং আর্টিফ্যাক্ট পৌঁছেছে কিনা।
 * কোনো গোপন তথ্য নেই (শুধু সময় ও ফাইল-উপস্থিতি)।
 */
export async function GET() {
  const t0 = Date.now()
  try {
    // ১) নিয়ন রাউন্ড-ট্রিপ — কম্পিউট ঘুম থাকলে এখানেই ওয়েক-খরচ প্রকাশ পায়
    let pingMs: number | null = null
    if (hasDb()) {
      const p0 = Date.now()
      await getSql()`select 1`
      pingMs = Date.now() - p0
    }
    // ২) রিপো পাথ (settings কোয়েরি = প্রথম আসল ডাটা-প্রশ্ন)
    const repo = getRepo()
    const s0 = Date.now()
    await repo.getSettings()
    const settingsMs = Date.now() - s0
    const cwd = process.cwd()
    return NextResponse.json({
      ok: true,
      uptimeSec: Math.round(process.uptime()),
      bootAt: new Date(BOOT_AT).toISOString(),
      db: {
        repo: hasDb() ? 'neon' : 'json',
        source: getDbSource(),
        pingMs,
        settingsMs,
        loadMs: Date.now() - t0,
        generatedBr: fs.existsSync(path.join(cwd, 'data/generated/db.json.br')),
        dataFile: fs.existsSync(path.join(cwd, '.data/db.json')),
      },
      init: getInitStatus(),
      bootSync: hasDb() ? getBootSyncStatus() : null,
      node: process.version,
      ts: new Date().toISOString(),
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
