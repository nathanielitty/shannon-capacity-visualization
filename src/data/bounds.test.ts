import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { verify } from '../math/cycles'
import { formatVertices } from '../sat/encoding'
import { catalog, elevenNinth, fifteenEighth } from './catalog'
import eleven from './eleven.json'
import {
  boundFor,
  bounds,
  capacities,
  checkAugmentation,
  elevenProducts,
  loadBound,
  productScript,
  wordSet,
} from './bounds'

describe('lower bounds', () => {
  it('covers each power with the best direct construction or split into two powers', () => {
    expect(bounds.flat()).toHaveLength(60)
    const constructions = [...catalog, elevenNinth, fifteenEighth]
    for (const { n, d, size, parts } of bounds.flat()) {
      expect(parts.every((part) => part.n === n && constructions.includes(part))).toBe(true)
      expect(parts.reduce((total, part) => total + part.d, 0)).toBe(d)
      expect(parts.reduce((total, part) => total * part.size, 1)).toBe(size)
      for (const c of constructions.filter((c) => c.n === n && c.d === d)) {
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
      [11, 9, 3_245_680],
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

describe('C11 product certificates', () => {
  it('propagates the improved witnesses to powers eight and ten', () => {
    expect([5, 6, 7, 8, 9, 10].map((d) => boundFor(11, d).size)).toEqual([
      4_002, 21_913, 113_380, 592_296, 3_245_680, 16_785_358,
    ])
    expect(boundFor(11, 8).parts.map((c) => c.d)).toEqual([5, 3])
    expect(boundFor(11, 10).parts.map((c) => c.d)).toEqual([6, 4])
  })

  it('reproduces the complete sixth-power download from the six disjoint products', async () => {
    const products = elevenProducts(eleven.blocks, eleven.sixth, 6)
    expect(products).toHaveLength(6)
    const words = wordSet(...products)
    expect(words.size).toBe(21_913)
    expect(formatVertices(words.vertices!)).toBe(
      await readFile('public/constructions/11-6.txt', 'utf8'),
    )
  })

  it('indexes every boundary of the ninth-power products without expanding them', async () => {
    const words = await loadBound(boundFor(11, 9), new AbortController().signal)
    expect(words.vertices).toBeUndefined()
    expect(words.products).toHaveLength(16)
    let index = 0
    for (const blocks of words.products) {
      expect(words.at(index)).toEqual(blocks.flatMap((block) => block[0]))
      index += blocks.reduce((size, block) => size * block.length, 1)
      expect(words.at(index - 1)).toEqual(blocks.flatMap((block) => block.at(-1)!))
    }
    expect(index).toBe(3_245_680)
    expect(words.size).toBe(index)
  })

  it('rejects bad blocks, incorrect dimensions, duplicates and wraparound conflicts', () => {
    const blocks = [[[0, 0, 0]], [[10, 0, 0]], [[2, 0, 0]]]
    expect(() => elevenProducts([[...blocks[0], ...blocks[1]]], [[0, 0]], 6)).toThrow(/block/)
    expect(() => elevenProducts(blocks, [[0, 3]], 6)).toThrow(/product/)
    expect(() => elevenProducts(blocks, [[0, 1]], 9)).toThrow(/product/)
    expect(() =>
      elevenProducts(
        blocks,
        [
          [0, 0],
          [0, 0],
        ],
        6,
      ),
    ).toThrow(/Conflicting/)
    expect(() =>
      elevenProducts(
        blocks,
        [
          [0, 0],
          [1, 1],
        ],
        6,
      ),
    ).toThrow(/Conflicting/)
    expect(() =>
      elevenProducts(
        blocks,
        [
          [0, 0],
          [1, 2],
        ],
        6,
      ),
    ).not.toThrow()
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
