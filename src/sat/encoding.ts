import { MAX_BOX_CELLS, verify, type Vertex } from '../math/cycles'

const MAX_CLAUSES = 1_200_000
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024

/** Keep the same limits for plain witnesses and saved JSON certificates. */
export function maxImportVertices(n: number, d: number): number {
  return order(n, d) <= MAX_BOX_CELLS && d <= 10 ? 150_000 : 10_000
}

function order(n: number, d: number) {
  if (!Number.isSafeInteger(n) || n < 3 || n % 2 === 0) {
    throw new Error('Choose an odd cycle of length 3 or greater.')
  }
  if (!Number.isSafeInteger(d) || d < 1 || !Number.isSafeInteger(n ** d)) {
    throw new Error('Choose a positive power with fewer than 2⁵³ vertices.')
  }
  return n ** d
}

/** DIMACS numbers start at one. The leftmost coordinate is most significant. */
export function vertexId(vertex: Vertex, n: number): number {
  order(n, vertex.length)
  let value = 0
  for (const x of vertex) {
    if (!Number.isInteger(x) || x < 0 || x >= n) {
      throw new Error(`Each coordinate must be an integer from 0 through ${n - 1}.`)
    }
    value = value * n + x
  }
  return value + 1
}

export function vertexFromId(id: number, n: number, d: number): Vertex {
  const count = order(n, d)
  if (!Number.isInteger(id) || id < 1 || id > count) {
    throw new Error(`Vertex IDs run from 1 through ${count}.`)
  }
  let value = id - 1
  const vertex: Vertex = new Array(d)
  for (let i = d - 1; i >= 0; i--) {
    vertex[i] = value % n
    value = Math.floor(value / n)
  }
  return vertex
}

function checkPins(pins: Vertex[], n: number, d: number) {
  if (!Array.isArray(pins)) throw new Error('Use an array of pinned vertices.')
  const ids = new Set<number>()
  for (const pin of pins) {
    if (!Array.isArray(pin) || pin.length !== d) {
      throw new Error(`Each pinned vertex needs ${d} coordinates.`)
    }
    const id = vertexId(pin, n)
    if (ids.has(id)) throw new Error('A vertex was pinned twice.')
    ids.add(id)
  }
}

/** Size the formula without enumerating the graph or constructing any clauses. */
export function estimate(n: number, d: number, k: number, pins: Vertex[] = []) {
  const vertices = order(n, d)
  if (!Number.isSafeInteger(k) || k < 0) {
    throw new Error('Choose a nonnegative integer for the target size.')
  }
  checkPins(pins, n, d)
  const edges = vertices * ((3 ** d - 1) / 2)
  const width = Math.max(0, vertices - k + 1)
  const variables = vertices + k * width
  const counterClauses = k === 0 ? 0 : (2 * k - 1) * width + 1
  const clauses = edges + pins.length + counterClauses
  const allowed = clauses <= MAX_CLAUSES
  const reason = allowed
    ? undefined
    : 'This formula exceeds the browser limit of 1,200,000 clauses.'
  return { vertices, edges, variables, clauses, counterClauses, allowed, reason }
}

/** Emit each edge once by visiting the product of the closed cycle neighborhoods. */
function writeEdges(n: number, d: number, count: number, write: (line: string) => void) {
  for (let id = 1; id <= count; id++) {
    const vertex = vertexFromId(id, n, d)
    function visit(axis: number, prefix: number) {
      if (axis === d) {
        const neighbor = prefix + 1
        if (neighbor > id) write(`-${id} -${neighbor} 0`)
        return
      }
      const x = vertex[axis]
      for (let offset = -1; offset <= 1; offset++) {
        visit(axis + 1, prefix * n + ((x + offset + n) % n))
      }
    }
    visit(0, 0)
  }
}

/**
 * Auxiliary S(j,t) asserts that at least j of the first j+t vertices are
 * selected. Either the previous prefix already suffices, or we need x_(j+t)
 * and j-1 earlier selections. Only the forward implication is needed since
 * we force S(k,N-k). The counter has k(N-k+1) cells.
 */
function writeCounter(count: number, k: number, write: (line: string) => void) {
  if (k === 0) return
  if (k > count) return write('0')
  const width = count - k + 1
  let cell = count
  for (let j = 1; j <= k; j++) {
    for (let t = 0; t < width; t++) {
      cell++
      const prefix = t === 0 ? `-${cell}` : `-${cell} ${cell - 1}`
      write(`${prefix} ${j + t} 0`)
      if (j > 1) write(`${prefix} ${cell - width} 0`)
    }
  }
  write(`${cell} 0`)
}

export function encode(n: number, d: number, k: number, pins: Vertex[] = []) {
  const { vertices, variables, clauses, allowed, reason } = estimate(n, d, k, pins)
  if (!allowed) throw new Error(reason)

  // Chunk output so the browser never has to hold a million separate strings.
  const chunks: string[] = []
  const lines: string[] = []
  function write(line: string) {
    lines.push(line)
    if (lines.length === 8192) {
      chunks.push(lines.join('\n'))
      lines.length = 0
    }
  }

  write(`c C${n} strong power ${d}, independent set of size >= ${k}`)
  write(`c x_1 through x_${vertices}: 1 + base-${n} tuple value, leftmost digit most significant`)
  write(`p cnf ${variables} ${clauses}`)
  writeEdges(n, d, vertices, write)
  for (const pin of pins) write(`${vertexId(pin, n)} 0`)
  writeCounter(vertices, k, write)
  if (lines.length) chunks.push(lines.join('\n'))
  chunks.push('')
  return { cnf: chunks.join('\n'), variables, clauses }
}

export function formatVertices(vertices: Vertex[]): string {
  return vertices.map((vertex) => vertex.join(' ')).join('\n') + (vertices.length ? '\n' : '')
}

function parseCoordinates(line: string, d: number): Vertex {
  if (
    (line.startsWith('(') && line.endsWith(')')) ||
    (line.startsWith('[') && line.endsWith(']'))
  ) {
    line = line.slice(1, -1).trim()
  }
  const tokens = line.split(/\s*,\s*|\s+/, d + 1)
  if (tokens.length !== d || tokens.some((token) => !/^\d+$/.test(token))) {
    if (d === 1) throw new Error('Use one integer per line.')
    throw new Error(`Use one vertex per line with ${d} integer coordinates.`)
  }
  return tokens.map(Number)
}

// Pins need valid, distinct coordinates. Adjacent pins are a valid UNSAT instance.
export function parsePins(text: string, n: number, d: number): Vertex[] {
  if (text.length > MAX_IMPORT_BYTES) throw new Error('Use at most 8 MiB of pinned coordinates.')
  const limit = maxImportVertices(n, d)
  const pins: Vertex[] = []
  const seen = new Set<number>()
  let row = 0
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    row++
    const line = match[0].trim()
    if (!line) continue
    if (pins.length >= limit) throw new Error(`Use at most ${limit.toLocaleString('en-US')} pins.`)
    try {
      const vertex = parseCoordinates(line, d)
      const id = vertexId(vertex, n)
      if (seen.has(id)) throw new Error('This vertex is already pinned.')
      seen.add(id)
      pins.push(vertex)
    } catch (error) {
      if (error instanceof Error) throw new Error(`Row ${row}. ${error.message}`, { cause: error })
      throw error
    }
  }
  return pins
}

/**
 * Import a coordinate list, or project SAT solver output onto its vertices.
 * Recheck the witness directly, without trusting solver status or auxiliary
 * assignments. Pass k to check a specific decision instance.
 */
export function parseWitness(
  text: string,
  n: number,
  d: number,
  k?: number,
  pins: Vertex[] = [],
): Vertex[] {
  const { vertices: count, variables } = estimate(n, d, k ?? 0, pins)
  // Without a target, bound auxiliary IDs by maximizing k(N-k+1) over k.
  const maxVariable = k === undefined ? count + Math.floor((count + 1) ** 2 / 4) : variables
  // A paste can contain multibyte comments or whitespace. ASCII models
  // already have their exact UTF-8 byte length, so avoid copying them.
  if (
    text.length > MAX_IMPORT_BYTES ||
    (text.length > MAX_IMPORT_BYTES / 3 &&
      /[\u0080-\uffff]/.test(text) &&
      new Blob([text]).size > MAX_IMPORT_BYTES)
  ) {
    throw new Error('Import up to 8 MiB of text.')
  }
  const maxVertices = maxImportVertices(n, d)
  const vertices: Vertex[] = []
  const selected = new Map<number, number>()
  const assigned = new Set<number>()
  function add(vertex: Vertex) {
    if (vertices.length >= maxVertices) {
      throw new Error(
        `This graph supports imports of up to ${maxVertices.toLocaleString('en-US')} vertices.`,
      )
    }
    const id = vertexId(vertex, n)
    const first = selected.get(id)
    if (first !== undefined)
      throw new Error(
        `Vertex (${vertex.join(', ')}) appears twice, in rows ${first} and ${vertices.length + 1}.`,
      )
    selected.set(id, vertices.length + 1)
    vertices.push(vertex)
  }

  let model = false
  let hasStatus = false
  let terminated = false
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const line = match[0].trim()
    if (!line || /^(?:c\b|#)/.test(line)) continue
    if (/^(?:s\s+)?(?:UNSAT(?:ISFIABLE)?|UNKNOWN)$/i.test(line)) {
      throw new Error('This solver result has no SAT witness.')
    }
    const status = /^(?:s\s+)?SAT(?:ISFIABLE)?$/i.test(line)
    const marked = /^v(?:\s|$)/.test(line)
    if (status || marked) {
      if (!model && vertices.length) throw new Error('Use either coordinates or a SAT model.')
      model = true
      if (status) {
        if (hasStatus) throw new Error('Import one SAT result at a time.')
        hasStatus = true
        continue
      }
      // Some solvers terminate every marked line, others only the final line.
      terminated = false
    }
    if (!model) {
      try {
        add(parseCoordinates(line, d))
      } catch (error) {
        if (error instanceof Error)
          throw new Error(`Row ${vertices.length + 1}. ${error.message}`, { cause: error })
        throw error
      }
      continue
    }

    const literals = (marked ? line.slice(1) : line).matchAll(/\S+/g)
    for (const [token] of literals) {
      if (terminated) throw new Error('Unexpected data after the SAT terminator 0.')
      const literal = Number(token)
      const id = Math.abs(literal)
      if (!/^-?\d+$/.test(token) || !Number.isSafeInteger(id) || id > maxVariable) {
        throw new Error(`Invalid SAT literal “${token.slice(0, 24)}”.`)
      }
      if (id === 0) {
        terminated = true
        continue
      }
      if (id > count) continue
      if (assigned.has(id)) throw new Error(`The model assigns vertex ${id} twice.`)
      assigned.add(id)
      if (literal > 0) add(vertexFromId(id, n, d))
    }
  }
  if (!vertices.length && !(model && assigned.size && k === 0)) {
    throw new Error(model ? 'The model selects no vertices.' : 'Enter at least one vertex.')
  }
  if (k !== undefined && vertices.length < k) {
    throw new Error(`Found ${vertices.length} vertices. The target requires at least ${k}.`)
  }
  for (const pin of pins) {
    if (!selected.has(vertexId(pin, n)))
      throw new Error(`Missing pinned vertex (${pin.join(', ')}).`)
  }
  const check = verify(vertices, n, d)
  if (check.conflict) {
    const [a, b] = check.conflict
    throw new Error(
      `Rows ${a + 1} and ${b + 1} are adjacent. Check (${vertices[a].join(', ')}) and (${vertices[b].join(', ')}).`,
    )
  }
  if (!check.valid) throw new Error(check.error ?? 'The vertices are not independent.')
  return vertices
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
