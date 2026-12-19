import VertexList from './VertexList'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  Maximize,
  Minimize,
  Minus,
  MousePointer2,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Torus,
  X,
  ZoomIn,
} from 'lucide-react'
import { adjacent, type Vertex } from '../math/cycles'
import { digits, indexOf, makeScene, type View } from '../scene/geometry'
import Viewport from '../scene/Viewport'
import Controls, { vertexLabel, type ExplorerProps } from './Controls'
import { count, Power } from './common'

const views = { Torus, Lattice: Box, Grid: Grid3x3 }
export default function Explorer(props: ExplorerProps) {
  const { n, d, vertices, onEdit } = props
  const [view, setView] = useState<View>('Torus')
  const [full, setFull] = useState(false)
  const [list, setList] = useState(false)
  const [zoom, changeZoom] = useState(1)
  const [reset, setReset] = useState(0)
  const [appearance, setAppearance] = useState({ edges: true, highlight: true, others: true })
  const [spin, setSpin] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [sliceIndex, setSliceIndex] = useState<number | null>(null)
  const [focus, setFocus] = useState(-1)
  const dim = Math.min(view === 'Grid' ? 2 : 3, d)
  const flat = view === 'Grid' || dim === 1
  const total = n ** d
  const edges = BigInt(total) * BigInt((3 ** d - 1) / 2)
  const slices = useMemo(() => {
    if (d === dim) return [0]
    const ids = new Set(vertices.map((v) => indexOf(v.slice(dim), n)))
    return [...ids].sort((a, b) => a - b)
  }, [d, dim, n, vertices])
  const index = sliceIndex ?? slices[0] ?? 0
  const slice = useMemo(() => digits(index, n, d - dim), [n, d, dim, index])
  const scene = useMemo(
    () => makeScene(n, dim, slice, vertices, view),
    [n, dim, slice, vertices, view],
  )
  const current = scene.nodes[focus]
  const conflicts = useMemo(
    () =>
      !current || current.selected ? [] : vertices.filter((v) => adjacent(current.tuple, v, n)),
    [current, vertices, n],
  )
  const setZoom = useCallback(
    (v: number) => changeZoom(Math.min(2.5, Math.max(0.5, Math.round(v * 10) / 10))),
    [],
  )
  const center = () => {
    setZoom(1)
    setFocus(-1)
    setReset((x) => x + 1)
  }
  const showView = (v: View) => {
    setView(v)
    center()
    setSliceIndex(null)
  }
  const select = (id: number) => {
    setFocus(id)
    if (id >= 0) setSpin(false)
  }
  const pick = (v: Vertex) => {
    setSliceIndex(indexOf(v.slice(dim), n))
    setAppearance((a) => ({ ...a, highlight: true }))
    center()
    select(indexOf(v.slice(0, dim), n))
    setList(false)
    requestAnimationFrame(() =>
      document.querySelector('.stage')?.scrollIntoView({ block: 'nearest' }),
    )
  }
  const changeSlice = (id: number) => {
    setSliceIndex(id)
    setFocus(-1)
  }
  const toggleVertex = () => {
    const word = current.tuple
    const updated = current.selected
      ? vertices.filter((v) => indexOf(v, n) !== indexOf(word, n))
      : [...vertices, word]
    setSliceIndex(index)
    onEdit(updated)
    setFocus(-1)
  }

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || list) return
      if (focus >= 0) setFocus(-1)
      else setFull(false)
    }
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('keydown', close)
    }
  }, [focus, list])
  return (
    <main className={'explorer' + (full ? ' expanded' : '')}>
      <section className={d > dim ? 'stage sliced' : 'stage'} aria-label="Graph explorer">
        <Viewport
          key={view + dim + index}
          scene={scene}
          appearance={appearance}
          spin={spin}
          zoom={zoom}
          focus={focus}
          reset={reset}
          onZoom={setZoom}
          onStop={() => setSpin(false)}
          onPick={select}
        />
        <div className="stage-head">
          <div className="identity">
            <h1>
              <Power n={n} d={d} />
            </h1>
            <span className="graph-counts">
              {count(total)} vertices <b>·</b> {count(edges)} edges
            </span>
          </div>
          <div className="view-tools">
            {d > 1 && (
              <div className="segmented" aria-label="Graph layout">
                {(Object.keys(views) as View[]).map((v) => {
                  const Icon = views[v]
                  return (
                    <button
                      key={v}
                      title={v}
                      aria-label={v}
                      aria-pressed={v === view}
                      onClick={() => showView(v)}
                    >
                      <Icon />
                      <span>{v}</span>
                    </button>
                  )
                })}
              </div>
            )}
            <button
              className="icon-btn framed"
              aria-label={full ? 'Exit expanded view' : 'Expand graph'}
              title={full ? 'Exit expanded view' : 'Expand graph'}
              onClick={() => setFull(!full)}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
        <div className="legend">
          <span>
            <i className="dot amber" />
            Independent set
          </span>
          <span>
            <i className="dot" />
            Other vertices
          </span>
        </div>
        {d > dim && (
          <div className="slices framed">
            <button
              className="icon-btn"
              aria-label="Previous slice"
              disabled={!index}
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
            <span title="Fixed trailing coordinates">{vertexLabel(slice)}</span>
            <button
              className="icon-btn"
              aria-label="Next slice"
              disabled={index === n ** (d - dim) - 1}
              onClick={() => changeSlice(index + 1)}
            >
              <ChevronRight />
            </button>
            {slices.length > 1 && (
              <button
                className="next-used"
                onClick={() => changeSlice(slices.find((x) => x > index) ?? slices[0])}
              >
                Next occupied
              </button>
            )}
          </div>
        )}
        {current && (
          <div className="inspector panel" role="region" aria-label="Vertex details">
            <button
              className="icon-btn"
              aria-label="Close vertex details"
              onClick={() => select(-1)}
            >
              <X />
            </button>
            <strong>
              <i className={'dot' + (current.selected ? ' amber' : '')} />
              {vertexLabel(current.tuple)}
            </strong>
            <p>
              {conflicts.length
                ? 'Adjacent to ' +
                  vertexLabel(conflicts[0]) +
                  (conflicts.length > 1
                    ? ' and ' + (conflicts.length - 1) + ' more in the set.'
                    : ' in the set.')
                : current.selected
                  ? 'In the independent set.'
                  : 'No neighbors in the set.'}
            </p>
            {!conflicts.length && (
              <button className="btn" onClick={toggleVertex}>
                {current.selected ? 'Remove from set' : 'Add to set'}
              </button>
            )}
          </div>
        )}
        <div className="stage-footer">
          <div className="transport framed">
            {!flat && (
              <>
                <button
                  className="play"
                  aria-label={spin ? 'Pause rotation' : 'Start rotation'}
                  aria-pressed={spin}
                  onClick={() => {
                    setFocus(-1)
                    setSpin(!spin)
                  }}
                >
                  {spin ? <Pause fill="currentColor" /> : <Play fill="currentColor" />} Auto-rotate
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
            <span className="vr" />
            <button
              className="icon-btn"
              title="Reset view"
              aria-label="Reset view"
              onClick={center}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="instructions">
            {!flat && (
              <span>
                <Move /> Drag to rotate
              </span>
            )}
            <span className="scroll">
              <ZoomIn /> Scroll to zoom
            </span>
            <span>
              <MousePointer2 /> Click a vertex to inspect
            </span>
          </div>
        </div>
      </section>
      <Controls
        {...props}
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
        <VertexList n={n} d={d} vertices={vertices} pick={pick} close={() => setList(false)} />
      )}
    </main>
  )
}
