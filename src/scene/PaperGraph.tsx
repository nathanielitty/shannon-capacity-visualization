import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ExternalLink } from 'lucide-react'
import { vertexLabel } from '../components/Controls'
import { Power } from '../components/common'
import type { Vertex } from '../math/cycles'
import { groupOrigins, sectionAt } from './packing'
import { indexOf } from './geometry'
import { paperEdges } from './paperEdges'
import './paperGraph.css'

interface Props {
  n: number
  vertices: Vertex[]
  fixed: Vertex
  selected?: Vertex
  select: (word: Vertex) => void
  changeSlice: (id: number) => void
  openExample: () => void
  showEdges: boolean
}

// The paper uses mathematical axes. Both diagrams place 00 at bottom left.
// IDs within this figure are y*n+x, distinct from the SAT numbering.
const cellId = ([x, y]: Vertex, n: number) => y * n + x

function move(e: KeyboardEvent<HTMLButtonElement>, id: number, n: number) {
  const delta: Record<string, number[]> = {
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  }
  const step = delta[e.key]
  if (!step) return
  e.preventDefault()
  const x = ((id % n) + step[0] + n) % n
  const y = (Math.floor(id / n) + step[1] + n) % n
  const target = e.currentTarget.parentElement?.children[y * n + x] as HTMLButtonElement | undefined
  target?.focus()
}

export default function PaperGraph({
  n,
  vertices,
  fixed,
  selected,
  select,
  changeSlice,
  openExample,
  showEdges,
}: Props) {
  const groups = useMemo(() => groupOrigins(vertices, n), [vertices, n])
  const words = useMemo(() => groups.get(indexOf(fixed, n)) ?? [], [groups, fixed, n])
  // Only include origins on this graph slice. The full packing view includes
  // the boxes that extend into a cell plane from other layers as well.
  const packing = useMemo(() => sectionAt(new Map([[0, words]]), n, []), [words, n])
  const ranks = new Map(words.map((v, i) => [cellId(v, n), i + 1]))
  const edges = useMemo(() => paperEdges(n), [n])
  const ids = Array.from({ length: n * n }, (_, i) => i)
  const [pointer, setPointer] = useState<number>()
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
  const number = active === undefined ? undefined : ranks.get(active)
  const size = n - 1 + 1.7
  const keyStyle = {
    '--n': n,
    '--size': size,
    '--choices': n <= 9 ? n : Math.ceil(n / 2),
  } as CSSProperties
  return (
    <>
      <div className="paper-figure" style={keyStyle}>
        <div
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
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'touch') setPointer(id)
                  }}
                  onPointerLeave={() => setPointer(undefined)}
                  onFocus={(e) => {
                    setCursor(id)
                    if (e.target.matches(':focus-visible')) setPointer(id)
                  }}
                  onKeyDown={(e) => move(e, id, n)}
                  onClick={() => select(word)}
                >
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="graph-companion">
          {fixed.length === 1 && (
            <div className="layer-choice">
              <h3>
                Layer{' '}
                <i className="math">
                  x<sub>3</sub> = {fixed[0]}
                </i>
              </h3>
              <div role="group" aria-label="Word layers">
                {Array.from({ length: n }, (_, i) => (
                  <button
                    key={i}
                    aria-pressed={i === fixed[0]}
                    aria-label={'Layer ' + i + ', ' + (groups.get(i)?.length ?? 0) + ' words'}
                    onClick={() => {
                      setPointer(undefined)
                      changeSlice(i)
                    }}
                  >
                    {n <= 9 && (
                      <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
                        {(groups.get(i) ?? []).map(([x, y]) => (
                          <circle key={y * n + x} cx={x + 0.5} cy={n - y - 0.5} r=".44" />
                        ))}
                      </svg>
                    )}
                    {i}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="numbered">
            <h3>{fixed.length ? 'Packing' : 'Square packing'}</h3>
            <div
              className={'paper-table' + (n >= 11 ? ' dense' : '')}
              role="group"
              aria-label="Numbered squares"
              onBlur={() => setPointer(undefined)}
            >
              {ids.map((id) => {
                const cell = (n - 1 - Math.floor(id / n)) * n + (id % n)
                const word = packing.cells[cell]?.word
                if (!word) return <span key={id} />
                const owner = cellId(word, n)
                const rank = ranks.get(owner)
                return (
                  <button
                    key={id}
                    className={owner === active ? 'tracked' : undefined}
                    data-join-right={cell % n === word[0] || undefined}
                    data-join-below={Math.floor(cell / n) !== word[1] || undefined}
                    tabIndex={cell === owner ? 0 : -1}
                    aria-label={'Square ' + rank + ', ' + vertexLabel(word)}
                    onPointerEnter={(e) => {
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
                  <b>{vertexLabel(tuple(active))}</b>{' '}
                  {number ? ' · Square ' + number : ' · Outside set'}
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
        </div>
      </div>
      <div className="figure-line">
        <div className="legend">
          <span>
            <i className="dot filled" />
            {words.length} in {fixed.length ? 'this layer' : 'the set'}
          </span>
          <span>
            <i className="dot hollow" />
            Other vertices
          </span>
        </div>
        <div className="paper-reference">
          <a href="https://arxiv.org/pdf/1504.01472#page=3" target="_blank" rel="noreferrer">
            Mathew &amp; Östergård, Fig. 1 <ExternalLink />
          </a>
          {(n !== 5 || fixed.length > 0) && (
            <button className="link-btn" onClick={openExample}>
              Open <Power n={5} d={2} />
            </button>
          )}
        </div>
      </div>
    </>
  )
}
