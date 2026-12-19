import type { Vertex } from '../math/cycles'
import { indexOf } from './geometry'

// A word starts at one cell. The anchored box also occupies its successor
// in each coordinate. The first two coordinates vary along the chart axes.
export type Footprint = { word: Vertex; startsHere: boolean; rank: number }
export type Section = {
  tiles: Footprint[]
  cells: (Footprint | undefined)[]
  starts: number
}

export function groupOrigins(words: Vertex[], n: number) {
  const bySuffix = new Map<number, Vertex[]>()
  for (const word of words) {
    const key = indexOf(word.slice(2), n)
    const group = bySuffix.get(key)
    if (group) group.push(word)
    else bySuffix.set(key, [word])
  }
  return bySuffix
}

export function sectionAt(groups: Map<number, Vertex[]>, n: number, fixed: Vertex): Section {
  // In every fixed coordinate a contributing box starts at t or t-1.
  // Lookup costs at most 2^(d-2) buckets regardless of the graph order.
  let origins = [0]
  for (const t of fixed) {
    origins = origins.flatMap((prefix) => [prefix * n + t, prefix * n + ((t + n - 1) % n)])
  }
  const cells: Section['cells'] = Array(n * n).fill(undefined)
  const tiles: Footprint[] = []
  const starts = groups.get(origins[0])?.length ?? 0
  for (const key of origins) {
    for (const word of groups.get(key) ?? []) {
      // Ranks are local to this section. List its own origins first, then the
      // other origins. All four cells point to the same numbered box.
      const tile = { word, startsHere: key === origins[0], rank: tiles.length + 1 }
      tiles.push(tile)
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const id = ((word[1] + dy) % n) * n + ((word[0] + dx) % n)
          if (cells[id]) throw new Error('Two boxes occupy the same cell.')
          cells[id] = tile
        }
    }
  }
  return { cells, tiles, starts }
}
