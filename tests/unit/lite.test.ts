import { describe, expect, it } from 'vitest'
import { SPECIES } from '@/data/seed'
import { HEAVY_SPECIES_FIELDS, toLiteSpecies } from '@/lib/repo/lite'
import { avatarSrc, logoSrc } from '@/lib/avatar'
import type { Species } from '@/lib/types'

describe('lite প্রজাতি প্রজেকশন', () => {
  it('ভারী ফিল্ডগুলো বাদ যায়, বাকি সব ফিল্ড অপরিবর্তিত থাকে', () => {
    const s = SPECIES[0] as Record<string, unknown>
    const lite = toLiteSpecies(SPECIES[0]) as Record<string, unknown>
    for (const k of HEAVY_SPECIES_FIELDS) expect(lite).not.toHaveProperty(k)
    for (const k of Object.keys(s)) {
      if ((HEAVY_SPECIES_FIELDS as readonly string[]).includes(k)) continue
      expect(lite[k], k).toEqual(s[k])
    }
    // SpeciesCard-এ যে ফিল্ডগুলো সরাসরি ব্যবহৃত হয়
    for (const k of ['slug', 'type', 'group', 'category', 'nameBn', 'scientificName', 'summary', 'conservation', 'image', 'media', 'taxonomy', 'dataStatus']) {
      expect(lite, k).toHaveProperty(k)
    }
  })

  it('মূল রেকর্ড বদলায় না', () => {
    const s = SPECIES[0]
    const before = JSON.stringify(s)
    const lite = toLiteSpecies(s)
    expect(lite).not.toBe(s)
    expect(JSON.stringify(s)).toBe(before)
    expect(s).toHaveProperty('description')
  })

  it('সিডের সব রেকর্ডে কার্ডের ফিল্ডগুলো টিকে থাকে', () => {
    for (const s of SPECIES as Species[]) {
      const lite = toLiteSpecies(s) as Record<string, unknown>
      for (const k of ['slug', 'type', 'nameBn', 'image', 'conservation', 'dataStatus']) {
        expect(lite[k], `${s.slug} — ${k}`).toBeDefined()
      }
    }
  })

  it('আকার উল্লেখযোগ্যভাবে কমে', () => {
    const full = Buffer.byteLength(JSON.stringify(SPECIES))
    const lite = Buffer.byteLength(JSON.stringify(SPECIES.map(toLiteSpecies)))
    expect(lite).toBeLessThan(full * 0.3)
  })
})

describe('অবতার ও লোগোর ছোট সংস্করণ', () => {
  it('বড় লোগো ফাইল ছোট সংস্করণে যায়', () => {
    expect(avatarSrc('/brand/logo-mark.png')).toBe('/brand/logo-mark-96.png')
    expect(avatarSrc('/brand/logo-mark-512.png')).toBe('/brand/logo-mark-96.png')
    expect(avatarSrc('/brand/logo-mark.png', 'md')).toBe('/brand/logo-mark-192.png')
    expect(logoSrc()).toBe('/brand/logo-mark-192.png')
    expect(logoSrc('/brand/logo-mark.png')).toBe('/brand/logo-mark-192.png')
  })

  it('অন্য ছবির পথ অপরিবর্তিত থাকে', () => {
    expect(avatarSrc('/uploads/a.jpg')).toBe('/uploads/a.jpg')
    expect(avatarSrc('https://example.org/a.jpg', 'md')).toBe('https://example.org/a.jpg')
    expect(logoSrc('https://example.org/logo.png')).toBe('https://example.org/logo.png')
    expect(avatarSrc('')).toBe('')
    expect(avatarSrc(null)).toBe('')
  })
})
