import { witnessFiles, loadVertices } from './catalog'
import { verify, type Vertex } from '../math/cycles'

export type Loaded = { vertices: Vertex[] } | { error: string }
self.onmessage = async ({ data }: MessageEvent<{ id: string; base: string }>) => {
  try {
    const c = witnessFiles.find((entry) => entry.id === data.id)
    if (!c) throw new Error('Unknown example')
    const vertices = await loadVertices(c, data.base)
    if (vertices.length !== c.size || !verify(vertices, c.n, c.d).valid)
      throw new Error('Invalid witness')
    self.postMessage({ vertices } satisfies Loaded)
  } catch {
    self.postMessage({
      error: 'The construction could not be loaded and verified.',
    } satisfies Loaded)
  }
}
