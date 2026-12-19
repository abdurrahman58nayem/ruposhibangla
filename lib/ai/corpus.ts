/**
 * Full-record index, cached for five minutes per repository instance. A single build
 * is shared by concurrent requests. News/posts/settings are intentionally not cached
 * here. This is a per-process cache, not an external service or a training database.
 */
import type { Repo } from '@/lib/repo'
import type { Species } from '@/lib/types'
import { Engine } from './engine'
import { buildSpeciesDocs } from './index'
import type { Doc } from './types'

export type Corpus = {
  docs: Doc[]
  engine: Engine
  species: Species[]
  builtAt: number
}

export const CORPUS_TTL_MS = 5 * 60 * 1000
const PAGE_SIZE = 1000

type Slot = { cache?: Corpus; inflight?: Promise<Corpus> }
let slots = new WeakMap<Repo, Slot>()

/** An invalidated, in-flight build may finish for its caller, but cannot repopulate the new cache. */
export function invalidateCorpus(repo?: Repo): void {
  if (repo) slots.delete(repo)
  else slots = new WeakMap<Repo, Slot>()
}

export async function getCorpus(repo: Repo, ttlMs = CORPUS_TTL_MS): Promise<Corpus> {
  let slot = slots.get(repo)
  if (!slot) {
    slot = {}
    slots.set(repo, slot)
  }
  if (slot.cache && Date.now() - slot.cache.builtAt < ttlMs) return slot.cache
  if (slot.inflight) return slot.inflight
  const current = slot
  current.inflight = (async () => {
    // Pagination avoids silently cutting counts at the repository's 10,000-row default.
    const species: Species[] = []
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const batch = await repo.listSpecies({ fields: 'full', limit: PAGE_SIZE, offset })
      species.push(...batch)
      if (batch.length < PAGE_SIZE) break
    }
    const docs = buildSpeciesDocs(species)
    const fresh = { docs, engine: new Engine(docs), species, builtAt: Date.now() }
    current.cache = fresh
    return fresh
  })()
  try {
    return await current.inflight
  } finally {
    current.inflight = undefined
  }
}
