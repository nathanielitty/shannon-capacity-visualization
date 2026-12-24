import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { WordSet } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { count, vertexLabel } from './common'

export default function VertexList({
  words,
  n,
  d,
  pick,
}: {
  n: number
  d: number
  words: WordSet
  pick: (v: Vertex, position?: number) => void
}) {
  const { vertices } = words
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const results = useMemo(() => {
    const input = search.replace(/[()]/g, '').trim()
    if (!vertices || !input) return vertices
    if (!/^\d+(?:(?:\s*,\s*|\s+)\d+)*$/.test(input)) return []
    const prefix = input.split(/[,\s]+/).map(Number)
    if (prefix.length > d) return []
    return vertices.filter((word) => prefix.every((value, i) => word[i] === value))
  }, [search, vertices, d])
  const perPage = 36
  const size = results?.length ?? words.size
  const pages = Math.ceil(size / perPage)
  const start = page * perPage
  const end = Math.min(start + perPage, size)
  const rows = results
    ? results.slice(start, end)
    : Array.from({ length: end - start }, (_, i) => words.at(start + i))
  const listWidth = d * (n > 10 ? 4 : 3)
  return (
    <>
      {vertices && (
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
      )}
      <div
        className="vertex-list codewords"
        key={page}
        style={{
          gridTemplateColumns:
            'repeat(auto-fill,minmax(min(100%, calc(' + listWidth + 'ch + 24px)),1fr))',
        }}
      >
        {!size && <p role="status">No matching vertices</p>}
        {rows.map((v, i) => (
          <button key={v.join()} onClick={() => pick(v, vertices ? undefined : start + i)}>
            {vertexLabel(v)}
          </button>
        ))}
      </div>
      {pages > 1 && (
        <div className="list-nav">
          <span aria-live="polite">
            {count(start + 1)}–{count(end)} of {count(size)}
          </span>
          <button
            className="icon-btn"
            disabled={!page}
            aria-label="Previous page"
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <input
            className="field"
            aria-label="Page"
            type="number"
            min={1}
            max={pages}
            key={page}
            defaultValue={page + 1}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={(e) => {
              if (e.target.value && e.target.validity.valid) setPage(Number(e.target.value) - 1)
              else e.target.value = String(page + 1)
            }}
          />
          <span>/ {count(pages)}</span>
          <button
            className="icon-btn"
            disabled={page + 1 === pages}
            aria-label="Next page"
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  )
}
