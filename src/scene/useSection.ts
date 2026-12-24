import { useMemo, useState } from 'react'
import type { WordSet } from '../data/bounds'
import { digits, indexOf } from './geometry'
import { indexLayers } from './layers'
import { sectionGroups } from './sections'
import { sectionAt } from './packing'
import type { Vertex } from '../math/cycles'

const empty = new Map<number, Vertex[]>()

// A section fixes x3 through xd. Keep a single section for Graph and Table,
// including the case where the box being inspected starts in another section.
export function useSection(
  n: number,
  d: number,
  words: WordSet | undefined,
  initialLayer?: number,
) {
  const [layer, setLayer] = useState(initialLayer)
  const [position, setPosition] = useState(0)
  const vertices = words?.vertices
  const layers = useMemo(() => vertices && indexLayers(vertices, n, d), [vertices, n, d])
  const ids = useMemo(
    () => layers && Array.from(layers.groups.keys()).sort((a, b) => a - b),
    [layers],
  )
  const index = layer ?? layers?.first ?? (words?.size ? indexOf(words.at(0).slice(2), n) : 0)
  const fixed = useMemo(() => digits(index, n, Math.max(0, d - 2)), [index, n, d])
  const groups = useMemo(
    () => layers?.groups ?? (words ? sectionGroups(words, n, fixed) : empty),
    [layers, words, n, fixed],
  )
  const section = useMemo(() => (d > 1 ? sectionAt(groups, n, fixed) : null), [groups, n, fixed, d])
  const cube = layers ? index % layers.stride : 0

  function contains(v: Vertex) {
    return (
      groups.get(indexOf(v.slice(2), n))?.some((word) => word[0] === v[0] && word[1] === v[1]) ??
      false
    )
  }
  function step(direction: -1 | 1) {
    if (!words?.size) return
    if (ids) {
      // Manually specified layers may be empty.
      const next =
        direction > 0
          ? (ids.find((id) => id > index) ?? ids[0])
          : (ids.findLast((id) => id < index) ?? ids.at(-1))
      setLayer(next)
      return
    }
    // Walk large products in file order. At most n² words occupy one layer.
    let i = position
    for (let k = 0; k <= n * n; k++) {
      i = (i + direction + words.size) % words.size
      const next = indexOf(words.at(i).slice(2), n)
      if (next !== index) {
        setPosition(i)
        setLayer(next)
        break
      }
    }
  }
  return {
    layers,
    groups,
    section,
    index,
    fixed,
    cube,
    step,
    setLayer,
    setPosition,
    contains,
    canStep: ids ? ids.length > 1 || (ids.length === 1 && index !== ids[0]) : !!words?.size,
  }
}
