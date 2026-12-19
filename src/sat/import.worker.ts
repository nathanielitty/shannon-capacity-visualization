import type { Vertex } from '../math/cycles'
import { MAX_IMPORT_BYTES, parseWitness } from './encoding'

export type ImportRequest = { n: number; d: number; source: File | string }
export type ImportResult = { vertices: Vertex[] } | { error: string }

self.onmessage = async ({ data }: MessageEvent<ImportRequest>) => {
  const { n, d, source } = data
  try {
    if (typeof source !== 'string' && source.size > MAX_IMPORT_BYTES) {
      throw new Error('Choose a file of 8 MiB or less.')
    }
    const text = typeof source === 'string' ? source : await source.text()
    self.postMessage({ vertices: parseWitness(text, n, d) } satisfies ImportResult)
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Could not read the construction.',
    } satisfies ImportResult)
  }
}
