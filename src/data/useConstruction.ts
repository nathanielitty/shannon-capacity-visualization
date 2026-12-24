import { useEffect, useState } from 'react'
import { loadBound, type Bound, type WordSet } from './bounds'

// Never show words or a failure belonging to the previous graph.
export function useConstruction(bound: Bound, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ bound: Bound; words?: WordSet }>()
  const checked = loaded?.bound === bound
  useEffect(() => {
    if (!enabled || checked) return
    const controller = new AbortController()
    loadBound(bound, controller.signal).then(
      (words) => {
        if (!controller.signal.aborted) setLoaded({ bound, words })
      },
      () => {
        if (!controller.signal.aborted) setLoaded({ bound })
      },
    )
    return () => controller.abort()
  }, [bound, enabled, checked])
  return { checked, words: checked ? loaded.words : undefined, retry: () => setLoaded(undefined) }
}
