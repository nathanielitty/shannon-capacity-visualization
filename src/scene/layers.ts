import type { Vertex } from '../math/cycles'
import { groupOrigins } from './packing'

// Encode (x₃, x₄, …) in base n. The remainder after dropping x₃ identifies
// the cube shared by Graph, Table, Packing and the three-dimensional views.
export function indexLayers(vertices: Vertex[], n: number, d: number) {
  const groups = groupOrigins(vertices, n)
  const stride = n ** Math.max(0, d - 3)
  const best = new Map<number, number>()
  let first = 0
  const better = (a: number, b: number) => {
    const diff = (groups.get(a)?.length ?? 0) - (groups.get(b)?.length ?? 0)
    return diff > 0 || (diff === 0 && a < b)
  }
  // Index only occupied layers, even when n^(d-2) is in the billions.
  for (const id of groups.keys()) {
    const cube = id % stride
    const previous = best.get(cube)
    if (previous === undefined || better(id, previous)) best.set(cube, id)
    if (better(id, first)) first = id
  }
  // Vary x₄ first so adjacent steps explore the first factor in a product
  // construction. For instance, C₇⁷ repeats each C₇⁵ pattern ten times.
  function reverseDigits(value: number) {
    let result = 0
    for (let i = 3; i < d; i++) {
      result = result * n + (value % n)
      value = Math.floor(value / n)
    }
    return result
  }
  const ranks = Array.from(best.keys(), reverseDigits).sort((a, b) => a - b)
  const neighbor = (cube: number, step: -1 | 1) => {
    if (!ranks.length) return cube
    const rank = reverseDigits(cube)
    const next =
      step > 0
        ? (ranks.find((i) => i > rank) ?? ranks[0])
        : (ranks.findLast((i) => i < rank) ?? ranks[ranks.length - 1])
    return reverseDigits(next)
  }
  return { groups, stride, first, neighbor, layerFor: (cube: number) => best.get(cube) ?? cube }
}
