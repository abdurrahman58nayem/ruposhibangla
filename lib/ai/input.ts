import { z } from 'zod'
import { MAX_AI_HISTORY, MAX_AI_MESSAGE, MAX_AI_PALETTE, MAX_AI_TURN } from './limits'

/** Validate before loading the corpus. Unknown properties never reach the engine. */
export const chatInput = z.object({
  message: z.string().trim().max(MAX_AI_MESSAGE).default(''),
  palette: z.array(z.string().regex(/^#?[0-9a-f]{6}$/i)).max(MAX_AI_PALETTE).default([]),
  history: z.array(z.object({
    role: z.enum(['user', 'ai']),
    content: z.string().max(MAX_AI_TURN),
  })).max(MAX_AI_HISTORY).default([]),
}).refine((v) => !!v.message || v.palette.length > 0, { message: 'প্রশ্ন লিখুন বা ছবি দিন' })

/** Only persist public HTTP(S) images or same-site uploaded files, never blob/data URLs. */
const imageUrl = z.string().max(2048).refine((v) => {
  if (!v) return true
  if (v.startsWith('/') && !v.startsWith('//') && !/[\\\u0000-\u0020]/.test(v)) return true
  try {
    const u = new URL(v)
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password
  } catch {
    return false
  }
}, 'ছবির ঠিকানা সঠিক নয়')

export const questionInput = z.object({
  question: z.string().trim().min(1).max(1000),
  userName: z.string().trim().max(100).default(''),
  imageUrl: imageUrl.default(''),
  aiAnalysis: z.string().max(6000).default(''),
  missingInfo: z.string().max(1500).default(''),
  speciesSlug: z.string().max(200).default(''),
  searchResults: z.array(z.object({
    slug: z.string().max(200), nameBn: z.string().max(200), type: z.string().max(30),
  })).max(5).default([]),
})

export const questionPatch = z.object({
  status: z.enum(['new', 'ai_checking', 'admin_review', 'answer_ready', 'answered', 'need_info', 'resolved']).optional(),
  answer: z.string().trim().min(1).max(12000).optional(),
  suggestToKnowledgeBase: z.boolean().optional(),
  speciesSlug: z.string().max(200).optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'তথ্য নেই' })
