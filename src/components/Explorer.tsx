import { useEffect, useMemo, useState } from 'react'
import { Maximize, Minimize, X } from 'lucide-react'
import { adjacent, type Vertex } from '../math/cycles'
import { boundFor } from '../data/bounds'
import { digits, indexOf } from '../scene/geometry'
import { indexLayers } from '../scene/layers'
import Coordinates from '../scene/Coordinates'
import Cycle from '../scene/Cycle'
import PaperGraph from '../scene/PaperGraph'
import Packing from '../scene/Packing'
import VertexList from './VertexList'
import Controls, { Parameters, vertexLabel, type ExplorerProps } from './Controls'
import { count, Power } from './common'

const layouts = ['Graph', 'Table'] as const
type Layout = (typeof layouts)[number]

export default function Explorer(props: ExplorerProps) {
  const { n, d, vertices, onEdit } = props
  const [view, setView] = useState<Layout>(props.initialTable ? 'Table' : 'Graph')
  const [full, setFull] = useState(false)
  const [list, setList] = useState(false)
  const [showEdges, setShowEdges] = useState(true)
  const [sliceIndex, setSliceIndex] = useState<number | undefined>(props.initialLayer)
  // The inspected word can originate in a different layer to the displayed box.
  const [current, select] = useState<Vertex>()
  const total = n ** d
  const edges = BigInt(total) * BigInt((3 ** d - 1) / 2)
  const { parts } = boundFor(n, d)
  const source = !props.custom && vertices.length && parts.length === 1 ? parts[0] : undefined
  const layers = useMemo(() => indexLayers(vertices, n, d), [vertices, n, d])
  const index = sliceIndex ?? layers.first
  const cube = index % layers.stride
  const slice = useMemo(() => digits(index, n, Math.max(d - 2, 0)), [n, d, index])
  const members = useMemo(() => new Set(vertices.map((v) => indexOf(v, n))), [vertices, n])
  const selected = current !== undefined && members.has(indexOf(current, n))
  const conflicts = useMemo(
    () => (!current || selected ? [] : vertices.filter((v) => adjacent(current, v, n))),
    [current, selected, vertices, n],
  )
  const showView = (next: Layout) => {
    if (view === next) return
    // A box that crosses into this section may start in another graph layer.
    if (next === 'Table' && !selected) select(undefined)
    if (next === 'Graph' && current) setSliceIndex(indexOf(current.slice(2), n))
    setView(next)
  }
  const pick = (word: Vertex) => {
    setSliceIndex(indexOf(word.slice(2), n))
    select(word)
    setList(false)
    requestAnimationFrame(() =>
      document.querySelector('.inspector')?.scrollIntoView({ block: 'nearest' }),
    )
  }
  const changeSlice = (id: number) => {
    setSliceIndex(id)
    select(undefined)
  }
  const toggleVertex = () => {
    if (!current || conflicts.length) return
    const currentId = indexOf(current, n)
    const updated = selected
      ? vertices.filter((v) => indexOf(v, n) !== currentId)
      : [...vertices, current]
    setSliceIndex(index)
    onEdit(updated)
    select(undefined)
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape' || list || document.querySelector('[role="dialog"]')) return
      if (current) select(undefined)
      else setFull(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [current, list])
  return (
    <main className={'explorer' + (full && props.active ? ' expanded' : '')}>
      <div className="stage-head">
        <div className="identity">
          <h1>
            <Power n={n} d={d} />
            <span>
              {props.custom
                ? 'Custom construction'
                : (source?.name ?? (vertices.length ? 'Product construction' : 'Graph only'))}
            </span>
          </h1>
          <span className="graph-counts">
            {vertices.length > 0 && (
              <span className="mobile-total">
                {count(vertices.length)} {vertices.length === 1 ? 'word' : 'words'} <b>·</b>{' '}
              </span>
            )}
            {count(total)} vertices <b>·</b> {count(edges)} edges
          </span>
        </div>
        <Parameters {...props} />
      </div>
      <section className="stage" aria-label="Graph explorer">
        <div className="stage-tools">
          <div className="view-tools segmented" role="group" aria-label="Graph layout">
            {layouts.map((layout) => (
              <button key={layout} aria-pressed={layout === view} onClick={() => showView(layout)}>
                {layout}
              </button>
            ))}
          </div>
          <button
            className="icon-btn expand"
            onClick={() => setFull(!full)}
            aria-label={full ? 'Exit expanded view' : 'Expand graph'}
            title={full ? 'Exit expanded view' : 'Expand graph'}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
        {d > 3 && (
          <Coordinates
            n={n}
            d={d}
            cube={cube}
            neighbor={layers.neighbor}
            change={(id) => changeSlice(layers.layerFor(id))}
          />
        )}
        {d === 1 ? (
          <Cycle
            n={n}
            vertices={vertices}
            selected={current}
            select={select}
            table={view === 'Table'}
          />
        ) : view === 'Graph' ? (
          <PaperGraph
            n={n}
            groups={layers.groups}
            fixed={slice}
            selected={current}
            select={select}
            changeSlice={(z) => changeSlice(z * layers.stride + cube)}
            openExample={() => props.load(5, 2)}
            showEdges={showEdges}
            toggleEdges={() => setShowEdges(!showEdges)}
          />
        ) : (
          <Packing
            n={n}
            groups={layers.groups}
            fixed={slice}
            changeSlice={(z) => changeSlice(z * layers.stride + cube)}
            select={select}
            selected={current}
          />
        )}
        {current && (
          <div className="inspector" role="region" aria-label="Vertex details" aria-live="polite">
            <div>
              <strong>{vertexLabel(current)}</strong>
              <p>
                {conflicts.length ? (
                  <>
                    Adjacent to{' '}
                    {conflicts.slice(0, 3).map((v) => (
                      <button key={v.join()} className="conflict-link" onClick={() => pick(v)}>
                        {vertexLabel(v)}
                      </button>
                    ))}
                    {conflicts.length > 3 ? ' and ' + (conflicts.length - 3) + ' more' : ''} in the
                    set.
                  </>
                ) : selected ? (
                  'In the independent set.'
                ) : (
                  'No neighbors in the set.'
                )}
              </p>
            </div>
            {!conflicts.length && (
              <button className="btn" onClick={toggleVertex}>
                {selected ? 'Remove from set' : 'Add to set'}
              </button>
            )}
            <button
              className="icon-btn"
              aria-label="Close vertex details"
              onClick={() => select(undefined)}
            >
              <X />
            </button>
          </div>
        )}
      </section>
      <Controls {...props} source={source} openList={() => setList(true)} />
      {list && props.active && (
        <VertexList n={n} d={d} vertices={vertices} pick={pick} close={() => setList(false)} />
      )}
    </main>
  )
}
