import type { Vertex } from '../math/cycles'

interface Props {
  n: number
  vertices: Vertex[]
  pins?: ReadonlySet<number>
  selected?: Vertex
  select: (word: Vertex) => void
  table: boolean
}

// In one dimension a box occupies two consecutive cells, including the seam.
export default function Cycle({ n, vertices, selected, select, table, pins }: Props) {
  const ids = Array.from({ length: n }, (_, i) => i)
  const point = (i: number) => {
    const angle = (2 * Math.PI * i) / n
    return [50 + 39 * Math.sin(angle), 50 - 39 * Math.cos(angle)]
  }
  const ranks = new Map(vertices.map(([v], i) => [v, i + 1]))
  return table ? (
    <div className="cycle-line" role="group" aria-label="Numbered intervals">
      {ids.map((i) => {
        const previous = (i + n - 1) % n
        const owner = ranks.has(previous) ? previous : i
        const rank = ranks.get(owner)
        return (
          <button
            key={i}
            data-selected={selected?.[0] === owner || undefined}
            aria-label={rank ? 'Interval ' + rank + ', vertex ' + owner : 'Empty cell ' + i}
            onClick={() => select([owner])}
          >
            <span>{i}</span>
            <strong>{rank}</strong>
          </button>
        )
      })}
    </div>
  ) : (
    <div className="cycle-graph" role="group" aria-label="Graph vertices">
      <svg aria-hidden="true" viewBox="0 0 100 100">
        <polygon
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          points={ids.map((i) => point(i).join(',')).join(' ')}
        />
      </svg>
      {ids.map((i) => {
        const [x, y] = point(i)
        const member = ranks.has(i)
        return (
          <button
            key={i}
            className={member ? 'member' : undefined}
            aria-pressed={pins ? pins.has(i) : selected?.[0] === i}
            aria-label={
              (pins ? 'Pin vertex (' : 'Inspect vertex (') + i + ')' + (member ? ', in set' : '')
            }
            style={{ left: x + '%', top: y + '%' }}
            onClick={() => select([i])}
          >
            {i}
          </button>
        )
      })}
    </div>
  )
}
