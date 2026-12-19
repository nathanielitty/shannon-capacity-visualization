import type { Construction } from './catalog'
import type { Loaded } from './catalog.worker'
import { verify, type Vertex } from '../math/cycles'

// Check small embedded sets directly. Fetch and verify other sets off the UI thread.
export function verifiedVertices(c: Construction, signal: AbortSignal): Promise<Vertex[]> {
  if (signal.aborted) return Promise.reject(signal.reason)
  if (c.vertices) {
    return c.vertices.length === c.size && verify(c.vertices, c.n, c.d).valid
      ? Promise.resolve(c.vertices)
      : Promise.reject(new Error('The embedded construction failed verification.'))
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./catalog.worker.ts', import.meta.url), { type: 'module' })
    const abort = () => {
      worker.terminate()
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    function finish() {
      signal.removeEventListener('abort', abort)
      worker.terminate()
    }
    worker.onerror = (event) => {
      finish()
      reject(event.error ?? new Error('The construction checker failed to start.'))
    }
    worker.onmessageerror = () => {
      finish()
      reject(new Error('Could not read the checked construction.'))
    }
    worker.onmessage = ({ data }: MessageEvent<Loaded>) => {
      finish()
      if ('error' in data) reject(new Error(data.error))
      else resolve(data.vertices)
    }
    try {
      worker.postMessage({
        id: c.id,
        base: new URL(import.meta.env.BASE_URL, document.baseURI).href,
      })
    } catch (error) {
      finish()
      reject(error)
    }
  })
}
