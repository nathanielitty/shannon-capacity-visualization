import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { verify } from '../math/cycles'
import { formatVertices } from '../sat/encoding'
import { catalog, fifteenEighth } from './catalog'
import {
  boundFor,
  bounds,
  capacities,
  checkAugmentation,
  loadBound,
  productScript,
  wordSet,
} from './bounds'

describe('lower bounds', () => {
  it('covers each power with the best direct construction or split into two powers', () => {
    expect(bounds.flat()).toHaveLength(60)
    for (const { n, d, size, parts } of bounds.flat()) {
      expect(
        parts.every((part) => part.n === n && [...catalog, fifteenEighth].includes(part)),
      ).toBe(true)
      expect(parts.reduce((total, part) => total + part.d, 0)).toBe(d)
      expect(parts.reduce((total, part) => total * part.size, 1)).toBe(size)
      for (const c of catalog.filter((c) => c.n === n && c.d === d)) {
        expect(size).toBeGreaterThanOrEqual(c.size)
      }
      for (let i = 1; i < d; i++)
        expect(size).toBeGreaterThanOrEqual(boundFor(n, i).size * boundFor(n, d - i).size)
    }
  })

  it('chooses capacity witnesses by exact root comparison and favors shorter ties', () => {
    expect(capacities.map((b) => [b.n, b.d, b.size])).toEqual([
      [5, 2, 5],
      [7, 10, 134753],
      [9, 3, 81],
      [11, 6, 21909],
      [13, 6, 62530],
      [15, 8, 8076974],
    ])
  })

  it('generates the same product as Python, with independent distinct codewords', async () => {
    const bound = boundFor(9, 4)
    const words = await loadBound(bound, new AbortController().signal)
    expect(words.vertices).toHaveLength(324)
    expect(verify(words.vertices!, 9, 4).valid).toBe(true)
    const generated = execFileSync('python3', ['-'], {
      input: productScript(bound, words),
      encoding: 'utf8',
    })
    expect(generated).toBe(formatVertices(words.vertices!))
  })

  it('indexes products without allocating all their rows', () => {
    const base = boundFor(9, 3).parts[0].vertices!
    const { vertices, size, at } = wordSet([base, base, base])
    expect(vertices).toBeUndefined()
    expect(size).toBe(81 ** 3)
    expect(at(0)).toEqual([...base[0], ...base[0], ...base[0]])
    expect(at(81)).toEqual([...base[0], ...base[1], ...base[0]])
    expect(at(size - 1)).toEqual([...base[80], ...base[80], ...base[80]])
    expect(() => at(size)).toThrow()
  })
})

describe('compressed C15 construction', () => {
  it('checks the entire augmented product and the transition to the extra rows', async () => {
    const words = await loadBound(boundFor(15, 8), new AbortController().signal, async (c) => {
      const rows = (await readFile('public/constructions/' + c.id + '.txt', 'utf8'))
        .trim()
        .split('\n')
        .map((line) => line.split(/\s+/).map(Number))
      expect(rows).toHaveLength(c.size)
      expect(verify(rows, c.n, c.d)).toEqual({ valid: true })
      return rows
    })
    expect(words.vertices).toBeUndefined()
    expect(words.size).toBe(8076974)
    const [[base], [extra]] = words.products
    expect(words.at(2838 ** 2 - 1)).toEqual([...base.at(-1)!, ...base.at(-1)!])
    expect(words.at(2838 ** 2)).toEqual(extra[0])
    expect(words.at(words.size - 1)).toEqual(extra.at(-1))
  })

  it('rejects cross-conflicts including duplicates and wraparound edges', () => {
    const base = [
      [0, 0, 0, 0],
      [3, 3, 3, 3],
    ]
    expect(() => checkAugmentation(base, [[0, 0, 0, 0, 3, 3, 3, 3]])).toThrow(/conflict/)
    expect(() => checkAugmentation(base, [[14, 0, 0, 0, 3, 3, 2, 3]])).toThrow(/conflict/)
    expect(() => checkAugmentation(base, [[14, 0, 0, 0, 3, 3, 1, 3]])).not.toThrow()
  })
})
