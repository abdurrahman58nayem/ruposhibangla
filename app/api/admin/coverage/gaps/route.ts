import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import { isAdminRole } from '@/lib/roles'
import { COVERAGE_FIELDS, fieldApplies } from '@/lib/coverage'
import type { CoverageFieldKey } from '@/lib/types'
import { blockerReasons } from '@/lib/reel-sources'

export const dynamic = 'force-dynamic'

/**
 * কভারেজের ফাঁকা ঘরগুলো CSV আকারে — যাতে অ্যাডমিন/গবেষক যাচাইযোগ্য উৎস
 * দেখে পূরণ করতে পারেন।
 *
 * কেন দরকার: ড্যাশবোর্ডে “অন্য নাম নেই: ২০৪” লেখা থাকলেও কোন ২০৪টি তা
 * দেখার উপায় ছিল না। এখানে প্রতিটি সারিতে slug, নাম, বৈজ্ঞানিক নাম ও
 * প্রযোজ্যতা থাকে — তবেই বাইরের উৎস মিলিয়ে লেখা সম্ভব।
 *
 * ⚠️ এটি কেবল **তালিকা** দেয়, কোনো ঘর নিজে থেকে পূরণ করে না (§ তথ্য-সততা)।
 */

const BLOCK_LABEL: Record<string, string> = {
  'not-direct': 'সরাসরি ফাইল নয় (এম্বেড)',
  'no-credit': 'ক্রেডিট নেই',
  'no-license': 'লাইসেন্স নেই',
  'uncertain-license': 'লাইসেন্স যাচাই বাকি',
  'no-license-url': 'লাইসেন্স-লিংক নেই',
  'no-source': 'উৎস-লিংক নেই',
}

function csvCell(value: unknown): string {
  const text = String(value ?? '')
  // সূত্র-ইনজেকশন ঠেকানো: =, +, -, @ দিয়ে শুরু হলে হেডারে ' যোগ হয়
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET(req: Request) {
  const session = await getSession()
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const field = (url.searchParams.get('field') || '') as CoverageFieldKey | 'media'
  const allowed = [...COVERAGE_FIELDS, 'media']
  if (!allowed.includes(field)) {
    return NextResponse.json({ error: `অবৈধ ক্ষেত্র — শুধু: ${allowed.join(', ')}` }, { status: 400 })
  }

  // media — রিলে না-আসা ভিডিওর তালিকা (কোন ভিডিও-তে কী নেই, কলামে লেখা থাকে)
  if (field === 'media') {
    const repoMedia = getRepo()
    const all = await repoMedia.listSpecies({ limit: 5000 })
    const header = [
      'slug', 'nameBn', 'nameEn', 'scientificName', 'type', 'group',
      'mediaUrl', 'credit', 'license', 'licenseUrl', 'sourceUrl',
      'blockingReason', 'fixedLicenseUrl', 'fixedSourceUrl', 'note',
    ]
    const lines = [header.map(csvCell).join(',')]
    for (const s of all) {
      for (const m of s.media || []) {
        if (m.kind !== 'video') continue
        const reasons = blockerReasons(m).map((r) => BLOCK_LABEL[r])
        if (!reasons.length) continue
        lines.push(
          [s.slug, s.nameBn, s.nameEn || '', s.scientificName || '', s.type, s.group || '',
            m.url, m.credit || '', m.license || '', m.licenseUrl || '', m.sourceUrl || '',
            reasons.join(' + '), '', '', ''].map(csvCell).join(','),
        )
      }
    }
    return new NextResponse('\uFEFF' + lines.join('\r\n'), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="ruposhi-reels-blocked.csv"',
        'cache-control': 'no-store',
      },
    })
  }

  const repo = getRepo()
  const species = await repo.listSpecies({ limit: 5000 })

  const rows = species
    .filter((s) => fieldApplies(s.type, field))
    .filter((s) => {
      const value = (s as unknown as Record<string, unknown>)[field]
      if (value === null || value === undefined) return true
      if (Array.isArray(value)) return value.length === 0
      if (typeof value === 'object') return Object.keys(value as object).length === 0
      const text = String(value).trim()
      return text === '' || text === '—' || text === 'absent'
    })

  const header = ['slug', 'nameBn', 'nameEn', 'scientificName', 'type', 'group', 'category', field, 'sourceUrl', 'note']
  const lines = [header.map(csvCell).join(',')]
  for (const s of rows) {
    lines.push(
      [
        s.slug,
        s.nameBn,
        s.nameEn || '',
        s.scientificName || '',
        s.type,
        s.group || '',
        s.category || '',
        '', // পূরণের ঘর — খালি
        '', // উৎস-লিংক — বাধ্যতামূলক
        '', // মন্তব্য
      ]
        .map(csvCell)
        .join(','),
    )
  }

  const body = '\uFEFF' + lines.join('\r\n') // BOM — Excel-এ বাংলা ঠিক দেখাবে
  const label = field === 'otherNames' ? 'other-names' : field === 'sizeOrHeight' ? 'size-height' : field
  return new NextResponse(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="ruposhi-gaps-${label}.csv"`,
      'cache-control': 'no-store',
    },
  })
}
