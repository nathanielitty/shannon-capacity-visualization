import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalog } from './catalog'
import { verifiedVertices } from './verified'

const embedded = catalog.find((c) => c.id === '7-3')!
const remote = catalog.find((c) => c.id === '7-10')!

afterEach(() => vi.unstubAllGlobals())

function mockWorker() {
  const terminate = vi.fn()
  const postMessage = vi.fn()
  const WorkerMock = class {
    terminate = terminate
    postMessage = postMessage
  }
  vi.stubGlobal('Worker', WorkerMock)
  vi.stubGlobal('document', { baseURI: 'https://example.com/project/?graph=7-10#sat' })
  return { terminate, postMessage }
}

describe('catalog verification', () => {
  it('resolves verified inline data and rejects a malformed inline set', async () => {
    const { signal } = new AbortController()
    expect(await verifiedVertices(embedded, signal)).toBe(embedded.vertices)
    const invalid = {
      ...embedded,
      size: 2,
      vertices: [
        [0, 0, 0],
        [6, 6, 6],
      ],
    }
    await expect(verifiedVertices(invalid, signal)).rejects.toThrow(/verification/)
  })

  it('rejects requests aborted before an embedded or remote load', async () => {
    const signal = AbortSignal.abort(new Error('Cancelled'))
    for (const entry of [embedded, remote]) {
      await expect(verifiedVertices(entry, signal)).rejects.toBe(signal.reason)
    }
  })

  it('stops a pending worker on abort', async () => {
    const { terminate, postMessage } = mockWorker()
    const control = new AbortController()
    const request = verifiedVertices(remote, control.signal)
    expect(postMessage).toHaveBeenCalledWith({
      id: remote.id,
      base: new URL(import.meta.env.BASE_URL, document.baseURI).href,
    })
    control.abort()
    await expect(request).rejects.toBe(control.signal.reason)
    expect(terminate).toHaveBeenCalledOnce()
  })

  it('cleans up the worker and abort listener if dispatch fails', async () => {
    const { terminate, postMessage } = mockWorker()
    postMessage.mockImplementation(() => {
      throw new Error('Dispatch failed')
    })
    const control = new AbortController()
    await expect(verifiedVertices(remote, control.signal)).rejects.toThrow('Dispatch failed')
    control.abort()
    expect(terminate).toHaveBeenCalledOnce()
  })
})
