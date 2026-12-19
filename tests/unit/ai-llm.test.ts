import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSpeciesDocs, llmAnswer } from '@/lib/ai'
import { AI_SPECIES } from '../fixtures/ai'

const hits = buildSpeciesDocs(AI_SPECIES).slice(0, 2).map((doc) => ({ doc, score: 1 }))
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

function provider() {
  vi.stubEnv('AI_PROVIDER', 'openai')
  vi.stubEnv('AI_API_KEY', 'test-not-a-credential')
}

describe('optional rewrite, never required for local answers', () => {
  it('makes no network request by default or without grounded sources', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('AI_PROVIDER', 'local')
    expect(await llmAnswer('প্রশ্ন', hits, 'স্থানীয় উত্তর')).toEqual({ answer: 'স্থানীয় উত্তর', mode: 'local' })
    provider()
    expect((await llmAnswer('প্রশ্ন', [], 'জানি না')).mode).toBe('local')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['failure', 'http', 'empty'])('falls back safely on %s', async (kind) => {
    provider()
    const fetchMock = vi.fn()
    if (kind === 'failure') fetchMock.mockRejectedValue(new Error('offline'))
    else fetchMock.mockResolvedValue(new Response(JSON.stringify({ choices: [] }), { status: kind === 'http' ? 503 : 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await llmAnswer('প্রশ্ন', hits, 'স্থানীয় উত্তর')).toEqual({ answer: 'স্থানীয় উত্তর', mode: 'local' })
  })

  it('passes the authoritative local answer with bounded, untrusted context and a timeout', async () => {
    provider()
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'প্রাঞ্জল উত্তর' } }] })))
    vi.stubGlobal('fetch', fetchMock)
    const res = await llmAnswer('প্রশ্ন', hits, 'স্থানীয় উত্তর')
    expect(res.mode).toBe('llm')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    const body = JSON.parse(init.body as string)
    expect(body.messages[1].content).toContain('স্থানীয় উত্তর')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('does not include a protected location in documents used as LLM context', () => {
    expect(buildSpeciesDocs(AI_SPECIES).map((d) => d.text).join('\n')).not.toContain('PRIVATE-NEST-COORDINATES')
  })
})
