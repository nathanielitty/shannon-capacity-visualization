import type { Vertex } from '../math/cycles'
import cube from './cube.json'

export interface Construction {
  id: string
  n: number
  d: number
  size: number
  name: string
  source: string
  url: string
  status: 'Published' | 'Unpublished' | 'Derived'
  /** Small examples are available at first paint. */
  vertices?: Vertex[]
}

export const references = {
  survey: { source: 'Mathew & Östergård', url: 'https://arxiv.org/abs/1504.01472' },
  itty: { source: 'Itty et al.', url: 'https://arxiv.org/abs/2607.21517' },
  stavriianov: { source: 'O. Stavriianov', url: 'https://doi.org/10.5281/zenodo.22646271' },
  team: {
    source: 'Itty, Rosin, & Reichman',
    url: import.meta.env.BASE_URL + 'constructions/credits.txt',
  },
  polak: { source: 'Polak & Schrijver', url: 'https://arxiv.org/abs/1808.07438' },
  oktiabrev: { source: 'Artem Oktiabrev', url: 'https://doi.org/10.5281/zenodo.22979509' },
  boer: { source: 'de Boer et al.', url: 'https://arxiv.org/abs/2404.16763' },
  bohman: { source: 'Bohman et al.', url: 'https://doi.org/10.37236/2598' },
  baumert: { source: 'Baumert et al.', url: 'https://arxiv.org/pdf/2607.21517#page=14' },
  sparks: {
    source: 'Z. Sparks',
    url: 'https://github.com/zpsparks2026/falsifai-c11-shannon-capacity/blob/943623aa0a4b401e03608f02ffb0b1026673ce4c/certificate.json',
  },
}

function construction(
  n: number,
  d: number,
  size: number,
  name: string,
  reference: keyof typeof references,
  vertices?: Vertex[],
): Construction {
  const status =
    reference === 'team' ? 'Unpublished' : reference === 'sparks' ? 'Derived' : 'Published'
  return { status, id: `${n}-${d}`, n, d, size, name, ...references[reference], vertices }
}

function cycle(n: number): Vertex[] {
  return Array.from({ length: Math.floor(n / 2) }, (_, i) => [2 * i])
}

// A consecutive pair of rows holds at most floor(n/2) points. Fill rows
// with alternating lengths and a stride of two, carrying the x position
// around the torus from one row to the next.
function square(n: number): Vertex[] {
  const rows: Vertex[] = []
  for (let y = 0; y < n; y++) {
    const longer = y % 2 === 0 && y !== n - 1
    const count = longer ? Math.ceil((n - 1) / 4) : Math.floor((n - 1) / 4)
    for (let j = 0; j < count; j++) rows.push([(rows.length * 2) % n, y])
  }
  return rows
}

function firstPowers(n: number): Construction[] {
  return [
    construction(n, 1, Math.floor(n / 2), 'Alternating vertices', 'survey', cycle(n)),
    construction(n, 2, Math.floor((n * (n - 1)) / 4), 'Toroidal packing', 'survey', square(n)),
  ]
}

function product(a: Vertex[], b: Vertex[]): Vertex[] {
  return a.flatMap((x) => b.map((y) => [...x, ...y]))
}

function nineCube(): Vertex[] {
  const rows: Vertex[] = []
  for (let y = 0; y < 9; y++) {
    for (let z = 0; z < 9; z++) rows.push([(2 * y + 4 * z) % 9, y, z])
  }
  return rows
}

// In each layer, take lines y = 2x + offset (mod 13). Offsets in the
// same or successive layers have circular distance at least four.
function thirteenCube(): Vertex[] {
  const lines = [
    [0, 5],
    [9],
    [0, 4],
    [8],
    [12, 3],
    [7],
    [11, 3],
    [7],
    [11, 2],
    [6],
    [10, 1],
    [5],
    [9],
  ]
  return lines.flatMap((offsets, z) =>
    offsets.flatMap((offset) =>
      Array.from({ length: 13 }, (_, x) => [x, (2 * x + offset) % 13, z]),
    ),
  )
}

const sevenFifth = construction(7, 5, 367, 'Circular graph construction', 'polak')

const sevenSeventh = construction(7, 7, 3756, 'Seven-coordinate construction', 'team')

export const defaultConstruction = sevenSeventh

export const catalog: Construction[] = [
  ...firstPowers(5),
  construction(5, 3, 10, 'Product of 5 and 2', 'survey', product(square(5), cycle(5))),
  construction(5, 4, 25, 'Product of two squares', 'survey', product(square(5), square(5))),
  ...firstPowers(7),
  construction(7, 3, 33, 'Cyclic layers', 'oktiabrev', cube),
  construction(7, 4, 108, 'Fixed-cardinality annealing', 'oktiabrev'),
  sevenFifth,
  construction(7, 6, 1129, 'Sixth power', 'stavriianov'),
  sevenSeventh,
  construction(7, 8, 12209, 'Suffix exchange', 'team'),
  construction(7, 9, 39737, 'Prefix and suffix construction', 'team'),
  construction(7, 10, 134753, 'Augmented product', 'itty'),
  ...firstPowers(9),
  construction(9, 3, 81, 'Linear code', 'survey', nineCube()),
  ...firstPowers(11),
  construction(11, 3, 148, 'Cubic packing', 'baumert'),
  construction(11, 4, 766, 'Fourth power', 'itty'),
  construction(11, 5, 4_009, 'Lattice construction', 'team'),
  construction(11, 6, 21_913, 'Union of six products', 'sparks'),
  construction(11, 7, 113_389, 'Union of five products', 'team'),
  ...firstPowers(13),
  construction(13, 3, 247, 'Nineteen lines', 'bohman', thirteenCube()),
  construction(13, 4, 1563, 'Translation orbits', 'team'),
  construction(13, 6, 62530, 'Matrix construction', 'itty'),
  ...firstPowers(15),
  construction(15, 3, 383, 'Cubic packing', 'itty'),
  construction(15, 4, 2842, 'Fourth power', 'boer'),
]

export async function loadVertices(
  c: Construction,
  base = import.meta.env.BASE_URL,
): Promise<Vertex[]> {
  if (c.vertices) return c.vertices
  const response = await fetch(`${base}constructions/${c.id}.txt`)
  if (!response.ok) throw new Error(`Could not load construction ${c.id}.`)

  const lines = (await response.text()).trim().split(/\r?\n/, c.size + 1)
  if (lines.length !== c.size) throw new Error(`Expected ${c.size} rows for construction ${c.id}.`)
  return lines.map((line) => {
    const tokens = line.trim().split(/\s+/, c.d + 1)
    if (tokens.length !== c.d || tokens.some((x) => !/^\d+$/.test(x) || Number(x) >= c.n)) {
      throw new Error(`Invalid coordinates in construction ${c.id}.`)
    }
    return tokens.map(Number)
  })
}

// These large sets have compact witnesses. Keep them out of the list used
// by loadVertices, which expects to materialize all the words.
export const elevenNinth = construction(11, 9, 3_245_680, 'Union of sixteen products', 'sparks')

// The eighth power is stored as B × B followed by extra individual words.
// Only these two small inputs should ever be fetched or materialized.
export const fifteenEighth = construction(15, 8, 8_076_974, 'Augmented product', 'itty')
export const fifteenBase = { ...construction(15, 4, 2838, 'Product base', 'itty'), id: '15-8-base' }
export const fifteenExtra = {
  ...construction(15, 8, 22730, 'Additional words', 'itty'),
  id: '15-8-extra',
}
export const teamProducts = [
  construction(11, 8, 594_052, 'Union of five products', 'team'),
  construction(13, 8, 2_443_369, 'Union of five products', 'team'),
  construction(15, 7, 1_088_489, 'Union of five products', 'team'),
]

export const constructions = [...catalog, elevenNinth, fifteenEighth, ...teamProducts]
export const witnessFiles = [...catalog, fifteenBase, fifteenExtra]
