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
    const a = getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })
    const b = getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })
    expect(repo.listSpecies).toHaveBeenCalledTimes(1)
    resolve([fixtureSpecies()])
    const [one, two] = await Promise.all([a, b])
    expect(two).toBe(one)
  })

  it('does not reuse another repository’s records', async () => {
    const a = fakeRepo(async () => [fixtureSpecies({ slug: 'first' })])
    const b = fakeRepo(async () => [fixtureSpecies({ slug: 'second' })])
    expect((await getCorpus(a, undefined, { seedLoader: () => null, refresh: false })).species[0].slug).toBe('first')
    expect((await getCorpus(b, undefined, { seedLoader: () => null, refresh: false })).species[0].slug).toBe('second')
  })

  it('retries a failed build instead of caching a rejected promise', async () => {
    const repo = fakeRepo(async () => [fixtureSpecies()])
    vi.mocked(repo.listSpecies).mockRejectedValueOnce(new Error('temporary'))
    await expect(getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })).rejects.toThrow('temporary')
    expect((await getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })).species).toHaveLength(1)
    expect(repo.listSpecies).toHaveBeenCalledTimes(2)
  })

  it('does not let an invalidated in-flight build replace a fresh cache', async () => {
    let resolve!: (v: Species[]) => void
    const repo = fakeRepo(() => new Promise((r) => { resolve = r }))
    const old = getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })
    invalidateCorpus(repo)
    vi.mocked(repo.listSpecies).mockResolvedValue([fixtureSpecies({ slug: 'fresh' })])
    const fresh = await getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })
    resolve([fixtureSpecies({ slug: 'stale' })])
    await old
    expect(await getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })).toBe(fresh)
  })

  it('serves instantly from the prebuilt seed artifact without touching the repo', async () => {
    const repo = fakeRepo(async () => [fixtureSpecies({ slug: 'db-only' })])
    const seed = [fixtureSpecies({ slug: 'seed-only' })]
    const built = await getCorpus(repo, undefined, { seedLoader: () => seed, refresh: false })
    expect(built.source).toBe('seed-br')
    expect(built.species[0].slug).toBe('seed-only')
    expect(repo.listSpecies).not.toHaveBeenCalled()
  })

  it('replaces the seed corpus with the DB version after a background refresh', async () => {
    const repo = fakeRepo(async () => [fixtureSpecies({ slug: 'db-truth' })])
    const seed = [fixtureSpecies({ slug: 'seed-truth' })]
    const first = await getCorpus(repo, undefined, { seedLoader: () => seed })
    expect(first.source).toBe('seed-br')
    await new Promise((r) => setTimeout(r, 20))
    const later = await getCorpus(repo, undefined, { seedLoader: () => seed })
    expect(later.source).toBe('db')
    expect(later.species[0].slug).toBe('db-truth')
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
    expect((await getCorpus(repo, undefined, { seedLoader: () => null, refresh: false })).species).toHaveLength(1001)
    expect(repo.listSpecies).toHaveBeenCalledWith({ fields: 'full', limit: 1000, offset: 1000 })
  })
})
