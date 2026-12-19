import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Grid2x2, List, X } from 'lucide-react'
import type { Vertex } from '../math/cycles'
import { type Graph, vertexLabel } from './Controls'
import { count, Modal } from './common'

// Discrete steps keep the labels legible, including the middle of the scale.
const countColors = ['#f4efe9', '#f0d6c7', '#eab399', '#dd8a69', '#b64329', '#94301e', '#702215']

export type Pair = { row: number; col: number }
export function PairCounts({
  vertices,
  n,
  d,
  row,
  col,
  setAxis,
  choose,
}: Graph &
  Pair & {
    setAxis: (axes: Pair) => void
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
              onChange={(e) => {
                const value = Number(e.target.value)
                const swap = value === (key === 'row' ? col : row)
                setAxis(swap ? { row: col, col: row } : { row, col, [key]: value })
              }}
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
                const strength = max === min ? Number(max > 0) : (value - min) / (max - min)
                const tone = Math.round(strength * (countColors.length - 1))
                return (
                  <button
                    key={x}
                    disabled={!value}
                    aria-label={'Row ' + y + ', column ' + x + ', ' + value + ' words'}
                    onClick={() => choose({ row: y, col: x })}
                    style={{
                      backgroundColor: countColors[tone],
                      color: tone >= 4 ? 'white' : 'var(--text)',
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
        {min === max ? (
          <span>{count(min)} per cell</span>
        ) : (
          <>
            {count(min)}
            <span className="ramp" aria-hidden="true">
              {countColors.map((backgroundColor) => (
                <i key={backgroundColor} style={{ backgroundColor }} />
              ))}
            </span>
            {count(max)}
          </>
        )}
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
  filter,
}: Graph & { pick: (v: Vertex) => void; close: () => void; filter?: { axes: Pair; cell: Pair } }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [map, setMap] = useState(!filter && d >= 4)
  const [axes, setAxes] = useState<Pair>(filter?.axes ?? { row: 1, col: 0 })
  const [cell, setCell] = useState<Pair | null>(filter?.cell ?? null)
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
        <PairCounts vertices={vertices} n={n} d={d} {...axes} choose={choose} setAxis={setAxes} />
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
