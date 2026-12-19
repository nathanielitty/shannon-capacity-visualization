import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react'
import { adjacent, type Vertex } from '../math/cycles'
import { catalog } from '../data/catalog'
import { digits, indexOf, makeScene, type View } from '../scene/geometry'
import Viewport from '../scene/Viewport'
import PaperGraph from '../scene/PaperGraph'
import Packing from '../scene/Packing'
import VertexList, { PairCounts, type Pair } from './VertexList'
import Controls, { Parameters, vertexLabel, type ExplorerProps } from './Controls'
import { count, Power } from './common'

export type Layout = View | 'Graph' | 'Packing' | 'Pair counts'
type Filter = { axes: Pair; cell: Pair }

function dimensions(view: Layout, d: number) {
  return Math.min(view === 'Lattice' || view === 'Torus' ? 3 : 2, d)
}

function planes(words: Vertex[], dim: number, d: number, n: number) {
  if (dim === d) return [0]
  return [...new Set(words.map((v) => indexOf(v.slice(dim), n)))].sort((a, b) => a - b)
}

// Start on a populated layer even when a sparse construction skips layer 0.
function fullestLayer(words: Vertex[], n: number) {
  const counts = Array<number>(n).fill(0)
  for (const word of words) counts[word[2]]++
  return counts.indexOf(Math.max(...counts))
}

export default function Explorer(props: ExplorerProps) {
  const { n, d, vertices, onEdit } = props
  const [view, setView] = useState<Layout>(d === 1 ? 'Grid' : d <= 3 ? 'Graph' : 'Pair counts')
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
  const canvasView = view === 'Torus' || view === 'Lattice' || view === 'Grid'
  const dim = dimensions(view, d)
  const flat = view === 'Grid' || dim === 1
  const total = n ** d
  const edges = BigInt(total) * BigInt((3 ** d - 1) / 2)
  const entry = catalog.find((c) => c.n === n && c.d === d)
  const layouts: Layout[] =
    d >= 3
      ? ['Graph', 'Packing', 'Lattice', 'Pair counts', 'Torus']
      : ['Graph', 'Packing', 'Lattice', 'Torus']
  const slices = useMemo(
    () => (view === 'Pair counts' ? [] : planes(vertices, dim, d, n)),
    [view, d, dim, n, vertices],
  )
  const index =
    sliceIndex ?? (view === 'Graph' && d === 3 ? fullestLayer(vertices, n) : (slices[0] ?? 0))
  const slice = useMemo(() => digits(index, n, d - dim), [n, d, dim, index])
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
    const nextDim = dimensions(v, d)
    const keepWord = current && v !== 'Pair counts'
    const sameAxes = dim === nextDim && view !== 'Pair counts'
    setView(v)
    setSpin(false)
    setZoom(1)
    if (!keepWord) inspect(undefined)
    // A carried tile belongs to its origin layer, even when we inspected
    // it from a different cross section. Follow its full coordinates.
    setSliceIndex(keepWord ? indexOf(current.slice(nextDim), n) : sameAxes ? index : null)
  }
  const select = (word: Vertex | undefined) => {
    inspect(word)
    setSpin(false)
  }
  const pick = (word: Vertex) => {
    if (view === 'Pair counts') setView('Packing')
    setSliceIndex(indexOf(word.slice(dim), n))
    setAppearance((a) => ({ ...a, highlight: true }))
    setZoom(1)
    setReset((x) => x + 1)
    select(word)
    setList(false)
    requestAnimationFrame(() =>
      document.querySelector('.inspector')?.scrollIntoView({ block: 'nearest' }),
    )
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
    <main className={'explorer' + (full ? ' expanded' : '')}>
      <div className="stage-head">
        <div className="identity">
          <h1>
            <Power n={n} d={d} />
            <span>{props.custom ? 'Custom construction' : (entry?.name ?? 'Empty set')}</span>
          </h1>
          <span className="graph-counts">
            {count(total)} vertices <b>·</b> {count(edges)} edges
            <span className="mobile-total">
              {' '}
              <b>·</b> {count(vertices.length)} selected
            </span>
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
        {view !== 'Pair counts' && d > dim && (canvasView || d > 3) && (
          <div className="slices">
            <button
              className="icon-btn"
              aria-label="Previous slice"
              disabled={index === 0}
              onClick={() => changeSlice(index - 1)}
            >
              <ChevronLeft />
            </button>
            <label>
              Slice{' '}
              <input
                type="number"
                style={{ width: Math.max(3, String(index + 1).length + 1) + 'ch' }}
                min="1"
                max={n ** (d - dim)}
                key={index}
                defaultValue={index + 1}
                onBlur={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isInteger(v) && v > 0 && v <= n ** (d - dim)) changeSlice(v - 1)
                  else e.target.value = String(index + 1)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                }}
              />
            </label>
            <button
              className="icon-btn"
              aria-label="Next slice"
              disabled={index === n ** (d - dim) - 1}
              onClick={() => changeSlice(index + 1)}
            >
              <ChevronRight />
            </button>
            {slices.some((x) => x !== index) && (
              <button
                className="link-btn"
                title="Next slice with a word origin"
                onClick={() => changeSlice(slices.find((x) => x > index) ?? slices[0])}
              >
                Next with origins
              </button>
            )}
            <span>
              {view === 'Packing' ? 'Fixed cell coordinates' : 'Fixed word coordinates'}{' '}
              <code>{vertexLabel(slice)}</code>
            </span>
          </div>
        )}
        {view === 'Graph' && (
          <PaperGraph
            key={index}
            n={n}
            vertices={vertices}
            fixed={slice}
            selected={current}
            select={select}
            changeSlice={changeSlice}
            openExample={() => props.load(5, 2)}
            showEdges={appearance.edges}
          />
        )}
        {view === 'Packing' && (
          <Packing
            n={n}
            vertices={vertices}
            fixed={slice}
            changeSlice={changeSlice}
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
                key={view + dim + index}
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
                <span>
                  <i className="dot" />
                  Independent set
                </span>
                <span>
                  <i className="dot other" />
                  Other vertices
                </span>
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
        view={view}
        openList={() => setList(true)}
        appearance={appearance}
        toggle={(k) =>
          setAppearance((a) => ({
            ...a,
            [k]: !a[k],
            ...(!a[k]
              ? {}
              : k === 'others'
                ? { highlight: true }
                : k === 'highlight'
                  ? { others: true }
                  : {}),
          }))
        }
      />
      {list && (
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
