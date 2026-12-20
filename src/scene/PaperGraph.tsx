import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ExternalLink } from 'lucide-react'
import { vertexLabel } from '../components/Controls'
import { Power } from '../components/common'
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
  showEdges: boolean
} & (
  | { compact: true }
  | {
      compact?: false
      changeSlice: (id: number) => void
      openExample: () => void
      toggleEdges: () => void
    }
)

// The paper uses mathematical axes. Both diagrams place 00 at bottom left.
// IDs within this figure are y*n+x, distinct from the SAT numbering.
const cellId = ([x, y]: Vertex, n: number) => y * n + x

function WordLayers({
  n,
  groups,
  fixed,
  changeSlice,
  selected,
}: Pick<
  Extract<Props, { compact?: false }>,
  'n' | 'groups' | 'fixed' | 'changeSlice' | 'selected'
>) {
  const layerList = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const list = layerList.current
    const item = list?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (!list || !item) return
    const bottom = item.offsetTop + item.offsetHeight
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight
  }, [fixed])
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
      <div className="layer-header">
        <i className="math">
          x<sub>3</sub>
        </i>
        <span>
          <i className="math">
            (x<sub>1</sub>, x<sub>2</sub>)
          </i>
        </span>
        <span>Words</span>
      </div>
      <div role="group" aria-label="Word layers" ref={layerList}>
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
              title={pairs.join(' ')}
              aria-description={
                touches.some(Boolean) ? 'Contains a neighbor of the inspected vertex' : undefined
              }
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
              <span className="pair-values">
                {pairs.length
                  ? pairs.map((pair, j) => (
                      <span key={pair} className={touches[j] ? 'touching' : undefined}>
                        {j > 0 && ' '}
                        {pair}
                      </span>
                    ))
                  : '—'}
              </span>
              <span className="word-count">{row.length}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function PaperGraph(props: Props) {
  const { n, groups, fixed, selected, select, showEdges } = props
  const words = useMemo(() => groups.get(indexOf(fixed, n)) ?? [], [groups, fixed, n])
  // Only a square has a one-to-one correspondence between the graph
  // and the numbered packing in Figure 1.
  const packing = useMemo(
    () => (fixed.length ? null : sectionAt(groups, n, [])),
    [groups, n, fixed.length],
  )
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
        {!props.compact && (
          <div className="graph-companion">
            {!packing ? (
              <WordLayers
                selected={selected}
                groups={groups}
                n={n}
                fixed={fixed}
                changeSlice={(z) => {
                  setPointer(undefined)
                  props.changeSlice(z)
                }}
              />
            ) : (
              <div className="numbered">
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
            )}
          </div>
        )}
      </div>
      {!props.compact && (
        <div className="figure-line">
          <div className="legend">
            <span>
              <i className="dot filled" />
              {fixed.length ? (
                <>
                  <i className="math">
                    x<sub>3</sub> = {fixed[0]}
                  </i>{' '}
                  · {words.length} {words.length === 1 ? 'word' : 'words'}
                </>
              ) : (
                words.length + ' in the set'
              )}
            </span>
            <span>
              <i className="dot hollow" />
              Other vertices
            </span>
          </div>
          <button
            className="toggle edge-toggle"
            role="switch"
            aria-checked={showEdges}
            onClick={props.toggleEdges}
          >
            Show edges <i />
          </button>
          {packing && (
            <div className="paper-reference">
              <a href="https://arxiv.org/pdf/1504.01472#page=3" target="_blank" rel="noreferrer">
                Mathew &amp; Östergård, Fig. 1 <ExternalLink />
              </a>
              {n !== 5 && (
                <button className="link-btn" onClick={props.openExample}>
                  Open <Power n={5} d={2} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}
