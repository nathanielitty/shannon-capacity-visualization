import { describe, expect, it } from 'vitest'
import { solve, type Problem, type Result } from './solve'
import { validProblem, verifyResult } from './proof'

describe('bounded independent set decision', () => {
  it('finds witnesses and proves the adjacent-slice upper bounds', () => {
    for (const [n, d, k] of [
      [5, 1, 2],
      [5, 2, 5],
      [7, 2, 10],
    ]) {
      const problem = { n, d, k }
      const witness = solve(problem)
      expect(witness.status).toBe('sat')
      expect(verifyResult(problem, witness)).toBe(true)
      const larger = { ...problem, k: k + 1 }
      expect(verifyResult(larger, witness)).toBe(false)
      const bound = solve(larger)
      expect(bound).toMatchObject({ status: 'unsat', proof: { kind: 'slices' } })
      expect(verifyResult(larger, bound)).toBe(true)
      expect(verifyResult(problem, bound)).toBe(false)
    }
  })

  it('checks contradictory pins even when they already meet the target', () => {
    const problem = {
      n: 7,
      d: 2,
      k: 1,
      pinned: [
        [0, 0],
        [6, 1],
      ],
    }
    const result = solve(problem)
    expect(result).toMatchObject({ status: 'unsat', proof: { kind: 'conflict' } })
    expect(verifyResult(problem, result)).toBe(true)
    expect(
      verifyResult(
        {
          ...problem,
          pinned: [
            [0, 0],
            [6, 2],
          ],
        },
        result,
      ),
    ).toBe(false)
  })

  it('checks pins without allocating a search graph above the search limit', () => {
    const problem = {
      n: 7,
      d: 5,
      k: 2,
      pinned: [
        [0, 0, 0, 0, 0],
        [2, 0, 0, 0, 0],
      ],
    }
    const witness = solve(problem, 0)
    expect(witness).toMatchObject({ status: 'sat', nodes: 0 })
    expect(verifyResult(problem, witness)).toBe(true)
    expect(solve({ ...problem, k: 3 }).status).toBe('unknown')

    const impossible = {
      ...problem,
      pinned: [
        [0, 0, 0, 0, 0],
        [6, 1, 0, 6, 0],
      ],
    }
    const proof = solve(impossible, 0)
    expect(proof).toMatchObject({ status: 'unsat', proof: { kind: 'conflict' }, nodes: 0 })
    expect(verifyResult(impossible, proof)).toBe(true)
    expect(verifyResult(problem, proof)).toBe(false)
  })

  it('replays a serialized search proof and rejects incomplete proofs', () => {
    // Two words in the same row prevent extending this pair to five.
    const problem = {
      n: 5,
      d: 2,
      k: 5,
      pinned: [
        [0, 0],
        [2, 0],
      ],
    }
    const result: Result = JSON.parse(JSON.stringify(solve(problem)))
    if (result.status !== 'unsat' || result.proof.kind !== 'tree') {
      throw new Error('Expected a branch proof')
    }
    expect(verifyResult(problem, result)).toBe(true)
    expect(verifyResult({ ...problem, pinned: [] }, result)).toBe(false)
    expect(verifyResult({ ...problem, k: 4 }, result)).toBe(false)
    expect(verifyResult(problem, { ...result, nodes: 0 })).toBe(false)
    result.proof.steps.pop()
    result.nodes--
    expect(verifyResult(problem, result)).toBe(false)
  })

  it('requires an exact partition, valid branch choices and full proof consumption', () => {
    const problem = { n: 7, d: 1, k: 4 }
    // Translate one choice to ID 1. The remaining candidates are 3, 4, 5, 6.
    const proof = (steps: (number | number[][])[]): Result => ({
      status: 'unsat',
      nodes: steps.length,
      proof: { kind: 'tree', steps },
    })
    const cover = [
      [3, 4],
      [5, 6],
    ]
    expect(verifyResult(problem, proof([cover]))).toBe(true)
    expect(
      verifyResult(
        problem,
        proof([
          [
            [3, 4],
            [5, 5],
          ],
        ]),
      ),
    ).toBe(false)
    expect(verifyResult(problem, proof([[[3, 4], [6]]]))).toBe(false)
    expect(verifyResult(problem, proof([cover, []]))).toBe(false)
    expect(verifyResult(problem, proof([1, [], cover]))).toBe(false)
    expect(verifyResult(problem, proof([3, [[5, 6]], [[4, 5], [6]]]))).toBe(true)
    expect(verifyResult(problem, proof([3, [[5, 6]], [[4], [6]]]))).toBe(false)
  })

  it('fails closed on malformed problem and witness data', () => {
    const missing = null as unknown as Problem
    expect(validProblem(missing)).toBe(false)
    expect(solve(missing).status).toBe('unknown')
    const problem = { n: 5, d: 1, k: 1 }
    for (const vertices of [null, { length: 1, 0: [0] }, [[0], [0]], [[0], [4]], [[5]]]) {
      const result = { status: 'sat', vertices, nodes: 0 } as Result
      expect(verifyResult(problem, result)).toBe(false)
    }
  })

  it('rejects a false clique, an invalid bound, and a witness missing a pin', () => {
    const problem = { n: 7, d: 1, k: 3 }
    const forgery: Result = {
      status: 'unsat',
      nodes: 1,
      proof: { kind: 'tree', steps: [[[3, 4, 5, 6]]] },
    }
    expect(verifyResult(problem, forgery)).toBe(false)
    expect(verifyResult(problem, { ...forgery, proof: { kind: 'slices', bounds: [1, 2] } })).toBe(
      false,
    )
    expect(
      verifyResult(
        { ...problem, pinned: [[1]] },
        {
          status: 'sat',
          nodes: 0,
          vertices: [[0], [2], [4]],
        },
      ),
    ).toBe(false)
  })

  it('does not turn a budget, input or graph limit into a proof', () => {
    const cases: [Problem, number?][] = [
      [{ n: 5, d: 2, k: 5 }, 1],
      [{ n: 7, d: 7, k: 3756 }],
      [
        {
          n: 5,
          d: 2,
          k: 1,
          pinned: [
            [0, 0],
            [0, 0],
          ],
        },
      ],
      [{ n: 5, d: 2, k: 1, pinned: [[5, 0]] }],
    ]
    for (const [problem, budget] of cases) {
      const result = solve(problem, budget)
      expect(result.status).toBe('unknown')
      expect(verifyResult(problem, result)).toBe(false)
    }
  })

  it('agrees with enumeration for every set of pins on C₅', () => {
    const masks = Array.from({ length: 32 }, (_, i) => i)
    const independent = masks.filter((m) => !(m & ((m << 1) | (m >> 4))))
    for (const mask of masks) {
      const pinned = [0, 1, 2, 3, 4].filter((i) => mask & (1 << i)).map((i) => [i])
      for (let k = 0; k <= 3; k++) {
        const possible = independent.some(
          (m) => (m & mask) === mask && m.toString(2).split('1').length - 1 >= k,
        )
        const problem = { n: 5, d: 1, k, pinned }
        const result = solve(problem)
        expect(result.status).toBe(possible ? 'sat' : 'unsat')
        expect(verifyResult(problem, result)).toBe(true)
      }
    }
  })
})
