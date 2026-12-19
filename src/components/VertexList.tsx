import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Grid2x2, List, X } from 'lucide-react'
import type { Vertex } from '../math/cycles'
import { type Graph, vertexLabel } from './Controls'
import { count, Modal } from './common'

type Pair = { row: number; col: number }
function PairCounts({
  vertices,
  n,
  d,
  row,
  col,
  setAxis,
  choose,
}: Graph &
  Pair & {
    setAxis: (axis: keyof Pair, x: number) => void
    choose: (cell: Pair) => void
  }) {
  const cells = useMemo(() => {
    const counts = Array<number>(n * n).fill(0)
    for (const v of vertices) counts[n * v[row] + v[col]]++
    return counts
  }, [vertices, n, row, col])
  const min = Math.min(...cells),
    max = Math.max(...cells)
  const labels = Array.from({ length: n }, (_, i) => i)
  return (
    <>
      <p>
        Each cell counts words with the given pair of values. Select a nonempty cell to inspect its
        words.
      </p>
      <div className="pair-selectors">
        {(['row', 'col'] as const).map((key) => (
          <label key={key}>
            {key === 'row' ? 'Rows' : 'Columns'}
            <select
              className="field"
              value={key === 'row' ? row : col}
              onChange={(e) => setAxis(key, Number(e.target.value))}
            >
              {Array.from({ length: d }, (_, i) => (
                <option key={i} value={i}>
                  Position {i + 1}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="matrix-scroll">
        <div
          className="matrix"
          style={{
            gridTemplateColumns: '20px repeat(' + n + ',1fr)',
            minWidth: 20 + n * (max >= 100 ? 34 : 25),
          }}
        >
          <span />
          {labels.map((i) => (
            <span key={i}>{i}</span>
          ))}
          {labels.map((y) => (
            <div className="matrix-row" key={y}>
              <span>{y}</span>
              {labels.map((x) => {
                const value = cells[y * n + x]
                const strength = max === min ? 1 : (value - min) / (max - min)
                return (
                  <button
                    key={x}
                    disabled={!value}
                    aria-label={'Row ' + y + ', column ' + x + ', ' + value + ' words'}
                    onClick={() => choose({ row: y, col: x })}
                    style={{
                      backgroundColor: 'rgba(255,153,87,' + (0.07 + strength * 0.9) + ')',
                      color: strength > 0.51 ? '#0b1019' : 'white',
                    }}
                  >
                    {value}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="list-nav">
        <span>{count(vertices.length)} words</span>
        {count(min)}
        <i className="ramp" />
        {count(max)}
      </div>
    </>
  )
}

export default function VertexList({
  vertices,
  n,
  d,
  pick,
  close,
}: Graph & { pick: (v: Vertex) => void; close: () => void }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [map, setMap] = useState(d >= 4)
  const [axes, setAxes] = useState<Pair>({ row: 0, col: 1 })
  const [cell, setCell] = useState<Pair | null>(null)
  const results = useMemo(() => {
    const prefix = search
      .replace(/[()]/g, '')
      .trim()
      .split(/[,\s]+/)
      .join(',')
    const words = cell
      ? vertices.filter((v) => v[axes.row] === cell.row && v[axes.col] === cell.col)
      : vertices
    return prefix ? words.filter((v) => v.join(',').startsWith(prefix)) : words
  }, [search, vertices, cell, axes])
  const pages = Math.ceil(results.length / 30)
  const choose = (next: Pair | null) => {
    setCell(next)
    setMap(false)
    setPage(0)
    setSearch('')
  }
  return (
    <Modal title="Independent set" close={close}>
      {d > 1 && (
        <div className="segmented list-mode">
          <button aria-pressed={!map} onClick={() => setMap(false)}>
            <List />
            Vertices
          </button>
          <button
            aria-pressed={map}
            onClick={() => {
              choose(null)
              setMap(true)
            }}
          >
            <Grid2x2 />
            Pair counts
          </button>
        </div>
      )}
      {map ? (
        <PairCounts
          vertices={vertices}
          n={n}
          d={d}
          {...axes}
          choose={choose}
          setAxis={(key, x) =>
            setAxes(
              x === axes.row || x === axes.col
                ? axes[key] === x
                  ? axes
                  : { row: axes.col, col: axes.row }
                : { ...axes, [key]: x },
            )
          }
        />
      ) : (
        <>
          <p>Select a vertex to locate it on the graph. Each coordinate runs from 0 to {n - 1}.</p>
          {cell && (
            <button className="btn filter-tag" onClick={() => choose(null)}>
              Position {axes.row + 1} = {cell.row}, position {axes.col + 1} = {cell.col} <X />
            </button>
          )}
          <input
            className="field search"
            type="search"
            placeholder="Filter by coordinates"
            aria-label="Filter by coordinates"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
          <div className="vertex-list">
            {results.slice(page * 30, page * 30 + 30).map((v) => (
              <button key={v.join()} onClick={() => pick(v)}>
                {vertexLabel(v)}
              </button>
            ))}
          </div>
          <div className="list-nav">
            <span>
              {count(results.length)} {results.length === 1 ? 'vertex' : 'vertices'}
            </span>
            {pages > 1 && (
              <>
                <button
                  className="icon-btn"
                  aria-label="Previous page"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft />
                </button>
                <span>
                  {page + 1} / {pages}
                </span>
                <button
                  className="icon-btn"
                  aria-label="Next page"
                  disabled={page >= pages - 1}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
