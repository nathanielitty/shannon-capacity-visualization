import { adjacent, verify } from '../math/cycles'
import { vertexFromId, vertexId } from './encoding'
import {
  MAX_SEARCH_NODES,
  MAX_SEARCH_VERTICES,
  validProblem,
  type Problem,
  type Result,
  type Step,
} from './proof'

export { MAX_SEARCH_VERTICES, type Problem, type Result } from './proof'

/** Exact decision search. The budget limits visited nodes, never the certainty of a claim. */
export function solve(problem: Problem, budget = MAX_SEARCH_NODES): Result {
  if (!validProblem(problem)) {
    return {
      status: 'unknown',
      reason: 'Check the graph, target and pinned coordinates.',
      nodes: 0,
    }
  }

  const { n, d, k, pinned = [] } = problem
  const size = n ** d
  const bounds = [1]
  for (let i = 1; i <= d; i++) bounds.push(Math.floor((n * bounds[i - 1]) / 2))
  if (k > bounds[d]) return { status: 'unsat', proof: { kind: 'slices', bounds }, nodes: 0 }

  if (!pinned.length && k <= 1) {
    return { status: 'sat', vertices: k ? [Array(d).fill(0)] : [], nodes: 0 }
  }

  // Checking the pins needs no search or graph-sized adjacency matrix. Their
  // conflict or witness can decide even a power too large for branching.
  if (pinned.length) {
    const check = verify(pinned, n, d)
    if (check.conflict) {
      const [i, j] = check.conflict
      const edge: [number, number] = [vertexId(pinned[i], n), vertexId(pinned[j], n)]
      return { status: 'unsat', proof: { kind: 'conflict', edge }, nodes: 0 }
    }
    if (!check.valid)
      return { status: 'unknown', reason: 'Check the pinned coordinates.', nodes: 0 }
    if (pinned.length >= k) return { status: 'sat', vertices: pinned, nodes: 0 }
  }

  if (size > MAX_SEARCH_VERTICES) {
    return {
      status: 'unknown',
      reason: `Local search supports up to ${MAX_SEARCH_VERTICES} vertices. Try a smaller power.`,
      nodes: 0,
    }
  }

  const ids = Array.from({ length: size }, (_, i) => i + 1)
  const words = ids.map((id) => vertexFromId(id, n, d))
  // Closed neighborhoods indexed by the same one-based IDs as the CNF.
  const blocked = Array.from({ length: size + 1 }, () => new Uint8Array(size + 1))
  for (const u of ids) {
    blocked[u][u] = 1
    for (let v = 1; v < u; v++) {
      if (adjacent(words[u - 1], words[v - 1], n)) blocked[u][v] = blocked[v][u] = 1
    }
  }

  // Translation symmetry lets us include the origin when nothing is pinned.
  const chosen = pinned.length ? pinned.map((v) => vertexId(v, n)) : [1]
  const available = ids.filter((v) => chosen.every((u) => !blocked[u][v]))
  const steps: Step[] = []
  let nodes = 0
  // Limit both search time and certificate size as the graph grows.
  const limit = Math.min(
    Math.floor(budget),
    MAX_SEARCH_NODES,
    Math.floor(120_000_000 / (size * size)),
  )

  function visit(candidates: number[]): Result['status'] {
    if (!(nodes < limit)) return 'unknown'
    nodes++
    const needed = k - chosen.length
    if (!needed) return 'sat'

    // Any independent set can take at most one member of each clique.
    const cover: number[][] = []
    for (const v of candidates) {
      const clique = cover.find((group) => group.every((u) => blocked[v][u]))
      if (clique) clique.push(v)
      else cover.push([v])
      if (cover.length >= needed) break
    }
    if (cover.length < needed) {
      steps.push(cover)
      return 'unsat'
    }

    // Try the vertex that rules out the fewest other candidates first.
    let pivot = candidates[0]
    let best = Infinity
    for (const u of candidates) {
      let cost = 0
      for (const v of candidates) cost += blocked[u][v]
      if (cost < best) {
        best = cost
        pivot = u
      }
    }
    steps.push(pivot)
    chosen.push(pivot)
    const take = visit(candidates.filter((v) => !blocked[pivot][v]))
    if (take !== 'unsat') return take
    chosen.pop()
    return visit(candidates.filter((v) => v !== pivot))
  }

  const status = visit(available)
  if (status === 'sat') return { status, vertices: chosen.map((id) => words[id - 1]), nodes }
  if (status === 'unsat') return { status, proof: { kind: 'tree', steps }, nodes }
  return {
    status,
    reason: 'The search reached its limit before finding a witness or a proof.',
    nodes,
  }
}
