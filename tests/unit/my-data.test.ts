import { describe, it, expect } from 'vitest'
import { buildMyData } from '@/lib/my-data'
import type { AiQuestion, Comment, Observation, Post, UserRecord } from '@/lib/types'

const user: UserRecord = {
  id: 'user-1',
  username: 'nayem',
  name: 'আবদুর রহমান',
  email: 'nayem@example.com',
  passwordHash: 'scrypt$deadbeef$secret-hash',
  role: 'user',
  verified: false,
  bio: 'প্রকৃতি-অনুরাগী',
  createdAt: '2026-01-01T00:00:00.000Z',
  followers: 12,
  following: 7,
  deletionRequested: false,
}

const post = {
  id: 'post-1',
  kind: 'photo',
  group: 'pakhi',
  category: 'prani',
  title: 'দোয়েল',
  body: 'সকালে ছাদে',
  authorName: 'আবদুর রহমান',
  authorId: 'user-1',
  authorKey: 'user-1',
  status: 'approved',
  likes: 3,
  comments: 1,
  createdAt: '2026-02-01T00:00:00.000Z',
} as unknown as Post

const comment = {
  id: 'c-1',
  postId: 'post-1',
  name: 'আবদুর',
  userId: 'user-1',
  body: 'সুন্দর ছবি',
  createdAt: '2026-02-02T00:00:00.000Z',
} as Comment

const observationShared = {
  id: 'o-1',
  name: 'দোয়েল',
  authorKey: 'u:user-1',
  locationShared: true,
  location: 'ঢাকা, মিরপুর',
  coarseLocation: 'ঢাকা',
  notes: 'গাছের ডালে',
  observedAt: '2026-03-01T00:00:00.000Z',
} as unknown as Observation

const observationPrivate = {
  id: 'o-2',
  name: 'টিয়া',
  authorKey: 'u:user-1',
  locationShared: false,
  location: 'বাসার ঠিকানা ১২/৩',
  coarseLocation: 'ঢাকা',
  observedAt: '2026-03-02T00:00:00.000Z',
} as unknown as Observation

const question = {
  id: 'q-1',
  question: 'দোয়েল কোন ঋতুতে ডাকে?',
  userKey: 'u:user-1',
  status: 'answered',
  createdAt: '2026-03-03T00:00:00.000Z',
} as unknown as AiQuestion

const pkg = buildMyData({
  user,
  posts: [post],
  comments: [comment],
  observations: [observationShared, observationPrivate],
  aiQuestions: [question],
  now: new Date('2026-05-01T00:00:00.000Z'),
})

describe('আমার তথ্য — প্যাকেজের নিয়ম', () => {
  it('পাসওয়ার্ড-হ্যাশ বা সিক্রেট কখনো থাকে না', () => {
    const text = JSON.stringify(pkg)
    expect(text).not.toContain('passwordHash')
    expect(text).not.toContain('scrypt$deadbeef$secret-hash')
    expect(text).not.toContain('secret-hash')
    // JSON-এ null-ও থাকা যাবে না, কী-ই থাকবে না
    expect(Object.keys(pkg.account)).not.toContain('passwordHash')
  })

  it('নিজের প্রোফাইল ও গণনা ঠিক থাকে', () => {
    expect(pkg.account.username).toBe('nayem')
    expect(pkg.account.email).toBe('nayem@example.com')
    expect(pkg.account.followers).toBe(12)
    expect(pkg.counts).toEqual({ posts: 1, comments: 1, observations: 2, aiQuestions: 1 })
    expect(pkg._meta.format).toBe(1)
    expect(pkg._meta.generatedAt).toBe('2026-05-01T00:00:00.000Z')
  })

  it('অবস্থান কেবল সম্মতি দিলে দেয় — না দিলে কখনো নয়', () => {
    const shared = pkg.observations.find((o) => (o as { id: string }).id === 'o-1') as {
      location?: string | null
    }
    const kept = pkg.observations.find((o) => (o as { id: string }).id === 'o-2') as {
      location?: string | null
      coarseLocation?: string | null
    }
    expect(shared.location).toBe('ঢাকা, মিরপুর')
    // সম্মতি নেই: পূর্ণ ঠিকানা যাবে না, কেবল মোটা অবস্থান
    expect(kept.location).toBeNull()
    expect(kept.coarseLocation).toBe('ঢাকা')
    expect(JSON.stringify(pkg)).not.toContain('বাসার ঠিকানা')
  })

  it('পোস্ট, মন্তব্য ও এআই প্রশ্নের সারমর্ম থাকে', () => {
    expect(pkg.posts[0]).toMatchObject({ id: 'post-1', title: 'দোয়েল', status: 'approved', likes: 3 })
    expect(pkg.comments[0]).toMatchObject({ id: 'c-1', postId: 'post-1', body: 'সুন্দর ছবি' })
    expect(pkg.aiQuestions[0]).toMatchObject({ id: 'q-1', status: 'answered' })
  })

  it('তাৎক্ষণিক (provenance) তথ্য থাকে, যাতে ফাইলটি যাচাইযোগ্য হয়', () => {
    expect(pkg._meta.site).toBe('রূপসী বাংলা')
    expect(pkg._meta.note).toContain('পাসওয়ার্ড')
  })
})
