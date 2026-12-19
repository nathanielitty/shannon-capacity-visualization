import { encode } from './encoding'
import type { Problem } from './proof'

export type ExportResult = { cnf: string } | { error: string }

self.onmessage = ({ data }: MessageEvent<Problem>) => {
  const { n, d, k, pinned } = data
  try {
    const { cnf } = encode(n, d, k, pinned)
    self.postMessage({ cnf } satisfies ExportResult)
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Could not create the formula.',
    } satisfies ExportResult)
  }
}
