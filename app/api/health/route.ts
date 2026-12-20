import fs from 'node:fs'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getDbSource } from '@/lib/repo/json'
import { hasDb } from '@/lib/db/client'

export const dynamic = 'force-dynamic'

/**
 * ডায়াগনস্টিক এন্ডপয়েন্ট — কোল্ড-স্টার্টে ডাটাবেজ কোন পাথ থেকে লোড হয়েছে
 * এবং প্রি-বিল্ড আর্টিফ্যাক্টগুলো ফাংশনে পৌঁছেছে কিনা তা যাচাই করতে।
 * কোনো গোপন তথ্য নেই (শুধু ফাইল-উপস্থিতি, সোর্স ও সময়)।
 */
export async function GET() {
  const t0 = Date.now()
  try {
    const repo = getRepo()
    // read() বাধ্য করে (প্রথম কলেই কোল্ড-লোড হয়)
    await repo.getSettings()
    const cwd = process.cwd()
    return NextResponse.json({
      ok: true,
      db: {
        repo: hasDb() ? 'neon' : 'json',
        source: getDbSource(),
        loadMs: Date.now() - t0,
        generatedBr: fs.existsSync(path.join(cwd, 'data/generated/db.json.br')),
        dataFile: fs.existsSync(path.join(cwd, '.data/db.json')),
      },
      node: process.version,
      ts: new Date().toISOString(),
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
