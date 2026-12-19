import { useId, useMemo, useState } from 'react'
import type { Vertex } from '../math/cycles'
import { vertexLabel } from '../components/Controls'
import { moveOnGrid } from './gridNavigation'
import { sectionAt, type Section } from './packing'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const copies = (x: number, n: number) => (x === n - 1 ? [x, -1] : [x])
type DiagramProps = { section: Section; n: number; emphasis?: Vertex; small?: boolean }

// Clip copies across the seams. Internal crosshairs are single-cell boundaries,
// while a gutter separates footprints belonging to different words.
function Diagram({ section, n, emphasis, small = false }: DiagramProps) {
  const id = useId()
  const pad = small ? 0.065 : 0.032
  return (
    <svg className="tiles" aria-hidden="true" viewBox={'0 0 ' + n + ' ' + n}>
      <defs>
        <pattern id={id} width=".16" height=".16" patternUnits="userSpaceOnUse">
          <rect width=".16" height=".16" fill="var(--carry)" />
          <path
            d="M0 .16 .16 0 M-.08 .08 .08 -.08 M.08 .24 .24 .08"
            stroke="var(--hatch)"
            strokeWidth=".019"
          />
        </pattern>
      </defs>
      <rect width={n} height={n} fill="var(--bg)" />
      {!small &&
        range(n).map((i) => (
          <path
            key={i}
            stroke="var(--grid)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            d={'M' + i + ' 0v' + n + ' M0 ' + i + 'h' + n}
          />
        ))}
      {section.tiles.map(({ word, startsHere }) => {
        const [x, y] = word
        const active = emphasis !== undefined && word.every((v, i) => v === emphasis[i])
        return (
          <g key={word.join()}>
            {copies(x, n).map((a) =>
              copies(y, n).map((b) => (
                <g key={a + ',' + b} transform={'translate(' + a + ' ' + (n - 2 - b) + ')'}>
                  <rect
                    x={pad}
                    y={pad}
                    width={2 - 2 * pad}
                    height={2 - 2 * pad}
                    fill={
                      active
                        ? 'var(--text)'
                        : startsHere
                          ? 'var(--accent)'
                          : small
                            ? 'var(--rule)'
                            : 'url(#' + id + ')'
                    }
                  />
                  {!small && (
                    <path
                      d="M1 .03V1.97M.03 1H1.97"
                      fill="none"
                      stroke={startsHere || active ? 'var(--veil)' : 'var(--ink)'}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {startsHere && !small && <circle cx=".5" cy="1.5" r=".112" fill="var(--paper)" />}
                </g>
              )),
            )}
          </g>
        )
      })}
    </svg>
  )
}

interface Props {
  numbered: boolean
  groups: Map<number, Vertex[]>
  n: number
  fixed: Vertex
  changeSlice: (index: number) => void
  select: (word: Vertex) => void
  selected?: Vertex
}

export default function Packing({
  numbered,
  groups,
  n,
  fixed,
  changeSlice,
  select,
  selected,
}: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const [cursor, setCursor] = useState(0)
  const layers = useMemo(
    () => (fixed.length ? range(n).map((z) => sectionAt(groups, n, [z, ...fixed.slice(1)])) : null),
    [groups, n, fixed],
  )
  const section = useMemo(
    () => layers?.[fixed[0]] ?? sectionAt(groups, n, fixed),
    [fixed, groups, layers, n],
  )
  const labels = range(n)
  const hovered = hover === null ? undefined : section.cells[hover]
  const active =
    hovered ??
    (selected && section.tiles.find(({ word }) => word.every((v, i) => v === selected[i])))
  const emphasis = active?.word
  const carry = section.tiles.length - section.starts
  const columns = 'repeat(' + n + ',1fr)'
  return (
    <div className={numbered ? 'packing numbered-packing' : 'packing'}>
      <div className="packing-figure">
        <div className="plot-body">
          <div className="board" style={{ '--tracks': columns, '--n': n } as React.CSSProperties}>
            <div className="axis-x" aria-label="Position 1">
              <i>
                x<sub>1</sub>
              </i>
              {labels.map((i) => (
                <span key={i}>{i}</span>
              ))}
            </div>
            <div className="axis-y" aria-label="Position 2">
              <i>
                x<sub>2</sub>
              </i>
              {labels
                .slice()
                .reverse()
                .map((i) => (
                  <span key={i}>{i}</span>
                ))}
            </div>
            {!numbered && <Diagram n={n} section={section} emphasis={emphasis} />}
            <div
              className={numbered ? 'cell-targets square-grid' : 'cell-targets'}
              role="group"
              aria-label={numbered ? 'Numbered boxes in this section' : 'Packing cells'}
              onBlur={() => setHover(null)}
              onPointerLeave={() => setHover(null)}
            >
              {section.cells.map((_, i) => {
                const y = n - 1 - Math.floor(i / n)
                const x = i % n
                const cell = y * n + x
                const tile = section.cells[cell]
                const word = tile?.word ?? [x, y, ...fixed]
                const square = numbered ? tile : undefined
                const label = square
                  ? 'Box ' +
                    square.rank +
                    ', ' +
                    vertexLabel(word) +
                    (square.startsHere ? ', starts here' : ', from another plane')
                  : (tile ? 'Inspect box ' : 'Test origin ') + vertexLabel(word)
                return (
                  <button
                    key={i}
                    tabIndex={cursor === i ? 0 : -1}
                    aria-label={label}
                    className={square && square === active ? 'tracked' : undefined}
                    data-kind={square ? (square.startsHere ? 'start' : 'carry') : undefined}
                    data-join-right={(square && x === word[0]) || undefined}
                    data-join-below={(square && y !== word[1]) || undefined}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') setHover(cell)
                    }}
                    onFocus={(e) => {
                      setCursor(i)
                      if (e.target.matches(':focus-visible')) setHover(cell)
                    }}
                    onClick={() => select(word)}
                    onKeyDown={(e) => moveOnGrid(e, i, n, 'top-down')}
                  >
                    {square?.rank}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        {layers && (
          <div className="planes" role="group" aria-label="Cross sections">
            <h3>Cross sections</h3>
            <div className="plane-index">
              {layers.map((layer, i) => (
                <button
                  key={i}
                  aria-label={
                    'Plane ' +
                    i +
                    ', ' +
                    layer.starts +
                    (layer.starts === 1 ? ' origin' : ' origins')
                  }
                  aria-pressed={fixed[0] === i}
                  onClick={() => {
                    setHover(null)
                    changeSlice(i)
                  }}
                >
                  <Diagram section={layer} n={n} emphasis={emphasis} small />
                  <span className="plane-name">
                    <i className="math">
                      x<sub>3</sub>
                    </i>{' '}
                    = {i}
                  </span>
                  <span className="plane-size">
                    {layer.starts} {layer.starts === 1 ? 'start' : 'starts'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="packing-key">
        <span>
          <i className="symbol start" />
          {section.starts}{' '}
          {fixed.length === 0
            ? section.starts === 1
              ? 'word'
              : 'words'
            : section.starts === 1
              ? 'starts here'
              : 'start here'}
        </span>
        {fixed.length > 0 && (
          <span>
            <i className="symbol carry" />
            {carry}{' '}
            {fixed.length === 1 ? 'from plane ' + ((fixed[0] + n - 1) % n) : 'from other planes'}
          </span>
        )}
        <span>
          <i className="symbol empty" />
          {n * n - section.tiles.length * 4} empty cells
        </span>
        <output>
          {active ? (
            <>
              {numbered && 'Box ' + active.rank + ' · '}
              {vertexLabel(active.word)}
            </>
          ) : (
            section.tiles.length * 4 + ' / ' + n * n + ' covered'
          )}
        </output>
      </div>
    </div>
  )
}
