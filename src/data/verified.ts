import type { Construction } from './catalog'
import type { Loaded } from './catalog.worker'
import { verify, type Vertex } from '../math/cycles'

// Keep the initial view synchronous. Parse and verify large sets off the UI thread.
export function verifiedVertices(c: Construction, signal: AbortSignal): Promise<Vertex[]> {
  if (c.vertices && c.vertices.length === c.size && verify(c.vertices, c.n, c.d).valid) {
    return Promise.resolve(c.vertices)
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
      reject(event.error)
    }
    worker.onmessage = ({ data }: MessageEvent<Loaded>) => {
      finish()
      if ('error' in data) reject(new Error(data.error))
      else resolve(data.vertices)
    }
    worker.postMessage({ id: c.id, base: new URL(import.meta.env.BASE_URL, document.baseURI).href })
  })
}
