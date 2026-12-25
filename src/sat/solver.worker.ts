import type { Vertex } from '../math/cycles'
import { maxImportVertices, parseWitness, vertexId } from './encoding'
import { verifyResult, type Problem, type Result } from './proof'
import { MAX_SEARCH_VERTICES, solve } from './solve'

export type CheckRequest = { problem: Problem } & (
  { mode: 'verify'; candidate: Vertex[] } | { mode: 'search' } | { mode: 'file'; file: File }
)
export type CheckedResult = { problem: Problem; result: Result }
// The method describes this run. Never save it in a certificate or accept it from a file.
export type CheckOutcome = CheckedResult & {
  method: 'construction' | 'translated' | 'search' | 'direct' | 'file'
}
export type CheckResponse = CheckOutcome | { error: string }

function readSaved(text: string): CheckedResult {
  const { problem, result }: CheckedResult = JSON.parse(text)
  const invalid = new Error('Choose a saved JSON witness or proof.')
  if (!problem || !result) throw invalid
  const { n, d, k, pinned } = problem
  if (k < 1 || n < 5 || n > 15 || d > 10) throw invalid

  // Apply the text import limits before checking pins or comparing pairs.
  const limit = maxImportVertices(n, d)
  if (
    (pinned && pinned.length > limit) ||
    (result.status === 'sat' && result.vertices?.length > limit)
  ) {
    throw new Error(
      `This graph supports imports of up to ${limit.toLocaleString('en-US')} vertices.`,
    )
  }

  // Pass only certificate fields to the checker and back across the worker
  // boundary. Uploaded metadata cannot label a replay as a new search.
  const saved = { n, d, k, pinned }
  const { status, nodes } = result
  if (status === 'sat') {
    return { problem: saved, result: { status, nodes, vertices: result.vertices } }
  }
  if (status === 'unsat' && result.proof) {
    const proof = result.proof
    const { kind } = proof
    if (kind === 'slices')
      return { problem: saved, result: { status, nodes, proof: { kind, bounds: proof.bounds } } }
    if (kind === 'conflict')
      return { problem: saved, result: { status, nodes, proof: { kind, edge: proof.edge } } }
    if (kind === 'tree')
      return { problem: saved, result: { status, nodes, proof: { kind, steps: proof.steps } } }
  }
  throw invalid
}

async function readFile(file: File, current: Problem): Promise<CheckedResult> {
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose a file under 12 MiB.')
  const text = await file.text()
  if (text.trimStart().startsWith('{')) return readSaved(text)

  const { n, d, k, pinned } = current
  if (!Number.isSafeInteger(k) || k < 1) {
    throw new Error('Enter a positive target before loading a witness.')
  }
  const vertices = parseWitness(text, n, d, k, pinned)
  return { problem: current, result: { status: 'sat', vertices, nodes: 0 } }
}

// Translation modulo n preserves adjacency. Try each alignment of the first
// pin to a known word. Verification never falls through to a fresh search.
function withPins(candidate: Vertex[], { n, d, pinned = [] }: Problem) {
  if (!pinned.length) return candidate
  const ids = new Set(candidate.map((v) => vertexId(v, n)))
  if (pinned.every((v) => ids.has(vertexId(v, n)))) return candidate
  if (n ** d > MAX_SEARCH_VERTICES || pinned.length > candidate.length) return
  for (const word of candidate) {
    const delta = word.map((x, i) => (pinned[0][i] - x + n) % n)
    if (
      pinned.every((v) =>
        ids.has(
          vertexId(
            v.map((x, i) => (x - delta[i] + n) % n),
            n,
          ),
        ),
      )
    ) {
      return candidate.map((v) => v.map((x, i) => (x + delta[i]) % n))
    }
  }
}

async function decide(request: CheckRequest): Promise<CheckOutcome> {
  const { problem } = request
  switch (request.mode) {
    case 'file':
      return { ...(await readFile(request.file, problem)), method: 'file' }
    case 'verify': {
      const vertices = withPins(request.candidate, problem)
      if (!vertices) {
        throw new Error(
          problem.n ** problem.d > MAX_SEARCH_VERTICES
            ? 'The set does not contain every pin.'
            : 'Neither this set nor its translations include every pin. Try a search with these pins.',
        )
      }
      return {
        problem,
        method: vertices === request.candidate ? 'construction' : 'translated',
        result: { status: 'sat', vertices, nodes: 0 },
      }
    }
    case 'search': {
      const result = solve(problem)
      return { problem, result, method: result.nodes ? 'search' : 'direct' }
    }
  }
}

self.onmessage = async ({ data }: MessageEvent<CheckRequest>) => {
  try {
    const checked = await decide(data)
    const undecided = data.mode === 'search' && checked.result.status === 'unknown'
    if (!undecided && !verifyResult(checked.problem, checked.result)) {
      throw new Error('The result failed the independent check.')
    }
    self.postMessage(checked)
  } catch (err) {
    self.postMessage({
      error:
        err instanceof Error && !(err instanceof SyntaxError)
          ? err.message
          : 'Could not read this result file.',
    } satisfies CheckResponse)
  }
}
