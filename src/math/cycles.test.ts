import { describe, expect, it } from 'vitest'
import { adjacent, attainsPentagonBound, compareRates, theta, verify } from './cycles'

describe('strong cycle powers', () => {
  it('checks every coordinate, including wraparound and diagonals', () => {
    expect(adjacent([6, 0, 3], [0, 1, 3], 7)).toBe(true)
    expect(adjacent([0, 1, 3], [6, 0, 3], 7)).toBe(true)
    expect(adjacent([6, 0, 3], [0, 1, 5], 7)).toBe(false)
    expect(adjacent([2], [2], 5)).toBe(false)
  })

  it('gives degree 3^d − 1 for each vertex', () => {
    const points = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)])
    for (const v of points) expect(points.filter((w) => adjacent(v, w, 5))).toHaveLength(8)
  })

  it('compares rates before rounding and recognizes exact pentagon ties', () => {
    const fifth = { size: 367, d: 5 }
    const tenth = { size: 367 ** 2, d: 10 }
    expect(compareRates(fifth, tenth)).toBe(0)
    expect(compareRates(fifth, { ...tenth, size: tenth.size + 1 })).toBe(-1)
    expect(compareRates({ size: 134753, d: 10 }, fifth)).toBe(1)
    expect(attainsPentagonBound(5, { size: 25, d: 4 })).toBe(true)
    expect(attainsPentagonBound(5, { size: 10, d: 3 })).toBe(false)
    expect(attainsPentagonBound(7, { size: 25, d: 4 })).toBe(false)
  })

  it('computes the Lovász bound', () => {
    expect(theta(5)).toBeCloseTo(Math.sqrt(5), 12)
    expect(theta(7)).toBeCloseTo(3.317667207394095, 12)
    expect(theta(10)).toBe(5)
  })
})

describe('witness validation', () => {
  it('accepts empty sets and rejects malformed vertices and invalid powers', () => {
    expect(verify([], 7, 3)).toEqual({ valid: true })
    expect(verify({} as number[][], 7, 3).valid).toBe(false)
    for (const row of [[7], [-1], [1.25], [NaN], [1, 0], []]) {
      expect(verify([row], 7, 1).valid).toBe(false)
    }
    expect(verify([], 7, 0).valid).toBe(false)
    expect(verify([], 2, 1).valid).toBe(false)
  })

  it('reports the first offending row pair, including duplicate vertices', () => {
    expect(verify([[0], [6]], 7, 1).error).toMatch(/1 and 2 are adjacent/)
    expect(verify([[0], [6]], 7, 1).conflict).toEqual([0, 1])
    expect(verify([[0], [0]], 7, 1).conflict).toBeUndefined()
    expect(verify([[0], [0]], 7, 1).error).toMatch(/1 and 2 are identical/)
    expect(verify([[0], [2], [4], [6], [8]], 9, 1).error).toMatch(/1 and 5 are adjacent/)
    expect(verify([[0], [2], [4], [6], [2]], 9, 1).error).toMatch(/2 and 5 are identical/)
  })

  it('agrees with pairwise checks when adding any vertex to a partial packing', () => {
    const base = [
      [0, 0],
      [2, 1],
      [4, 2],
      [6, 3],
      [1, 4],
    ]
    for (let x = 0; x < 7; x++) {
      for (let y = 0; y < 7; y++) {
        const conflict = base.some(
          ([a, b]) => [0, 1, 6].includes(Math.abs(x - a)) && [0, 1, 6].includes(Math.abs(y - b)),
        )
        expect(verify([...base, [x, y]], 7, 2).valid).toBe(!conflict)
      }
    }
  })

  it('checks sparse high powers without allocating the graph', () => {
    expect(verify([Array(32).fill(0), Array(32).fill(2)], 9, 32).valid).toBe(true)
  })

  it('indexes sparse rows across bitset boundaries and returns the correct conflicting pair', () => {
    const rows = Array.from({ length: 1025 }, (_, i) =>
      Array.from({ length: 10 }, (_, a) => 2 * (Math.floor(i / 3 ** a) % 3)),
    )
    expect(verify(rows, 15, 10)).toEqual({ valid: true })
    for (const j of [0, 31, 32, 63, 64, 1023, 1024]) {
      const duplicate = verify([...rows, rows[j]], 15, 10)
      expect(duplicate.error).toMatch(/identical/)
      expect(duplicate.conflict).toBeUndefined()
      // Change only the constant last digit, from 0 to its wraparound neighbor.
      const wrapped = [...rows[j].slice(0, -1), 14]
      expect(verify([...rows, wrapped], 15, 10).conflict).toEqual([j, 1025])
    }
  })
})
