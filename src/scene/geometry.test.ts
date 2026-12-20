import { describe, expect, it } from 'vitest'
import { digits, indexOf } from './geometry'
import { wordSet } from '../data/bounds'
import { groupOrigins, sectionAt } from './packing'
import { sectionGroups } from './sections'

describe('section addressing', () => {
  it('round trips the last address in a ten-dimensional graph', () => {
    const last = 15 ** 10 - 1
    expect(indexOf(digits(last, 15, 10), 15)).toBe(last)
  })
  it('matches all materialized cross sections of a union of products, including both seams', () => {
    const first = [
      [0, 0, 4],
      [3, 2, 0],
      [2, 4, 3],
    ]
    const last = [[0], [2]]
    const set = wordSet([first, last], [[[4, 4, 1, 3]]])
    const expected = groupOrigins(set.vertices!, 5)
    for (let i = 0; i < 25; i++) {
      const fixed = digits(i, 5, 2)
      const groups = sectionGroups(set, 5, fixed)
      expect(groups.get(i)).toEqual(expected.get(i))
      expect(sectionAt(groups, 5, fixed)).toEqual(sectionAt(expected, 5, fixed))
    }
  })
  it('extracts a single cut without expanding 282 million codewords', () => {
    const block = Array.from({ length: 7 }, (_, i) => [i * 2])
    const set = wordSet(Array(10).fill(block))
    expect(set.size).toBe(7 ** 10)
    expect(set.vertices).toBeUndefined()
    const fixed = [0, 1, 2, 3, 4, 5, 6, 7]
    const section = sectionAt(sectionGroups(set, 15, fixed), 15, fixed)
    expect(section.tiles).toHaveLength(49)
    expect(section.tiles[0].word).toEqual([0, 0, 0, 0, 2, 2, 4, 4, 6, 6])
  })
})
