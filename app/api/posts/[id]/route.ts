import { NextResponse } from 'next/server'
import { getRepo } from '@/lib/repo'
import { getSession } from '@/lib/auth'
import { guard as rateGuard, tooManyRequests, RULES } from '@/lib/rate-limit'
import { isSafeMediaUrl, isVideoSubmission, VIDEO_UPLOADS_ENABLED, VIDEO_UPLOAD_NOTICE } from '@/lib/publishing'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

/** PATCH-এর সাদা-তালিকা — শুধু সম্পাদনাযোগ্য ফিল্ড। */
const PatchSchema = z.object({
  kind: z.enum(['photo', 'video', 'note', 'reel']).optional(),
  category: z.string().max(40).optional(),
  title: z.string().max(140).optional(),
  body: z.string().max(4000).optional(),
  mediaUrl: z.string().max(600).optional(),
  mediaType: z.enum(['image', 'video']).optional(),
  thumbUrl: z.string().max(600).optional(),
  location: z.string().max(120).optional(),
  speciesSlug: z.string().max(120).optional(),
  tags: z.array(z.string().max(40)).max(12).optional(),
  status: z.enum(['approved', 'pending', 'rejected', 'archived']).optional(),
  featured: z.boolean().optional(),
  pinned: z.boolean().optional(),
  needsIdentification: z.boolean().optional(),
  identifiedSpecies: z.string().max(120).optional(),
})

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(_req, RULES.read, 'posts')
  if (!_rl.ok) return tooManyRequests(_rl)
  const { id } = await params
  const post = await getRepo().getPost(id)
  if (!post) return NextResponse.json({ error: 'not found' }, { status: 404 })
  // অপ্রকাশিত পোস্ট শুধু স্টাফ — সাধারণ পাঠকের জন্য 404।
  if (post.status !== 'approved') {
    const session = await getSession()
    const isStaff = !!session && ['admin', 'super_admin', 'editor'].includes(session.role)
    if (!isStaff) return NextResponse.json({ error: 'not found' }, { status: 404 })
  }
  return NextResponse.json(post)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(req, RULES.write, 'posts')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await req.json().catch(() => null)
  // সাদা-তালিকা — শুধু সম্পাদনাযোগ্য ফিল্ড; author/status-জাতীয় কিছু কাঁচা JSON থেকে যায় না।
  const parsed = PatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'তথ্য সঠিকভাবে পূরণ হয়নি', details: parsed.error.flatten() }, { status: 400 })
  }
  const patch: Record<string, unknown> = { ...parsed.data }
  if (typeof patch.mediaUrl === 'string' && patch.mediaUrl && !isSafeMediaUrl(patch.mediaUrl)) {
    return NextResponse.json({ error: 'মিডিয়া ঠিকানা অবৈধ' }, { status: 400 })
  }
  if (typeof patch.thumbUrl === 'string' && patch.thumbUrl && !isSafeMediaUrl(patch.thumbUrl)) {
    return NextResponse.json({ error: 'মিডিয়া ঠিকানা অবৈধ' }, { status: 400 })
  }
  // নতুন ভিডিও/রিলস আপলোড আপাতত বন্ধ — পুরনো ভিডিও-পোস্টের অন্য ফিল্ড সম্পাদনা চলবে।
  if (!VIDEO_UPLOADS_ENABLED && isVideoSubmission(patch)) {
    return NextResponse.json({ error: VIDEO_UPLOAD_NOTICE }, { status: 403 })
  }
  const updated = await getRepo().updatePost(id, patch)
  return NextResponse.json({ ok: true, post: updated })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const _rl = await rateGuard(_req, RULES.write, 'posts')
  if (!_rl.ok) return tooManyRequests(_rl)
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const repo = getRepo()
  const post = await repo.getPost(id)
  if (!post) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (session.role !== 'admin' && post.authorId !== session.id) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  await repo.deletePost(id)
  return NextResponse.json({ ok: true })
}
