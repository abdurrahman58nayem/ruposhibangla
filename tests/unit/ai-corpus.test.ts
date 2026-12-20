import { describe, expect, it, vi } from 'vitest'
import { getCorpus, invalidateCorpus } from '@/lib/ai/corpus'
import type { Repo } from '@/lib/repo'
import type { Species } from '@/lib/types'
import { fixtureSpecies } from '../fixtures/ai'

const fakeRepo = (load: () => Promise<Species[]>) => ({ listSpecies: vi.fn(load) }) as unknown as Repo

describe('corpus cache isolation and concurrency', () => {
  it('shares a single in-flight build', async () => {
    let resolve!: (v: Species[]) => void
    const repo = fakeRepo(() => new Promise((r) => { resolve = r }))
    const a = getCorpus(repo)
    const b = getCorpus(repo)
    expect(repo.listSpecies).toHaveBeenCalledTimes(1)
    resolve([fixtureSpecies()])
    const [one, two] = await Promise.all([a, b])
    expect(two).toBe(one)
  })

  it('does not reuse another repository’s records', async () => {
    const a = fakeRepo(async () => [fixtureSpecies({ slug: 'first' })])
    const b = fakeRepo(async () => [fixtureSpecies({ slug: 'second' })])
    expect((await getCorpus(a)).species[0].slug).toBe('first')
    expect((await getCorpus(b)).species[0].slug).toBe('second')
  })

  it('retries a failed build instead of caching a rejected promise', async () => {
    const repo = fakeRepo(async () => [fixtureSpecies()])
    vi.mocked(repo.listSpecies).mockRejectedValueOnce(new Error('temporary'))
    await expect(getCorpus(repo)).rejects.toThrow('temporary')
    expect((await getCorpus(repo)).species).toHaveLength(1)
    expect(repo.listSpecies).toHaveBeenCalledTimes(2)
  })

  it('does not let an invalidated in-flight build replace a fresh cache', async () => {
    let resolve!: (v: Species[]) => void
    const repo = fakeRepo(() => new Promise((r) => { resolve = r }))
    const old = getCorpus(repo)
    invalidateCorpus(repo)
    vi.mocked(repo.listSpecies).mockResolvedValue([fixtureSpecies({ slug: 'fresh' })])
    const fresh = await getCorpus(repo)
    resolve([fixtureSpecies({ slug: 'stale' })])
    await old
    expect(await getCorpus(repo)).toBe(fresh)
  })

  it('loads subsequent pages instead of silently truncating the catalogue', async () => {
    const repo = fakeRepo(async () => [])
    const fullPage = Array.from({ length: 1000 }, (_, i) => fixtureSpecies({ slug: `item-${i}` }))
    // প্রথম পৃষ্ঠা ধারাবাহিক, তারপর বাকি ৯টি পৃষ্ঠা একসাথে (সমান্তরাল ওয়েভ)।
    vi.mocked(repo.listSpecies).mockImplementation(async (q: any) => {
      if (!q.offset) return fullPage
      if (q.offset === 1000) return [fixtureSpecies({ slug: 'last' })]
      return []
    })
    expect((await getCorpus(repo)).species).toHaveLength(1001)
    expect(repo.listSpecies).toHaveBeenCalledWith({ fields: 'full', limit: 1000, offset: 1000 })
  })
})
