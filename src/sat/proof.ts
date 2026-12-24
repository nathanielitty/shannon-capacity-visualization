import { adjacent, verify, type Vertex } from '../math/cycles'
import { estimate, vertexFromId, vertexId } from './encoding'

export type Problem = { n: number; d: number; k: number; pinned?: Vertex[] }

// A tree is in preorder. A vertex ID branches on including it, then excluding it.
// A leaf partitions all remaining candidates into cliques, giving an upper bound.
export type Step = number | number[][]
export type Proof =
  | { kind: 'slices'; bounds: number[] }
  | { kind: 'conflict'; edge: [number, number] }
  | { kind: 'tree'; steps: Step[] }

export type Result = { nodes: number } & (
  | { status: 'sat'; vertices: Vertex[] }
  | { status: 'unsat'; proof: Proof }
  | { status: 'unknown'; reason: string }
)

export const MAX_SEARCH_VERTICES = 7 ** 4
export const MAX_SEARCH_NODES = 20_000

// Bound quadratic work in both the search and proof replay.
export function searchNodeLimit(order: number) {
  return Math.min(MAX_SEARCH_NODES, Math.floor(120_000_000 / order ** 2))
}

export function validProblem(problem: Problem): boolean {
  try {
    if (!problem || typeof problem !== 'object' || Array.isArray(problem)) return false
    const { n, d, k, pinned } = problem
    // Share the CNF input rules, independently of its download size limit.
    estimate(n, d, k, pinned)
    return true
  } catch {
    return false
  }
}

/** Check an exported result against the requested problem, without running the solver. */
export function verifyResult(problem: Problem, result: Result): boolean {
  try {
    if (!validProblem(problem) || !Number.isSafeInteger(result.nodes) || result.nodes < 0)
      return false
    const { n, d, k, pinned = [] } = problem
    if (result.status === 'sat') {
      if (
        !Array.isArray(result.vertices) ||
        result.vertices.length < Math.max(k, pinned.length) ||
        result.vertices.length > n ** d ||
        !verify(result.vertices, n, d).valid
      )
        return false
      if (!pinned.length) return true
      const ids = new Set(result.vertices.map((v) => vertexId(v, n)))
      return pinned.every((v) => ids.has(vertexId(v, n)))
    }
    if (result.status !== 'unsat') return false

    const { proof } = result
    switch (proof.kind) {
      case 'conflict': {
        if (!Array.isArray(proof.edge) || proof.edge.length !== 2) return false
        const [i, j] = proof.edge
        const a = pinned.find((v) => vertexId(v, n) === i)
        const b = pinned.find((v) => vertexId(v, n) === j)
        return !!a && !!b && i !== j && adjacent(a, b, n)
      }
      case 'slices': {
        // Adjacent slices project injectively to an independent set one
        // dimension down. Summing over cyclic pairs counts each word twice.
        const { bounds } = proof
        if (!Array.isArray(bounds) || bounds.length !== d + 1 || bounds[0] !== 1) return false
        for (let i = 1; i <= d; i++) {
          if (bounds[i] !== Math.floor((n * bounds[i - 1]) / 2)) return false
        }
        return bounds[d] < k
      }
      case 'tree':
        // A completed search logs one branch or leaf per visited node.
        return result.nodes === proof.steps.length && replay(problem, proof.steps)
      default:
        return false
    }
  } catch {
    // A malformed or incomplete certificate never proves the claim.
    return false
  }
}

function replay({ n, d, k, pinned = [] }: Problem, steps: Step[]): boolean {
  if (
    n ** d > MAX_SEARCH_VERTICES ||
    !Array.isArray(steps) ||
    steps.length > searchNodeLimit(n ** d) ||
    k === 0 ||
    !verify(pinned, n, d).valid
  )
    return false
  const words = Array.from({ length: n ** d }, (_, i) => vertexFromId(i + 1, n, d))
  // Without pins, translate one member of any nonempty solution to the origin.
  const anchors = pinned.length ? pinned : [words[0]]
  const available = words
    .map((_, i) => i + 1)
    .filter((id) => anchors.every((v) => vertexId(v, n) !== id && !adjacent(v, words[id - 1], n)))
  const edge = (a: number, b: number) => adjacent(words[a - 1], words[b - 1], n)

  let cursor = 0
  function check(candidates: number[], needed: number): boolean {
    if (needed <= 0) return false
    const step = steps[cursor++]
    if (typeof step === 'number') {
      if (!candidates.includes(step)) return false
      const rest = candidates.filter((v) => v !== step)
      return (
        check(
          rest.filter((v) => !edge(v, step)),
          needed - 1,
        ) && check(rest, needed)
      )
    }
    if (!Array.isArray(step) || step.length >= needed) return false
    const remaining = new Set(candidates)
    for (const clique of step) {
      if (!Array.isArray(clique) || !clique.length) return false
      for (let i = 0; i < clique.length; i++) {
        if (!remaining.delete(clique[i])) return false
        for (let j = 0; j < i; j++) {
          if (!edge(clique[i], clique[j])) return false
        }
      }
    }
    return !remaining.size
  }
  return check(available, k - anchors.length) && cursor === steps.length
}
