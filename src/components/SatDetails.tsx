import type { Vertex } from '../math/cycles'
import { estimate, formatVertices, vertexId, vertexFromId } from '../sat/encoding'
import { count, vertexLabel } from './common'

export const amount = (x: number) => (Number.isSafeInteger(x) ? count(x) : `≈${x.toExponential(3)}`)

type Encoding = ReturnType<typeof estimate>

export function EncodingDetails({
  n,
  d,
  stats,
  pins,
}: {
  n: number
  d: number
  stats?: Encoding
  pins: number
}) {
  return (
    <details>
      <summary>Encoding details</summary>
      <div className="sat-detail">
        {stats && (
          <dl className="sat-breakdown">
            <div>
              <dt>Edge clauses</dt>
              <dd>{amount(stats.edges)}</dd>
            </div>
            <div>
              <dt>Cardinality clauses</dt>
              <dd>{amount(stats.counterClauses)}</dd>
            </div>
            <div>
              <dt>Unit clauses for pins</dt>
              <dd>{count(pins)}</dd>
            </div>
          </dl>
        )}
        <p>
          DIMACS variables 1 through {count(n ** d)} represent vertices in lexicographic order. The
          last coordinate changes fastest. A sequential counter enforces the target.
        </p>
        <p>
          The first two vertices, <code>{vertexLabel(vertexFromId(1, n, d))}</code> and{' '}
          <code>{vertexLabel(vertexFromId(2, n, d))}</code>, share an edge. The clause{' '}
          <code>-1 -2 0</code> prevents selecting both.
        </p>
        <p>
          Load a solver model, a list of codewords or a saved JSON witness or proof. A saved JSON
          file restores its own graph, target and pins.
        </p>
      </div>
    </details>
  )
}

interface ConstraintProps {
  n: number
  d: number
  vertices?: Vertex[]
  custom: boolean
  text: string
  pinned: Vertex[]
  error?: string
  busy: boolean
  onChange: (text: string) => void
}

export function Constraints({
  n,
  d,
  vertices,
  custom,
  text,
  pinned,
  error,
  busy,
  onChange,
}: ConstraintProps) {
  const hasSet = vertices && vertices.length > 0
  const ids = new Set(pinned.map((v) => vertexId(v, n)))
  const allPinned =
    !!hasSet && pinned.length >= vertices.length && vertices.every((v) => ids.has(vertexId(v, n)))
  function toggleSet(on: boolean) {
    if (!vertices) return
    if (on) {
      const extra = vertices.filter((v) => !ids.has(vertexId(v, n)))
      onChange(formatVertices([...pinned, ...extra]))
    } else {
      const original = new Set(vertices.map((v) => vertexId(v, n)))
      onChange(formatVertices(pinned.filter((v) => !original.has(vertexId(v, n)))))
    }
  }
  return (
    <details>
      <summary>
        Additional constraints
        {error ? (
          <span>Check pins</span>
        ) : (
          pinned.length > 0 && <span>{count(pinned.length)} pinned</span>
        )}
      </summary>
      <div className="sat-detail">
        <p>
          Every solution must include the pinned vertices. An UNSAT result with pins rules out only
          sets that contain them.
        </p>
        <div className="pin-tools">
          {hasSet && (
            <label>
              <input
                type="checkbox"
                checked={allPinned}
                disabled={busy || !!error}
                onChange={(e) => toggleSet(e.target.checked)}
              />
              Pin all {count(vertices.length)} vertices in {custom ? 'your set' : 'the known set'}
            </label>
          )}
          {text && (
            <button type="button" className="link-btn" disabled={busy} onClick={() => onChange('')}>
              Clear pins
            </button>
          )}
        </div>
        <label htmlFor="sat-pins">
          Pinned vertices{' '}
          <span>
            One per line, {d} {d === 1 ? 'coordinate' : 'coordinates'} from 0 to {n - 1}
          </span>
        </label>
        <textarea
          id="sat-pins"
          aria-label="Pinned vertices"
          className="field"
          value={text}
          rows={4}
          spellCheck={false}
          placeholder={Array(d).fill(0).join(' ')}
          disabled={busy}
          aria-invalid={!!error}
          aria-describedby={error ? 'pin-error' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {error && (
          <p id="pin-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  )
}
