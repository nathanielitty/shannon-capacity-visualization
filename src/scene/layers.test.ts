import { describe, expect, it } from 'vitest'
import { indexLayers } from './layers'
import { indexOf } from './geometry'

describe('word layers', () => {
  it('chooses a fullest layer with a stable tie break, independent of input order', () => {
    const words = [
      [1, 0, 2],
      [1, 2, 2],
      [2, 0, 0],
      [0, 1, 1],
      [2, 3, 1],
    ]
    for (const order of [words, words.toReversed()]) {
      const layers = indexLayers(order, 7, 3)
      expect(layers.first).toBe(1)
      expect(layers.groups.get(2)).toHaveLength(2)
      expect(layers.neighbor(0, 1)).toBe(0)
    }
  })

  it('steps through occupied cubes by increasing x4 first and wraps both ways', () => {
    const layers = indexLayers(
      [
        [0, 0, 1, 0, 0],
        [2, 2, 3, 0, 1],
        [1, 3, 6, 2, 0],
      ],
      7,
      5,
    )
    expect(layers.neighbor(0, 1)).toBe(14)
    expect(layers.neighbor(14, 1)).toBe(1)
    expect(layers.neighbor(1, 1)).toBe(0)
    expect(layers.neighbor(0, -1)).toBe(1)
    expect(layers.layerFor(14)).toBe(indexOf([6, 2, 0], 7))
    expect(layers.layerFor(8)).toBe(8)
  })

  it('keeps empty and sparse high powers navigable', () => {
    const empty = indexLayers([], 15, 10)
    expect(empty.first).toBe(0)
    expect(empty.neighbor(5, 1)).toBe(5)
    const sparse = indexLayers([Array(10).fill(14)], 15, 10)
    expect(sparse.first).toBe(15 ** 8 - 1)
    expect(sparse.neighbor(0, -1)).toBe(15 ** 7 - 1)
    expect(sparse.neighbor(1, 1)).toBe(15 ** 7 - 1)
  })
})
