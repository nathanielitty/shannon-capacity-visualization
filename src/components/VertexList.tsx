import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Vertex } from '../math/cycles'
import { type Graph, vertexLabel } from './Controls'
import { count, Modal } from './common'

export default function VertexList({
  vertices,
  n,
  d,
  pick,
  close,
}: Graph & { pick: (v: Vertex) => void; close: () => void }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const results = useMemo(() => {
    const input = search.replace(/[()]/g, '').trim()
    if (!input) return vertices
    if (!/^\d+(?:(?:\s*,\s*|\s+)\d+)*$/.test(input)) return []
    const prefix = input.split(/[,\s]+/).map(Number)
    if (prefix.length > d) return []
    return vertices.filter((word) => prefix.every((value, i) => word[i] === value))
  }, [search, vertices, d])
  const perPage = 30
  const pages = Math.ceil(results.length / perPage)
  const listWidth = d * (n > 10 ? 4 : 3)
  return (
    <Modal title="Independent set" close={close}>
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
    </Modal>
  )
}
