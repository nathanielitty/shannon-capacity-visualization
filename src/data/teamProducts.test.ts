import { readFile } from 'node:fs/promises'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { constructions, teamProducts, references } from './catalog'
import { bounds, boundFor, usesTeamResult, loadBound } from './bounds'
import { checkProducts } from './teamProducts'
import { verify } from '../math/cycles'

afterEach(() => vi.unstubAllGlobals())
const file = (id: string) => readFile('public/constructions/' + id + '.json', 'utf8')

describe('unpublished team constructions', () => {
  it('dates only the team constructions, including their product certificates', () => {
    const team = constructions.filter((c) => c.status === 'Unpublished')
    expect(team).toHaveLength(9)
    for (const c of team) {
      expect(new Date(c.found!).toISOString().slice(0, 10)).toBe(c.found)
    }
    expect(constructions.filter((c) => c.found)).toEqual(team)
  })
  it('attributes direct sets and products without claiming credit for published factors', () => {
    expect(references.team.source).toBe('Itty, Rosin, & Reichman')
    expect(
      bounds
        .flat()
        .filter(usesTeamResult)
        .map(({ n, d, size }) => [n, d, size]),
    ).toEqual([
      [7, 7, 3756],
      [7, 8, 12209],
      [7, 9, 39737],
      [11, 5, 4009],
      [11, 7, 113389],
      [11, 8, 594052],
      [13, 4, 1563],
      [13, 7, 386061],
      [13, 8, 2443369],
      [13, 10, 97734390],
      [15, 7, 1088489],
      [15, 9, 56601428],
    ])
    expect(boundFor(7, 6).size).toBe(1129)
    expect(boundFor(7, 6).parts[0].status).toBe('Published')
    expect(boundFor(11, 9).parts[0].status).toBe('Derived')
    expect(boundFor(13, 5).size).toBe(9633)
  })
  it.each(teamProducts)('checks the full certificate and word boundaries for $id', async (part) => {
    const data = await file(part.id)
    const fetchMock = vi.fn(async () => new Response(data))
    vi.stubGlobal('fetch', fetchMock)
    const signal = new AbortController().signal
    const words = await loadBound(boundFor(part.n, part.d), signal)
    expect(fetchMock).toHaveBeenCalledWith(
      import.meta.env.BASE_URL + 'constructions/' + part.id + '.json',
      { signal },
    )
    expect(words.vertices).toBeUndefined()
    expect(words.products).toHaveLength(5)
    let offset = 0
    const sample = []
    for (const [a, b] of words.products) {
      expect(words.at(offset)).toEqual([...a[0], ...b[0]])
      sample.push(words.at(offset))
      offset += a.length * b.length
      expect(words.at(offset - 1)).toEqual([...a.at(-1)!, ...b.at(-1)!])
      sample.push(words.at(offset - 1))
    }
    expect(offset).toBe(part.size)
    expect(verify(sample, part.n, part.d).valid).toBe(true)
  })
  it('rejects repeated products, incorrect sizes, malformed dimensions and bad factors', async () => {
    const part = teamProducts[0]
    const doc = JSON.parse(await file(part.id))
    expect(() => checkProducts(part, { ...doc, rows: Array(5).fill('BB') })).toThrow(/Conflicting/)
    expect(() =>
      checkProducts({ ...part, size: part.size + 1 }, { ...doc, size: part.size + 1 }),
    ).toThrow(/cardinality/)
    expect(() => checkProducts(part, { ...doc, dims: [3, 3] })).toThrow(/dimensions/)
    doc.sides[0].B[1] = doc.sides[0].B[0]
    expect(() => checkProducts(part, doc)).toThrow(/factor/)
  })
})
