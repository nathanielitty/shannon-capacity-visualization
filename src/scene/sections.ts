import type { WordSet } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { groupOrigins } from './packing'

// Filter each factor before concatenating. A box intersects a section when
// every hidden coordinate starts at the cut or one step before it. This
// avoids enumerating an entire product, even for a section on the seam.
export function sectionGroups({ products }: WordSet, n: number, fixed: Vertex) {
  const words: Vertex[] = []
  for (const blocks of products) {
    let rows: Vertex[] = [[]]
    let offset = -2
    for (const block of blocks) {
      const matching = block.filter((word) =>
        word.every((x, i) => {
          const k = offset + i
          return k < 0 || fixed[k] === x || (x + 1) % n === fixed[k]
        }),
      )
      rows = rows.flatMap((prefix) => matching.map((word) => prefix.concat(word)))
      if (!rows.length) break
      offset += block[0].length
    }
    words.push(...rows)
  }
  return groupOrigins(words, n)
}
