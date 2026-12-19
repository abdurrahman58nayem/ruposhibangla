import { describe, expect, it } from 'vitest'
import { Engine, ask, buildSpeciesDocs } from '@/lib/ai'
import { fixtureSpecies } from '../fixtures/ai'

const docs = buildSpeciesDocs([
  fixtureSpecies({ slug: 'sparrow-a', nameBn: 'নীল চড়ুই', nameEn: '', scientificName: 'Test sparrow a' }),
  fixtureSpecies({ slug: 'sparrow-b', nameBn: 'সাদা চড়ুই', nameEn: '', scientificName: 'Test sparrow b' }),
  fixtureSpecies({ slug: 'other', nameBn: 'দোয়েল' }),
])
const engine = new Engine(docs)

describe('portable name-head groups across separate indexes', () => {
  it('can search the production-style extra index without foreign array indices', () => {
    const r = ask(engine, 'চড়ুইয়ের তালিকা', { extra: new Engine([]) })
    expect(r.plan.headGroups).toHaveLength(1)
    expect(r.result.species.map((row) => row.species.slug).sort()).toEqual(['sparrow-a', 'sparrow-b'])
  })

  it('matches the same document IDs when another index has a different order', () => {
    const plan = engine.analyze('চড়ুইয়ের তালিকা')
    expect(plan.headGroups).toHaveLength(1)
    const reversed = new Engine([...docs].reverse())
    const r = reversed.search(plan)
    expect(r.species.map((row) => row.species.slug).sort()).toEqual(['sparrow-a', 'sparrow-b'])
  })

  it('retains the group in a follow-up even with an empty extra index', () => {
    const r = ask(engine, 'এর মধ্যে কতগুলো?', {
      extra: new Engine([]), history: [{ role: 'user', content: 'চড়ুইয়ের তালিকা' }],
    })
    expect(r.plan.headGroups).toHaveLength(1)
    expect(r.result.total).toBe(2)
  })
})
