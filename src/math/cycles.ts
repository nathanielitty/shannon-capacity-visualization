export type Vertex = number[]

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

interface Verification {
  valid: boolean
  error?: string
}

function checkRow(vertices: Vertex[], i: number, n: number): Verification {
  const row = vertices[i]
  for (let j = 0; j < i; j++) {
    const kind = relation(row, vertices[j], n)
    if (kind !== 'separate') {
      return { valid: false, error: `Rows ${j + 1} and ${i + 1} are ${kind}.` }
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

/** Verifies independence only. An empty set is independent. */
export function verify(vertices: Vertex[], n: number, d: number): Verification {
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

  // Keep allocation below 36 MiB even for imported instances. Direct
  // comparisons are cheaper than enumerating a box for very sparse sets.
  if (n ** d <= 300_000_000 && vertices.length > 2 ** d) {
    return checkBoxes(vertices, n, d)
  }
  for (let i = 1; i < vertices.length; i++) {
    const result = checkRow(vertices, i, n)
    if (!result.valid) return result
  }
  return { valid: true }
}
