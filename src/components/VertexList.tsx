import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Grid2x2, List, X } from 'lucide-react'
import type { Vertex } from '../math/cycles'
import { type Graph, vertexLabel } from './Controls'
import { moveOnGrid } from '../scene/gridNavigation'
import { count, Modal } from './common'

// Discrete steps keep the labels legible, including the middle of the scale.
const countColors = Array.from({ length: 7 }, (_, i) => 'var(--tone-' + i + ')')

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
  const [cursor, setCursor] = useState(0)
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
          role="group"
          aria-label={'Pair counts for positions ' + (col + 1) + ' and ' + (row + 1)}
          style={{
            gridTemplateColumns: '20px repeat(' + n + ',1fr)',
            minWidth: 22 + n * Math.max(26, count(max).length * 9 + 6),
          }}
        >
          <span />
          {labels.map((i) => (
            <span key={i}>{i}</span>
          ))}
          {labels.toReversed().map((y) => (
            <div className="matrix-row" key={y}>
              <span>{y}</span>
              {labels.map((x) => {
                const index = (n - 1 - y) * n + x
                const value = cells[y * n + x]
                const strength = max === min ? Number(max > 0) : (value - min) / (max - min)
                const tone = Math.round(strength * (countColors.length - 1))
                return (
                  <button
                    key={x}
                    aria-disabled={!value}
                    tabIndex={index === cursor ? 0 : -1}
                    onFocus={() => setCursor(index)}
                    onKeyDown={(event) => moveOnGrid(event, index, n, 'top-down')}
                    aria-label={
                      'Row ' +
                      y +
                      ', column ' +
                      x +
                      ', ' +
                      count(value) +
                      (value === 1 ? ' word' : ' words')
                    }
                    onClick={() => {
                      if (value) choose({ row: y, col: x })
                    }}
                    title={'x' + (col + 1) + ' = ' + x + ', x' + (row + 1) + ' = ' + y}
                    style={{
                      backgroundColor: countColors[tone],
                      color: tone >= 4 ? 'var(--bg)' : 'var(--text)',
                    }}
                  >
                    {count(value)}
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
  const [map, setMap] = useState(false)
  const [axes, setAxes] = useState<Pair>(filter?.axes ?? { row: 1, col: 0 })
  const [cell, setCell] = useState<Pair | null>(filter?.cell ?? null)
  const results = useMemo(() => {
    const input = search.replace(/[()]/g, '').trim()
    const prefix = input ? input.split(/[,\s]+/).map(Number) : []
    if (!cell && !input) return vertices
    if (prefix.length > d || (input && !/^\d+(?:(?:\s*,\s*|\s+)\d+)*$/.test(input))) return []
    return vertices.filter(
      (word) =>
        (!cell || (word[axes.row] === cell.row && word[axes.col] === cell.col)) &&
        prefix.every((v, i) => word[i] === v),
    )
  }, [search, vertices, cell, axes, d])
  const perPage = 30
  const pages = Math.ceil(results.length / perPage)
  const listWidth = d * (n > 10 ? 4 : 3)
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
          {cell && (
            <button className="btn filter-tag" onClick={() => choose(null)}>
              Position {axes.row + 1} = {cell.row}, position {axes.col + 1} = {cell.col} <X />
            </button>
          )}
          <input
            className="field search"
            type="search"
            placeholder="Filter by leading coordinates"
            aria-label="Filter by coordinates"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
          <div
            className="vertex-list"
            key={page}
            style={{
              gridTemplateColumns:
                'repeat(auto-fill,minmax(min(100%, calc(' + listWidth + 'ch + 24px)),1fr))',
            }}
          >
            {!results.length && <p role="status">No matching vertices</p>}
            {results.slice(page * perPage, (page + 1) * perPage).map((v) => (
              <button key={v.join()} onClick={() => pick(v)}>
                {vertexLabel(v)}
              </button>
            ))}
          </div>
          <div className="list-nav" aria-live="polite">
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
                  {count(page + 1)} / {count(pages)}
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
