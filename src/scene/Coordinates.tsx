import { ChevronLeft, ChevronRight } from 'lucide-react'
import { digits, indexOf } from './geometry'

interface Props {
  n: number
  d: number
  cube: number
  neighbor: (cube: number, step: -1 | 1) => number
  change: (id: number) => void
}

export default function Coordinates({ n, d, cube, neighbor, change }: Props) {
  const fixed = digits(cube, n, d - 3)
  const options = Array.from({ length: n }, (_, i) => i)
  const next = neighbor(cube, 1)
  return (
    <div className="coordinates" role="group" aria-label="Fixed coordinates">
      {fixed.map((value, i) => (
        <label key={i}>
          <i className="math">
            x<sub>{i + 4}</sub>
          </i>
          <select
            aria-label={'Coordinate ' + (i + 4)}
            value={value}
            onChange={(e) => {
              const next = fixed.slice()
              next[i] = Number(e.target.value)
              change(indexOf(next, n))
            }}
          >
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      ))}
      {next !== cube && (
        <div className="cube-step">
          <button
            className="icon-btn"
            aria-label="Previous occupied section"
            title="Previous occupied section"
            onClick={() => change(neighbor(cube, -1))}
          >
            <ChevronLeft />
          </button>
          <button
            className="icon-btn"
            aria-label="Next occupied section"
            title="Next occupied section"
            onClick={() => change(next)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  )
}
