import { describe, expect, it } from 'vitest'
import cube from '../data/cube.json'
import { catalog } from '../data/catalog'
import { groupOrigins, sectionAt } from './packing'

describe('discrete torus sections', () => {
  it('counts both planes covered by each word once, including the wrap from 6 to 0', () => {
    const groups = groupOrigins(cube, 7)
    const planes = Array.from({ length: 7 }, (_, z) => sectionAt(groups, 7, [z]))
    expect(planes.map((p) => p.starts)).toEqual([3, 4, 6, 3, 7, 3, 7])
    expect(planes.map((p) => p.tiles.length)).toEqual([10, 7, 10, 9, 10, 10, 10])
    const cells = planes.flatMap((p) => p.cells).filter(Boolean)
    expect(cells).toHaveLength(8 * cube.length)
    for (const word of cube) {
      const z = word[2]
      expect(planes[z].cells.filter((c) => c?.word === word && c.startsHere)).toHaveLength(4)
      expect(
        planes[(z + 1) % 7].cells.filter((c) => c?.word === word && !c.startsHere),
      ).toHaveLength(4)
    }
  })
  it('numbers each visible box once per section, with local origins first', () => {
    const groups = groupOrigins(cube, 7)
    for (let z = 0; z < 7; z++) {
      const { tiles, starts, cells } = sectionAt(groups, 7, [z])
      tiles.forEach((tile, i) => {
        expect(tile.rank).toBe(i + 1)
        expect(tile.startsHere).toBe(i < starts)
        expect(cells.filter((cell) => cell?.rank === tile.rank)).toEqual(Array(4).fill(tile))
      })
    }
  })
  it('wraps one square around both sides of the board', () => {
    const section = sectionAt(groupOrigins([[6, 6]], 7), 7, [])
    expect(section.cells.flatMap((c, i) => (c ? [i] : []))).toEqual([0, 6, 42, 48])
  })
  it('leaves exactly 17 cells unoccupied in the square of the fifteen-cycle', () => {
    const rows = catalog.find((c) => c.id === '15-2')!.vertices!
    const section = sectionAt(groupOrigins(rows, 15), 15, [])
    expect(section.starts).toBe(52)
    expect(section.cells.filter((cell) => !cell)).toHaveLength(17)
  })
  it('looks back by at most one step along each hidden axis', () => {
    const words = [
      [6, 6, 6, 6],
      [1, 2, 6, 0],
      [3, 5, 0, 6],
      [2, 2, 2, 0],
      [0, 3, 0, 4],
    ]
    const plane = sectionAt(groupOrigins(words, 7), 7, [0, 0])
    expect(plane.starts).toBe(0)
    expect(plane.tiles).toHaveLength(3)
    expect(plane.tiles.map((t) => t.word)).toEqual(expect.arrayContaining(words.slice(0, 3)))
  })
  it('catches a collision that the counts of the first two positions alone cannot distinguish', () => {
    const valid = [
      [0, 0, 0],
      [0, 0, 2],
    ]
    const invalid = [
      [0, 0, 0],
      [0, 0, 1],
    ]
    expect(sectionAt(groupOrigins(valid, 7), 7, [1]).tiles).toHaveLength(1)
    expect(() => sectionAt(groupOrigins(invalid, 7), 7, [1])).toThrow('same cell')
  })
})
