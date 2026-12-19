import { useCallback, useEffect, useMemo, useState } from 'react'
import { Maximize, Minimize, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react'
import { adjacent, type Vertex } from '../math/cycles'
import { catalog } from '../data/catalog'
import { digits, indexOf, makeScene, type View } from '../scene/geometry'
import { indexLayers } from '../scene/layers'
import Coordinates from '../scene/Coordinates'
import Viewport from '../scene/Viewport'
import PaperGraph from '../scene/PaperGraph'
import Packing from '../scene/Packing'
import VertexList, { PairCounts, type Pair } from './VertexList'
import Controls, { Parameters, vertexLabel, type ExplorerProps } from './Controls'
import { count, Power } from './common'

type Layout = View | 'Graph' | 'Table' | 'Packing' | 'Pair counts'
type Filter = { axes: Pair; cell: Pair }

function isSection(view: Layout) {
  return view === 'Table' || view === 'Packing'
}

function dimensions(view: Layout, d: number) {
  return Math.min(view === 'Lattice' ? 3 : 2, d)
}

export default function Explorer(props: ExplorerProps) {
  const { n, d, vertices, onEdit } = props
  const [view, setView] = useState<Layout>(d === 1 ? 'Grid' : 'Graph')
  const [full, setFull] = useState(false)
  const [list, setList] = useState<boolean | Filter>(false)
  const [axes, setAxes] = useState<Pair>({ row: 1, col: 0 })
  const [zoom, changeZoom] = useState(1)
  const [reset, setReset] = useState(0)
  const [appearance, setAppearance] = useState({ edges: true, highlight: true, others: true })
  const [spin, setSpin] = useState(false)
  const [sliceIndex, setSliceIndex] = useState<number | null>(null)
  // The inspected word can originate in a different layer to the displayed box.
  const [current, inspect] = useState<Vertex>()
  const canvasView = view === 'Lattice' || view === 'Grid'
  const dim = dimensions(view, d)
  const flat = view === 'Grid' || dim === 1
  const total = n ** d
  const edges = BigInt(total) * BigInt((3 ** d - 1) / 2)
  const entry = catalog.find((c) => c.n === n && c.d === d)
  const layouts: Layout[] =
    d >= 3
      ? ['Graph', 'Table', 'Packing', 'Lattice', 'Pair counts']
      : ['Graph', 'Table', 'Packing', 'Lattice']
  const layers = useMemo(() => indexLayers(vertices, n, d), [vertices, n, d])
  const index = sliceIndex ?? layers.first
  const cube = index % layers.stride
  const plane = dim === 3 ? cube : index
  const slice = useMemo(() => digits(plane, n, d - dim), [n, d, dim, plane])
  const scene = useMemo(
    () => (canvasView ? makeScene(n, dim, slice, vertices, view) : null),
    [n, dim, slice, vertices, view, canvasView],
  )
  const focus = current ? indexOf(current.slice(0, dim), n) : -1
  const members = useMemo(() => new Set(vertices.map((v) => indexOf(v, n))), [vertices, n])
  const selected = current !== undefined && members.has(indexOf(current, n))
  const conflicts = useMemo(
    () => (!current || selected ? [] : vertices.filter((v) => adjacent(current, v, n))),
    [current, selected, vertices, n],
  )
  const setZoom = useCallback(
    (v: number) => changeZoom(Math.min(2.5, Math.max(0.5, Math.round(v * 10) / 10))),
    [],
  )
  const center = () => {
    setZoom(1)
    inspect(undefined)
    setReset((x) => x + 1)
    setSpin(false)
  }
  const showView = (v: Layout) => {
    if (view === v) return
    setView(v)
    setSpin(false)
    setZoom(1)
    if (v === 'Pair counts') inspect(undefined)
    // Table and Packing share the same cut. Other views locate a box by its origin.
    if (current && !(isSection(view) && isSection(v))) {
      setSliceIndex(indexOf(current.slice(2), n))
    }
  }
  const select = (word: Vertex | undefined) => {
    inspect(word)
    setSpin(false)
  }
  const pick = (word: Vertex) => {
    if (view === 'Pair counts') setView('Graph')
    setSliceIndex(indexOf(word.slice(2), n))
    setAppearance((a) => ({ ...a, highlight: true }))
    setZoom(1)
    setReset((x) => x + 1)
    select(word)
    setList(false)
    requestAnimationFrame(() =>
      document.querySelector('.inspector')?.scrollIntoView({ block: 'nearest' }),
    )
  }
  const toggle = (key: keyof typeof appearance) => {
    setAppearance((old) => {
      const next = { ...old, [key]: !old[key] }
      // Hiding one class of points must leave the other visible.
      if (!next.others && !next.highlight) next[key === 'others' ? 'highlight' : 'others'] = true
      return next
    })
  }
  const changeSlice = (id: number) => {
    setSliceIndex(id)
    inspect(undefined)
  }
  const toggleVertex = () => {
    if (!current || conflicts.length) return
    const currentId = indexOf(current, n)
    const updated = selected
      ? vertices.filter((v) => indexOf(v, n) !== currentId)
      : [...vertices, current]
    setSliceIndex(index)
    onEdit(updated)
    inspect(undefined)
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape' || list || document.querySelector('[role="dialog"]')) return
      if (current) inspect(undefined)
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
                : (entry?.name ?? (vertices.length ? 'Product construction' : 'Graph only'))}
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
          {d > 1 && (
            <div className="view-tools segmented" role="group" aria-label="Graph layout">
              {layouts.map((v) => (
                <button key={v} aria-pressed={v === view} onClick={() => showView(v)}>
                  {v === 'Lattice' && d >= 3 ? 'Cube' : v}
                </button>
              ))}
            </div>
          )}
          <button
            className="icon-btn expand"
            onClick={() => setFull(!full)}
            aria-label={full ? 'Exit expanded view' : 'Expand graph'}
            title={full ? 'Exit expanded view' : 'Expand graph'}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
        {view !== 'Pair counts' && d > 3 && (
          <Coordinates
            n={n}
            d={d}
            cube={cube}
            neighbor={layers.neighbor}
            change={(id) => changeSlice(layers.layerFor(id))}
          />
        )}
        {view === 'Graph' && (
          <PaperGraph
            n={n}
            groups={layers.groups}
            fixed={slice}
            selected={current}
            select={select}
            changeSlice={(z) => changeSlice(z * layers.stride + cube)}
            openExample={() => props.load(5, 2)}
            showEdges={appearance.edges}
            toggleEdges={() => toggle('edges')}
          />
        )}
        {isSection(view) && (
          <Packing
            numbered={view === 'Table'}
            n={n}
            groups={layers.groups}
            fixed={slice}
            changeSlice={(z) => changeSlice(z * layers.stride + cube)}
            select={select}
            selected={current}
          />
        )}
        {view === 'Pair counts' && (
          <div className="pair-view">
            <PairCounts
              vertices={vertices}
              n={n}
              d={d}
              {...axes}
              choose={(cell) => setList({ axes, cell })}
              setAxis={setAxes}
            />
          </div>
        )}
        {scene && (
          <>
            <div className="graph-scene">
              <Viewport
                key={view + dim + plane}
                scene={scene}
                appearance={appearance}
                spin={spin && !list}
                zoom={zoom}
                focus={focus}
                reset={reset}
                onZoom={setZoom}
                onStop={() => setSpin(false)}
                onPick={(i) => select(scene.nodes[i]?.tuple)}
              />
            </div>
            <div className="stage-footer">
              <div className="legend">
                {appearance.highlight && (
                  <span>
                    <i className="dot" />
                    Independent set
                  </span>
                )}
                {appearance.others && (
                  <span>
                    <i className="dot other" />
                    {appearance.highlight ? 'Other vertices' : 'Vertices'}
                  </span>
                )}
              </div>
              <div className="transport">
                {!flat && (
                  <>
                    <button
                      className="play"
                      aria-label={spin ? 'Pause rotation' : 'Start rotation'}
                      aria-pressed={spin}
                      onClick={() => {
                        inspect(undefined)
                        setSpin(!spin)
                      }}
                    >
                      {spin ? <Pause /> : <Play />}
                      {spin ? 'Pause' : 'Rotate'}
                    </button>
                    <span className="vr" />
                  </>
                )}
                <button
                  className="icon-btn"
                  aria-label="Zoom out"
                  disabled={zoom <= 0.5}
                  onClick={() => setZoom(zoom - 0.1)}
                >
                  <Minus />
                </button>
                <output aria-label="Zoom">{Math.round(zoom * 100)}%</output>
                <button
                  className="icon-btn"
                  aria-label="Zoom in"
                  disabled={zoom >= 2.5}
                  onClick={() => setZoom(zoom + 0.1)}
                >
                  <Plus />
                </button>
                <button
                  className="icon-btn"
                  title="Reset view"
                  aria-label="Reset view"
                  onClick={center}
                >
                  <RotateCcw />
                </button>
              </div>
            </div>
          </>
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
      <Controls
        {...props}
        canvasView={canvasView}
        openList={() => setList(true)}
        appearance={appearance}
        toggle={toggle}
      />
      {list && props.active && (
        <VertexList
          n={n}
          d={d}
          vertices={vertices}
          pick={pick}
          filter={typeof list === 'object' ? list : undefined}
          close={() => setList(false)}
        />
      )}
    </main>
  )
}
