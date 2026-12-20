import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react'
import type { WordSet } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { digits, indexOf } from '../scene/geometry'
import { indexLayers } from '../scene/layers'
import { sectionGroups } from '../scene/sections'
import PaperGraph from '../scene/PaperGraph'
import Packing from '../scene/Packing'
import Cycle from '../scene/Cycle'
import { vertexLabel } from './Controls'

interface Props {
  n: number
  d: number
  words: WordSet
}

export default function Preview({ n, d, words }: Props) {
  const [table, setTable] = useState(false)
  const [selected, select] = useState<Vertex>()
  const layers = useMemo(
    () => (words.vertices && d > 2 ? indexLayers(words.vertices, n, d) : undefined),
    [words, n, d],
  )
  const ids = useMemo(
    () => layers && Array.from(layers.groups.keys()).sort((a, b) => a - b),
    [layers],
  )
  const [fixed, setFixed] = useState(() =>
    layers ? digits(layers.first, n, d - 2) : words.at(0).slice(2),
  )
  const [position, setPosition] = useState(0)
  const groups = useMemo(
    () => layers?.groups ?? sectionGroups(words, n, fixed),
    [words, n, fixed, layers],
  )
  const layer = indexOf(fixed, n)
  const details = new URLSearchParams({ graph: n + '-' + d })
  if (table) details.set('view', 'table')
  if (d > 2 && layer !== layers?.first) details.set('layer', String(layer))
  const members = groups.get(layer) ?? []
  const inSet =
    selected &&
    groups
      .get(indexOf(selected.slice(2), n))
      ?.some((v) => v[0] === selected[0] && v[1] === selected[1])
  function step(direction: number) {
    select(undefined)
    const current = indexOf(fixed, n)
    if (ids) {
      const next = (ids.indexOf(current) + direction + ids.length) % ids.length
      setFixed(digits(ids[next], n, d - 2))
      return
    }
    // For large products walk in file order. No layer can contain more
    // than n² distinct words, so a different layer is always close.
    let i = position
    for (let k = 0; k < n * n + 1; k++) {
      i = (i + direction + words.size) % words.size
      const suffix = words.at(i).slice(2)
      if (indexOf(suffix, n) !== current) {
        setPosition(i)
        setFixed(suffix)
        break
      }
    }
  }
  return (
    <section className="illustration" aria-label="Independent set figure">
      <div className="figure-tools">
        <div role="group" aria-label="View" className="segmented">
          <button
            aria-pressed={!table}
            onClick={() => {
              if (table && selected && d > 2 && inSet) setFixed(selected.slice(2))
              setTable(false)
            }}
          >
            Graph
          </button>
          <button
            aria-pressed={table}
            onClick={() => {
              if (!inSet) select(undefined)
              setTable(true)
            }}
          >
            Table
          </button>
        </div>
        {words.vertices && (
          <a
            aria-label="Open in Explorer"
            title="Open in Explorer"
            href={'?' + details.toString() + '#explorer'}
          >
            <Maximize />
          </a>
        )}
      </div>
      <div className="preview">
        {d === 1 ? (
          <Cycle n={n} vertices={members} selected={selected} select={select} table={table} />
        ) : table ? (
          <Packing n={n} groups={groups} fixed={fixed} selected={selected} select={select} />
        ) : (
          <PaperGraph
            compact
            n={n}
            groups={groups}
            fixed={fixed}
            selected={selected}
            select={select}
            showEdges
          />
        )}
      </div>
      <div className="figure-caption">
        {d > 2 && (
          <div className="layer-stepper">
            <button
              className="icon-btn"
              aria-label="Previous occupied layer"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              Layer {fixed.length === 1 ? fixed[0] : vertexLabel(fixed)}
            </span>
            <button className="icon-btn" aria-label="Next occupied layer" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
        <output>
          {selected ? (
            <>
              {vertexLabel(selected)} · {inSet ? 'in set' : 'outside set'}
            </>
          ) : table ? (
            d === 1 ? (
              'Two cells per interval'
            ) : d === 2 ? (
              'Four cells per square'
            ) : (
              'Italic numbers start in other layers'
            )
          ) : (
            <>
              <i className="dot filled" />
              {members.length} {members.length === 1 ? 'word' : 'words'}
              {d > 2 ? ' in layer' : ' in set'}
            </>
          )}
        </output>
      </div>
    </section>
  )
}
