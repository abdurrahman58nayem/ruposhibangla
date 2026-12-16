import { describe, expect, it } from 'vitest'
import { buildCsp, cspMode, parseFrameAncestors } from '@/lib/csp'

describe('cspMode', () => {
  it('defaults to enforce', () => {
    expect(cspMode(undefined)).toBe('enforce')
    expect(cspMode('')).toBe('enforce')
    expect(cspMode('  ')).toBe('enforce')
    expect(cspMode('nonsense')).toBe('enforce')
  })

  it('recognises report-only and off, case-insensitively', () => {
    expect(cspMode('report-only')).toBe('report-only')
    expect(cspMode(' REPORT-ONLY ')).toBe('report-only')
    expect(cspMode('reportonly')).toBe('report-only')
    expect(cspMode('off')).toBe('off')
    expect(cspMode('OFF')).toBe('off')
    expect(cspMode('0')).toBe('off')
    expect(cspMode('false')).toBe('off')
  })
})

describe('parseFrameAncestors', () => {
  it('splits on spaces and commas and keeps only http(s) origins', () => {
    expect(parseFrameAncestors('https://a.example.com, https://b.example.com')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ])
    expect(parseFrameAncestors('http://a.example.com')).toEqual(['http://a.example.com'])
  })

  it('drops anything that is not an http(s) origin', () => {
    expect(parseFrameAncestors(undefined)).toEqual([])
    expect(parseFrameAncestors('')).toEqual([])
    expect(parseFrameAncestors("'self'")).toEqual([])
    expect(parseFrameAncestors('javascript:alert(1)')).toEqual([])
    expect(parseFrameAncestors('data:text/html,x')).toEqual([])
    expect(parseFrameAncestors('https://ok.example.com, bad')).toEqual(['https://ok.example.com'])
    // a trailing `;` makes the whole token invalid — it is dropped, not trimmed
    expect(parseFrameAncestors('https://ok.example.com; bad')).toEqual([])
  })
})

describe('buildCsp', () => {
  const base = { nonce: 'TESTNONCE', dev: false, https: false, vercel: false }

  it('locks scripts to self + the per-request nonce', () => {
    const csp = buildCsp(base)
    expect(csp).toContain("script-src 'self' 'nonce-TESTNONCE'")
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src')) || ''
    expect(scriptSrc).not.toContain('unsafe-inline')
    expect(scriptSrc).not.toContain('unsafe-eval')
  })

  it('keeps the dangerous directives closed', () => {
    const csp = buildCsp(base)
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toContain("form-action 'self'")
    expect(csp).toContain("frame-ancestors 'self'")
    expect(csp).toContain("default-src 'self'")
  })

  it('adds upgrade-insecure-requests only on HTTPS', () => {
    expect(buildCsp(base)).not.toContain('upgrade-insecure-requests')
    expect(buildCsp({ ...base, https: true })).toContain('upgrade-insecure-requests')
  })

  it('allows eval and websockets only in dev', () => {
    const prod = buildCsp(base)
    expect(prod).not.toContain("'unsafe-eval'")
    expect(prod).not.toContain('ws:')
    const dev = buildCsp({ ...base, dev: true })
    expect(dev).toContain("'unsafe-eval'")
    expect(dev).toContain('ws:')
  })

  it('adds the Vercel preview toolbar origins only on Vercel', () => {
    expect(buildCsp(base)).not.toContain('va.vercel-scripts.com')
    expect(buildCsp({ ...base, vercel: true })).toContain('https://va.vercel-scripts.com')
  })

  it('appends extra frame ancestors after self', () => {
    const csp = buildCsp({ ...base, frameAncestors: ['https://partner.example.com'] })
    expect(csp).toContain("frame-ancestors 'self' https://partner.example.com")
  })
})
