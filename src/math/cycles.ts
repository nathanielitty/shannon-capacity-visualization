export type Vertex = number[]

/** One bit per cell in the largest dense packing, just under 36 MiB. */
export const MAX_BOX_CELLS = 300_000_000

function relation(a: Vertex, b: Vertex, n: number): 'identical' | 'adjacent' | 'separate' {
  if (a.length !== b.length) return 'separate'

  let distinct = false
  for (let i = 0; i < a.length; i++) {
    const distance = Math.abs(a[i] - b[i])
    if (distance > 1 && distance !== n - 1) return 'separate'
    if (distance) distinct = true
  }
  return distinct ? 'adjacent' : 'identical'
}

/** Coordinates are residues 0 through n − 1, in display order. */
export function adjacent(a: Vertex, b: Vertex, n: number): boolean {
  return relation(a, b, n) === 'adjacent'
}

/** Lovász's theta number for a cycle. */
export function theta(n: number): number {
  if (n % 2 === 0) return n / 2
  const cosine = Math.cos(Math.PI / n)
  return (n * cosine) / (1 + cosine)
}

type Rate = { size: number; d: number }

/** Raising both rates to the product of their powers preserves order and ties. */
export function compareRates(a: Rate, b: Rate): number {
  const left = BigInt(a.size) ** BigInt(b.d)
  const right = BigInt(b.size) ** BigInt(a.d)
  return left < right ? -1 : left > right ? 1 : 0
}

export function attainsPentagonBound(n: number, rate: Rate): boolean {
  return n === 5 && compareRates(rate, { size: 5, d: 2 }) === 0
}

interface Verification {
  valid: boolean
  error?: string
  /** Zero-based row indices for a conflicting edge. Duplicates are not edges. */
  conflict?: [number, number]
}

function checkRow(vertices: Vertex[], i: number, n: number): Verification {
  const row = vertices[i]
  for (let j = 0; j < i; j++) {
    const kind = relation(row, vertices[j], n)
    if (kind !== 'separate') {
      const error = `Rows ${j + 1} and ${i + 1} are ${kind}.`
      return kind === 'adjacent'
        ? { valid: false, error, conflict: [j, i] }
        : { valid: false, error }
    }
  }
  return { valid: true }
}

/**
 * Cartesian boxes ∏ᵢ {xᵢ, xᵢ + 1 mod n} intersect iff their centers are
 * identical or adjacent. Occupancy takes n^d bits and each row visits 2^d
 * cells. On the first collision, a single linear scan identifies both rows.
 */
function checkBoxes(vertices: Vertex[], n: number, d: number): Verification {
  const occupied = new Uint32Array(Math.ceil(n ** d / 32))
  const cells = new Uint32Array(2 ** d)
  for (let i = 0; i < vertices.length; i++) {
    cells[0] = 0
    let width = 1
    for (const x of vertices[i]) {
      const next = (x + 1) % n
      for (let j = 0; j < width; j++) {
        const base = n * cells[j]
        cells[j] = base + x
        cells[j + width] = base + next
      }
      width *= 2
    }
    for (let j = 0; j < width; j++) {
      const address = cells[j] >>> 5
      const bit = 1 << (cells[j] & 31)
      if (occupied[address] & bit) return checkRow(vertices, i, n)
      occupied[address] |= bit
    }
  }
  return { valid: true }
}

/**
 * For sparse high powers, index the imported rows instead of the whole graph.
 * Each (axis, symbol) bitset records earlier rows within one cyclic step of
 * that symbol. A row conflicts exactly when all d bitsets share a set bit.
 */
function checkSparse(vertices: Vertex[], n: number, d: number): Verification {
  const width = Math.ceil(vertices.length / 32)
  const near = new Uint32Array(n * d * width)
  const offsets = new Uint32Array(d)
  for (let i = 0; i < vertices.length; i++) {
    const row = vertices[i]
    for (let a = 0; a < d; a++) offsets[a] = (a * n + row[a]) * width
    const block = i >>> 5
    for (let j = 0; j <= block; j++) {
      let matches = near[offsets[0] + j]
      for (let a = 1; matches && a < d; a++) matches &= near[offsets[a] + j]
      if (matches) return checkRow(vertices, i, n)
    }
    const bit = 1 << (i & 31)
    for (let a = 0; a < d; a++) {
      for (let delta = -1; delta <= 1; delta++) {
        const symbol = (row[a] + delta + n) % n
        near[(a * n + symbol) * width + block] |= bit
      }
    }
  }
  return { valid: true }
}

/** Verifies independence only. An empty set is independent. */
export function verify(vertices: Vertex[], n: number, d: number): Verification {
  if (!Array.isArray(vertices)) return { valid: false, error: 'Expected an array of vertices.' }
  if (!Number.isSafeInteger(n) || n < 3 || !Number.isSafeInteger(d) || d < 1) {
    return { valid: false, error: 'Choose a cycle of length at least 3 and a positive power.' }
  }
  for (let i = 0; i < vertices.length; i++) {
    const row = vertices[i]
    if (!Array.isArray(row) || row.length !== d) {
      return { valid: false, error: `Row ${i + 1} must have ${d} coordinates.` }
    }
    for (const x of row) {
      if (!Number.isInteger(x) || x < 0 || x >= n) {
        return { valid: false, error: `Row ${i + 1} needs integers from 0 to ${n - 1}.` }
      }
    }
  }

  // Bound both indexing strategies. For a few rows, skip the index entirely.
  if (n ** d <= MAX_BOX_CELLS && vertices.length > 2 ** d) {
    return checkBoxes(vertices, n, d)
  }
  if (vertices.length >= 256 && n * d * Math.ceil(vertices.length / 32) * 32 <= MAX_BOX_CELLS) {
    return checkSparse(vertices, n, d)
  }
  for (let i = 1; i < vertices.length; i++) {
    const result = checkRow(vertices, i, n)
    if (!result.valid) return result
  }
  return { valid: true }
}
