import { useMemo, useState, type CSSProperties } from 'react'
import { vertexLabel } from '../components/common'
import { adjacent, type Vertex } from '../math/cycles'
import { sectionAt } from './packing'
import { indexOf } from './geometry'
import { moveOnGrid } from './gridNavigation'
import { paperEdges } from './paperEdges'
import './paperGraph.css'

type Props = {
  n: number
  groups: Map<number, Vertex[]>
  fixed: Vertex
  selected?: Vertex
  select: (word: Vertex) => void
}

interface Highlight {
  pointer?: number
  setPointer: (id?: number) => void
}

// The paper uses mathematical axes. Both diagrams place 00 at bottom left.
// IDs within this figure are y*n+x, distinct from the SAT numbering.
const cellId = ([x, y]: Vertex, n: number) => y * n + x

export function WordLayers({
  n,
  groups,
  fixed,
  changeSlice,
  selected,
}: Omit<Props, 'select'> & { changeSlice: (z: number) => void }) {
  const guides = useMemo(
    () =>
      Array.from(
        { length: n * n },
        (_, i) => 'M' + ((i % n) + 0.5) + ' ' + (Math.floor(i / n) + 0.5) + 'h0',
      ).join(''),
    [n],
  )

  return (
    <div className="layer-choice">
      <h3>Layers</h3>
      <div role="group" aria-label="Word layers">
        {Array.from({ length: n }, (_, i) => {
          const row = groups.get(indexOf([i, ...fixed.slice(1)], n)) ?? []
          const touches = row.map((word) => selected && adjacent(word, selected, n))
          const pairs = row.map(([x, y]) => (n < 10 ? '' + x + y : '(' + x + ',' + y + ')'))
          return (
            <button
              key={i}
              aria-pressed={i === fixed[0]}
              aria-label={
                'Layer ' + i + ', ' + row.length + (row.length === 1 ? ' word' : ' words')
              }
              title={'Layer ' + i + ' · ' + (pairs.join(' ') || 'empty')}
              aria-description={[
                pairs.join(' '),
                touches.some(Boolean) ? 'Contains a neighbor of the inspected vertex' : '',
              ]
                .join(' ')
                .trim()}
              onClick={() => changeSlice(i)}
            >
              <span>{i}</span>
              <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
                <path d={guides} className="layer-guide" />
                {row.map(([x, y], j) => (
                  <circle
                    className={touches[j] ? 'touching' : undefined}
                    key={y * n + x}
                    cx={x + 0.5}
                    cy={n - y - 0.5}
                    r=".42"
                  />
                ))}
              </svg>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function PaperGraph(props: Props & Highlight & { showEdges: boolean }) {
  const { n, groups, fixed, selected, select, showEdges, pointer, setPointer } = props
  const words = useMemo(() => groups.get(indexOf(fixed, n)) ?? [], [groups, fixed, n])
  const ranks = new Map(words.map((v, i) => [cellId(v, n), i + 1]))
  const edges = useMemo(() => paperEdges(n), [n])
  const ids = Array.from({ length: n * n }, (_, i) => i)
  const [cursor, setCursor] = useState(0)
  const active = pointer ?? (selected ? cellId(selected, n) : undefined)
  const neighbors = new Set<number>()
  const routes = edges.map(({ a, b, wrap, path }) => {
    const incident = a === active || b === active
    if (incident) neighbors.add(a === active ? b : a)
    return (
      <path
        key={a + ',' + b}
        d={path}
        className={incident ? 'incident' : wrap ? 'wrap' : undefined}
      />
    )
  })
  const tuple = (id: number) => [id % n, Math.floor(id / n), ...fixed]
  const size = n - 1 + 1.7
  return (
    <div
      style={{ '--size': size } as CSSProperties}
      className={
        'paper-network' + (n > 9 ? ' dense' : '') + (active === undefined ? '' : ' tracing')
      }
    >
      <svg aria-hidden="true" viewBox={'-0.85 -0.85 ' + size + ' ' + size}>
        {showEdges && routes}
      </svg>
      <div
        role="group"
        aria-label="Graph vertices"
        className="paper-vertices"
        onBlur={() => setPointer(undefined)}
      >
        {ids.map((id) => {
          const word = tuple(id)
          const chosen = ranks.has(id)
          const label = n <= 9 ? word.slice(0, 2).join('') : word.slice(0, 2).join(',')
          return (
            <button
              key={id}
              data-coordinates={label}
              tabIndex={cursor === id ? 0 : -1}
              aria-label={'Inspect vertex ' + vertexLabel(word) + (chosen ? ', in set' : '')}
              style={{
                left: (100 * (word[0] + 0.85)) / size + '%',
                bottom: (100 * (word[1] + 0.85)) / size + '%',
              }}
              className={
                (chosen ? 'member ' : '') +
                (active === id ? 'tracked' : neighbors.has(id) ? 'neighbor' : '')
              }
              onPointerMove={(e) => {
                if (e.pointerType !== 'touch') setPointer(id)
              }}
              onPointerLeave={() => setPointer(undefined)}
              onFocus={(e) => {
                setCursor(id)
                if (e.target.matches(':focus-visible')) setPointer(id)
              }}
              onKeyDown={(e) => moveOnGrid(e, id, n, 'bottom-up')}
              onClick={() => select(word)}
            >
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Only the square has a one-to-one correspondence between words and numbered boxes.
export function NumberedSquares({
  n,
  groups,
  selected,
  select,
  pointer,
  setPointer,
}: Omit<Props, 'fixed'> & Highlight) {
  const packing = useMemo(() => sectionAt(groups, n, []), [groups, n])
  const words = groups.get(0) ?? []
  const active = pointer ?? (selected && cellId(selected, n))
  const number = packing.tiles.find((t) => cellId(t.word, n) === active)?.rank
  const ids = Array.from({ length: n * n }, (_, i) => i)
  const tuple = (id: number) => [id % n, Math.floor(id / n)]
  return (
    <div className="numbered" style={{ '--n': n } as CSSProperties}>
      <h3>Square packing</h3>
      <div
        className={'paper-table square-grid' + (n >= 11 ? ' dense' : '')}
        role="group"
        aria-label="Numbered squares"
        onBlur={() => setPointer(undefined)}
      >
        {ids.map((id) => {
          const cell = (n - 1 - Math.floor(id / n)) * n + (id % n)
          const tile = packing.cells[cell]
          if (!tile) return <span key={id} />
          const { word, rank } = tile
          const owner = cellId(word, n)
          return (
            <button
              key={id}
              className={owner === active ? 'tracked' : undefined}
              data-join-right={cell % n === word[0] || undefined}
              data-join-below={Math.floor(cell / n) !== word[1] || undefined}
              tabIndex={cell === owner ? 0 : -1}
              aria-label={'Square ' + rank + ', ' + vertexLabel(word)}
              onPointerMove={(e) => {
                if (e.pointerType !== 'touch') setPointer(owner)
              }}
              onPointerLeave={() => setPointer(undefined)}
              onFocus={(e) => {
                if (e.target.matches(':focus-visible')) setPointer(owner)
              }}
              onClick={() => select(word)}
            >
              {rank}
            </button>
          )
        })}
      </div>
      <div className="square-caption" aria-live="polite">
        {active !== undefined ? (
          <>
            <b>{vertexLabel(tuple(active))}</b> {number ? ' · Square ' + number : ' · Outside set'}
          </>
        ) : (
          <>
            <span>
              {words.length} {words.length === 1 ? 'square' : 'squares'}
            </span>
            <span>{n * n - 4 * words.length} empty cells</span>
          </>
        )}
      </div>
    </div>
  )
}
