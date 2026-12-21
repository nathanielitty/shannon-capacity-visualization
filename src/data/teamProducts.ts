import type { Construction } from './catalog'
import { verify, type Vertex } from '../math/cycles'

// A certificate for a disjoint union of two-factor products. Each factor
// is small enough to verify directly, even when the full set has millions of rows.
type Blocks = Record<string, Vertex[]>
interface Certificate {
  n: number
  size: number
  dims: [number, number]
  sides: [Blocks, Blocks]
  rows: string[]
}

export function checkProducts(part: Construction, doc: Certificate) {
  const { n, d, size } = part
  if (
    doc.n !== n ||
    doc.size !== size ||
    doc.dims.length !== 2 ||
    doc.sides.length !== 2 ||
    doc.dims.some((k) => !Number.isInteger(k) || k < 1 || k > 5) ||
    doc.dims[0] + doc.dims[1] !== d ||
    !Array.isArray(doc.rows) ||
    doc.rows.length !== 5
  )
    throw new Error('Invalid product dimensions or size.')
  const products: Vertex[][][] = []
  let total = 0
  for (const row of doc.rows) {
    if (typeof row !== 'string' || !/^[BHADV]{2}$/.test(row))
      throw new Error('Invalid product labels.')
    const blocks = doc.sides.map((side, i) => side[row[i]])
    if (
      !blocks.every(
        (block, i) =>
          Array.isArray(block) && block.length > 0 && verify(block, n, doc.dims[i]).valid,
      )
    )
      throw new Error('Invalid factor in product certificate.')
    // Every pair of products must have an axis along which the two
    // blocks are disjoint and mutually nonadjacent, including the seam.
    for (const previous of products) {
      if (!blocks.some((block, i) => verify([...block, ...previous[i]], n, doc.dims[i]).valid))
        throw new Error('Conflicting products in certificate.')
    }
    total += blocks[0].length * blocks[1].length
    products.push(blocks)
  }
  if (total !== size) throw new Error('Incorrect product cardinality.')
  return products
}

export async function loadProducts(part: Construction, signal: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + 'constructions/' + part.id + '.json', {
    signal,
  })
  if (!response.ok) throw new Error('Could not load product certificate.')
  const doc = await response.json()
  signal.throwIfAborted()
  return checkProducts(part, doc)
}
