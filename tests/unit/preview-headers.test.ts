import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NextConfig } from 'next'

// The config is JavaScript, shared by Next's build and runtime. Read the real headers, not a copy.
const configPath = '../../next.config.mjs'
async function frameHeader() {
  const { default: config } = await import(configPath) as { default: NextConfig }
  const rules = await config.headers!()
  return rules.find((r) => r.source === '/:path*')?.headers.find((h) => h.key === 'X-Frame-Options')?.value
}
afterEach(() => vi.unstubAllEnvs())

describe('preview embedding keeps default clickjacking protection', () => {
  it('retains SAMEORIGIN without an explicit valid allowlist', async () => {
    vi.stubEnv('CSP_MODE', 'enforce')
    vi.stubEnv('CSP_FRAME_ANCESTORS', '')
    expect(await frameHeader()).toBe('SAMEORIGIN')
    vi.stubEnv('CSP_FRAME_ANCESTORS', '* javascript:alert(1) https://example.com;')
    expect(await frameHeader()).toBe('SAMEORIGIN')
  })

  it('does not contradict explicitly enforced frame-ancestors for previews', async () => {
    vi.stubEnv('CSP_MODE', 'enforce')
    vi.stubEnv('CSP_FRAME_ANCESTORS', 'https://arena.ai https://*.arena.ai')
    expect(await frameHeader()).toBeUndefined()
  })

  it.each(['off', 'false', '0', 'report-only', ' REPORTONLY '])('keeps a fallback when CSP mode is %s', async (mode) => {
    vi.stubEnv('CSP_MODE', mode)
    vi.stubEnv('CSP_FRAME_ANCESTORS', 'https://arena.ai')
    expect(await frameHeader()).toBe('SAMEORIGIN')
  })
})
