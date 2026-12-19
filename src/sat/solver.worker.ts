import type { Vertex } from '../math/cycles'
import { parseWitness } from './encoding'
import { validProblem, verifyResult, type Problem, type Result } from './proof'
import { solve } from './solve'

export type CheckRequest = { problem: Problem; file?: File; candidate?: Vertex[] }
export type CheckedResult = { problem: Problem; result: Result }
export type CheckResponse = CheckedResult | { error: string }

async function readFile(file: File, current: Problem): Promise<CheckedResult> {
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose a file under 12 MiB.')
  const text = await file.text()
  if (text.trimStart().startsWith('{')) {
    const { problem, result }: CheckedResult = JSON.parse(text)
    if (
      !problem ||
      !result ||
      !validProblem(problem) ||
      problem.k < 1 ||
      problem.n < 5 ||
      problem.n > 15 ||
      problem.d > 10
    ) {
      throw new Error('Choose a JSON witness or proof saved by SAT Lab.')
    }
    return { problem, result }
  }

  const { n, d, k, pinned } = current
  if (!Number.isSafeInteger(k) || k < 1) {
    throw new Error('Enter a positive target before loading a witness.')
  }
  const vertices = parseWitness(text, n, d, k, pinned)
  return { problem: current, result: { status: 'sat', vertices, nodes: 0 } }
}

self.onmessage = async ({ data }: MessageEvent<CheckRequest>) => {
  try {
    const { problem, candidate, file } = data
    const checked: CheckedResult = file
      ? await readFile(file, problem)
      : {
          problem,
          result: candidate ? { status: 'sat', vertices: candidate, nodes: 0 } : solve(problem),
        }
    const undecided = !file && checked.result.status === 'unknown'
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
