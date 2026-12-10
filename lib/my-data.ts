/**
 * “আমার তথ্য” প্যাকেজ — এক জায়গায়, যাতে টেস্টে যাচাই করা যায়।
 *
 * নীতি (গুরুত্বপূর্ণ):
 *  - **পাসওয়ার্ড-হ্যাশ, সেশন-টোকেন, সিক্রেট কখনো এই প্যাকেজে ঢুকবে না।**
 *  - কেবল নিজের তথ্য; অন্য ব্যবহারকারীর কিছু নয়।
 *  - অবস্থান (location) কেবল ব্যবহারকারী নিজে শেয়ার করতে সম্মতি দিলে
 *    (`locationShared === true`) — নইলে খালি/মোটা অবস্থান।
 */
import type { AiQuestion, Comment, Observation, Post, UserRecord } from './types'

export type MyDataPackage = {
  _meta: {
    generatedAt: string
    site: string
    note: string
    format: number
  }
  account: {
    id: string
    username: string
    name: string
    email: string | null
    bio: string | null
    avatar: string | null
    role: string
    verified: boolean
    createdAt: string
    followers: number
    following: number
    deletionRequested: boolean
  }
  verificationRequest: UserRecord['verificationRequest'] | null
  counts: { posts: number; comments: number; observations: number; aiQuestions: number }
  posts: unknown[]
  comments: unknown[]
  observations: unknown[]
  aiQuestions: unknown[]
}

export function buildMyData(input: {
  user: UserRecord
  posts: Post[]
  comments: Comment[]
  observations: Observation[]
  aiQuestions: AiQuestion[]
  now?: Date
}): MyDataPackage {
  const { user, posts, comments, observations, aiQuestions } = input
  const now = input.now || new Date()

  return {
    _meta: {
      generatedAt: now.toISOString(),
      site: 'রূপসী বাংলা',
      note: 'এটি আপনার নিজের তথ্যের কপি। পাসওয়ার্ড-হ্যাশ, সেশন-টোকেন বা অন্য কারও তথ্য এখানে নেই।',
      format: 1,
    },
    account: {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email || null,
      bio: user.bio || null,
      avatar: user.avatar || null,
      role: user.role,
      verified: !!user.verified,
      createdAt: user.createdAt,
      followers: user.followers || 0,
      following: user.following || 0,
      deletionRequested: !!user.deletionRequested,
    },
    verificationRequest: user.verificationRequest || null,
    counts: {
      posts: posts.length,
      comments: comments.length,
      observations: observations.length,
      aiQuestions: aiQuestions.length,
    },
    posts: posts.map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title || null,
      body: p.body || null,
      mediaUrl: p.mediaUrl || null,
      location: p.location || null,
      speciesSlug: p.speciesSlug || null,
      status: p.status,
      likes: p.likes || 0,
      createdAt: p.createdAt,
    })),
    comments: comments.map((c) => ({
      id: c.id,
      postId: c.postId,
      body: c.body,
      createdAt: c.createdAt,
    })),
    observations: observations.map((o) => ({
      id: o.id,
      name: o.name,
      speciesSlug: o.speciesSlug || null,
      notes: o.notes || null,
      // সম্মতি না দিলে পূর্ণ অবস্থান কখনো নয়
      location: o.locationShared ? o.location || null : null,
      coarseLocation: o.coarseLocation || null,
      observedAt: o.observedAt,
    })),
    aiQuestions: aiQuestions.map((q) => ({
      id: q.id,
      question: q.question,
      status: q.status,
      createdAt: q.createdAt,
    })),
  }
}
