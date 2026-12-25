import { readFile } from 'node:fs/promises'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { CheckRequest, CheckResponse } from './solver.worker'

const worker = {
  onmessage: undefined as ((event: MessageEvent<CheckRequest>) => Promise<void>) | undefined,
  postMessage: vi.fn<(response: CheckResponse) => void>(),
}
const fetchCatalog = vi.fn<typeof fetch>()
const problem = { n: 7, d: 4, k: 108 }

beforeAll(async () => {
  vi.stubGlobal('self', worker)
  vi.stubGlobal('fetch', fetchCatalog)
  await import('./solver.worker')
})
afterEach(() => {
  fetchCatalog.mockReset()
})
afterAll(() => vi.unstubAllGlobals())

async function send(request: CheckRequest): Promise<CheckResponse> {
  worker.postMessage.mockClear()
  await worker.onmessage!(new MessageEvent('message', { data: request }))
  expect(worker.postMessage).toHaveBeenCalledOnce()
  return worker.postMessage.mock.calls[0][0]
}

function upload(saved: unknown) {
  const file = new File([JSON.stringify(saved)], 'certificate.json')
  return send({ mode: 'file', problem, file })
}

describe('decision worker', () => {
  it('verifies the exact supplied set without fetching or searching', async () => {
    const small = { ...problem, k: 2 }
    const candidate = [
      [0, 0, 0, 0],
      [2, 0, 0, 0],
    ]
    const checked = await send({ mode: 'verify', problem: small, candidate })
    expect(checked).toMatchObject({
      method: 'construction',
      result: { status: 'sat', nodes: 0, vertices: candidate },
    })
    expect(
      await send({ mode: 'verify', problem: small, candidate: [candidate[0], candidate[0]] }),
    ).toHaveProperty('error')
    expect(
      await send({ mode: 'verify', problem: small, candidate: [[7, 0, 0, 0], candidate[1]] }),
    ).toHaveProperty('error')
    expect(fetchCatalog).not.toHaveBeenCalled()
  })

  it('checks translated witnesses and distinguishes a maximal set from a maximum', async () => {
    const data = await readFile('public/constructions/7-4.txt', 'utf8')
    const candidate = data
      .trim()
      .split('\n')
      .map((row) => row.split(' ').map(Number))
    const origin = [0, 0, 0, 0]
    expect(candidate).not.toContainEqual(origin)
    const shifted = await send({
      mode: 'verify',
      problem: { ...problem, pinned: [origin] },
      candidate,
    })
    expect(shifted).toMatchObject({
      method: 'translated',
      result: { status: 'sat', vertices: expect.arrayContaining([origin]) },
    })
    expect(await upload(shifted)).toEqual({ ...shifted, method: 'file' })
    const adjacent = { ...problem, pinned: [origin, [0, 0, 0, 1]] }
    expect(await send({ mode: 'verify', problem: adjacent, candidate })).toHaveProperty('error')
    expect(await send({ mode: 'search', problem: adjacent })).toMatchObject({
      method: 'direct',
      result: { status: 'unsat', proof: { kind: 'conflict' } },
    })

    const larger = { ...problem, k: 109 }
    const proof = await send({ mode: 'search', problem: { ...larger, pinned: candidate } })
    expect(proof).toMatchObject({
      method: 'search',
      result: { status: 'unsat', proof: { kind: 'tree' } },
    })
    expect(await upload(proof)).toEqual({ ...proof, method: 'file' })
    expect(await send({ mode: 'search', problem: larger })).toMatchObject({
      result: { status: 'unknown' },
    })
  })

  it('searches without a catalog lookup and distinguishes shortcuts from branching', async () => {
    const target = { n: 5, d: 2, k: 5 }
    const found = await send({ mode: 'search', problem: target })
    expect(found).toMatchObject({ method: 'search', result: { status: 'sat' } })
    expect(await send({ mode: 'search', problem: { ...target, k: 6 } })).toMatchObject({
      method: 'direct',
      result: { status: 'unsat', nodes: 0, proof: { kind: 'slices' } },
    })
    const pinned = [[2, 1, 4, 3]]
    expect(await send({ mode: 'search', problem: { ...problem, k: 1, pinned } })).toMatchObject({
      method: 'direct',
      result: { status: 'sat', vertices: pinned },
    })
    expect(fetchCatalog).not.toHaveBeenCalled()
  })

  it('checks the actual saved problem and drops unrelated metadata', async () => {
    const saved = { n: 5, d: 1, k: 2, pinned: [[2]] }
    const result = { status: 'sat', nodes: 0, vertices: [[0], [2]] }
    expect(
      await upload({
        method: 'search',
        problem: { ...saved, note: 'extra' },
        result: { ...result, note: 'extra' },
      }),
    ).toEqual({ method: 'file', problem: saved, result })
    expect(await upload({ problem: { ...saved, pinned: [[1]] }, result })).toHaveProperty('error')
    expect(
      await upload({ problem: saved, result: { status: 'unknown', nodes: 0 } }),
    ).toHaveProperty('error')
    expect(
      await upload({
        problem: saved,
        result: { status: 'unsat', nodes: 0, proof: { kind: 'slices', bounds: [1, 1] } },
      }),
    ).toHaveProperty('error')
    expect(fetchCatalog).not.toHaveBeenCalled()
  })

  it('round-trips all three proof formats without fetching external data', async () => {
    const cases = [
      { n: 5, d: 2, k: 6 },
      {
        n: 7,
        d: 4,
        k: 1,
        pinned: [
          [0, 0, 0, 0],
          [6, 6, 6, 6],
        ],
      },
      {
        n: 5,
        d: 2,
        k: 5,
        pinned: [
          [0, 0],
          [2, 0],
        ],
      },
    ]
    for (const problem of cases) {
      const checked = await send({ mode: 'search', problem })
      expect(checked).toMatchObject({ result: { status: 'unsat' } })
      expect(await upload(checked)).toEqual({ ...checked, method: 'file' })
    }
    expect(fetchCatalog).not.toHaveBeenCalled()
  })

  it('bounds JSON witnesses and pins before checking independence', async () => {
    const large = { n: 15, d: 10, k: 1 }
    const vertices = Array(10_001).fill(Array(10).fill(0))
    const result = { status: 'sat', nodes: 0, vertices }
    expect(await upload({ problem: large, result })).toMatchObject({
      error: expect.stringContaining('10,000'),
    })
    expect(
      await upload({
        problem: { ...large, pinned: vertices },
        result: { ...result, vertices: [] },
      }),
    ).toMatchObject({ error: expect.stringContaining('10,000') })
  })
})
