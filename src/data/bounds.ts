import { catalog, fifteenEighth, fifteenBase, fifteenExtra, type Construction } from './catalog'
import { compareRates, type Vertex } from '../math/cycles'
import { verifiedVertices } from './verified'
import { indexOf } from '../scene/geometry'

export const cycles = [5, 7, 9, 11, 13, 15]
export const powers = Array.from({ length: 10 }, (_, i) => i + 1)
export const MAX_DISPLAY_WORDS = 150_000

export interface Bound {
  n: number
  d: number
  size: number
  parts: Construction[]
}

// Every product splits into a first block and a shorter, independent suffix.
// Prefer the direct witness on ties, then the longest first block.
function forCycle(n: number) {
  const entries = [...catalog, fifteenEighth].filter((c) => c.n === n).sort((a, b) => b.d - a.d)
  const best: Bound[] = []
  for (const d of powers) {
    let winner: Bound | undefined
    for (const c of entries) {
      if (c.d > d) continue
      const rest = best[d - c.d - 1]
      const size = c.size * (rest?.size ?? 1)
      if (!winner || size > winner.size) {
        winner = { n, d, size, parts: [c, ...(rest?.parts ?? [])] }
      }
    }
    if (!winner) throw new Error(`Missing construction for C${n} power ${d}`)
    best.push(winner)
  }
  return best
}

export const bounds = cycles.map(forCycle)
export const boundFor = (n: number, d: number) => bounds[cycles.indexOf(n)][d - 1]
export const capacities = bounds.map((row) =>
  row.reduce((best, c) => (compareRates(c, best) > 0 ? c : best)),
)

// Mixed-radix indexing lets us page through even the largest products without
// storing hundreds of millions of words. Each block is independently checked.
export function wordSet(...products: Vertex[][][]) {
  const sizes = products.map((parts) => parts.reduce((m, block) => m * block.length, 1))
  const size = sizes.reduce((a, b) => a + b, 0)
  function at(index: number): Vertex {
    if (!Number.isInteger(index) || index < 0 || index >= size) throw new RangeError('No such word')
    let i = 0
    while (index >= sizes[i]) index -= sizes[i++]
    const parts = products[i]
    if (parts.length === 1) return parts[0][index]
    let stride = sizes[i]
    return parts.flatMap((block) => {
      stride /= block.length
      return block[Math.floor(index / stride) % block.length]
    })
  }
  const vertices =
    size > MAX_DISPLAY_WORDS
      ? undefined
      : products.length === 1 && products[0].length === 1
        ? products[0][0]
        : Array.from({ length: size }, (_, i) => at(i))
  return { size, products, vertices, at }
}
export type WordSet = ReturnType<typeof wordSet>

// A word conflicts with B × B (or duplicates a member) exactly when both
// halves belong to the closed neighborhood of B. Mark that neighborhood
// in just 15^4 bytes. B and the additional rows are checked separately.
export function checkAugmentation(base: Vertex[], extra: Vertex[]) {
  const near = new Uint8Array(15 ** 4)
  function mark(v: Vertex, i: number, id: number) {
    if (i === 4) {
      near[id] = 1
      return
    }
    for (let k = -1; k <= 1; k++) mark(v, i + 1, 15 * id + ((v[i] + k + 15) % 15))
  }
  for (const v of base) mark(v, 0, 0)
  for (const v of extra) {
    if (near[indexOf(v.slice(0, 4), 15)] && near[indexOf(v.slice(4), 15)]) {
      throw new Error('An additional word conflicts with the base product.')
    }
  }
}

export async function loadBound(bound: Bound, signal: AbortSignal, load = verifiedVertices) {
  const loaded = new Map<Construction, Promise<Vertex[]>>()
  function fetchPart(part: Construction) {
    if (!loaded.has(part)) loaded.set(part, load(part, signal))
    return loaded.get(part)!
  }
  // With powers capped at ten, a product can contain at most one power-eight block.
  const i = bound.parts.indexOf(fifteenEighth)
  const inputs = bound.parts.flatMap((part) =>
    part === fifteenEighth ? [fifteenBase, fifteenExtra] : [part],
  )
  const blocks = await Promise.all(inputs.map(fetchPart))
  signal.throwIfAborted()
  const products = [blocks]
  if (i !== -1) {
    const left = blocks.slice(0, i),
      right = blocks.slice(i + 2)
    const base = blocks[i],
      extra = blocks[i + 1]
    checkAugmentation(base, extra)
    products[0] = [...left, base, base, ...right]
    products.push([...left, extra, ...right])
  }
  const words = wordSet(...products)
  if (words.size !== bound.size) throw new Error('Incorrect construction size.')
  return words
}

export function productScript({ n, d, size }: Bound, words: WordSet) {
  return `"""Print all ${size} codewords for C${n} strong power ${d}, one per line."""
from itertools import chain, product

products = ${JSON.stringify(words.products)}
for blocks in products:
    for parts in product(*blocks):
        print(*chain.from_iterable(parts))
`
}
