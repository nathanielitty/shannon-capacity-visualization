import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  CircleHelp,
  CircleX,
  Download,
  FileUp,
  X,
} from 'lucide-react'
import type { Vertex } from '../math/cycles'
import { catalog, loadVertices } from '../data/catalog'
import { downloadText, encode, estimate, vertexFromId } from '../sat/encoding'
import { MAX_SEARCH_VERTICES, type Problem, type Result } from '../sat/proof'
import type { CheckedResult, CheckRequest, CheckResponse } from '../sat/solver.worker'
import '../sat.css'

interface SatLabProps {
  n: number
  d: number
  vertices: Vertex[]
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
  onImport: () => void
}

const cycles = [5, 7, 9, 11, 13, 15]
const powers = Array.from({ length: 10 }, (_, i) => i + 1)
const count = (x: number) =>
  Number.isSafeInteger(x) ? x.toLocaleString('en-US') : `≈${x.toExponential(3)}`

function EdgeClause({ n, d }: Pick<Problem, 'n' | 'd'>) {
  const [a, setA] = useState(true)
  const [b, setB] = useState(false)
  const conflict = a && b
  return (
    <figure className="sat-demo" data-conflict={conflict}>
      <div className="sat-edge">
        <button
          type="button"
          aria-label="Select vertex 1"
          aria-pressed={a}
          onClick={() => setA(!a)}
        >
          x₁
        </button>
        <span className="sat-logic">¬x₁ ∨ ¬x₂</span>
        <button
          type="button"
          aria-label="Select vertex 2"
          aria-pressed={b}
          onClick={() => setB(!b)}
        >
          x₂
        </button>
        {[1, 2].map((id) => {
          const word = vertexFromId(id, n, d)
          return (
            <code key={id} title={word.join(',')}>
              ({d > 4 ? [0, '…', word.at(-1)].join(',') : word.join(',')})
            </code>
          )
        })}
      </div>
      <figcaption className="sat-clause-state" role="status">
        {conflict ? <X size={15} /> : <Check size={15} />}
        {conflict ? 'Both ends are selected. The clause fails.' : 'Edge clause satisfied'}
      </figcaption>
    </figure>
  )
}

function explain(problem: Problem, result: Result) {
  const { n, d, pinned } = problem
  if (result.status === 'unknown') return result.reason
  if (result.status === 'sat') {
    if (result.vertices.length === 1) return 'Verified a single vertex.'
    return `Verified ${count(result.vertices.length)} distinct vertices with no edges between them.${pinned?.length ? ' All pins are included.' : ''}`
  }
  const proof = result.proof
  switch (proof.kind) {
    case 'slices':
      return d === 1
        ? `At most ${count(proof.bounds[d])} vertices fit. Each chosen vertex needs an unchosen neighbor clockwise.`
        : `Two adjacent slices hold at most ${count(proof.bounds[d - 1])} vertices together. Counting each vertex twice across ${n} pairs gives an upper bound of ${count(proof.bounds[d])}.`
    case 'conflict':
      return `Pinned vertices ${proof.edge.join(' and ')} share an edge.`
    case 'tree':
      if (
        pinned?.length &&
        proof.steps.length === 1 &&
        Array.isArray(proof.steps[0]) &&
        !proof.steps[0].length
      ) {
        return 'Every remaining vertex touches a pin. To check whether a larger set exists, unpin these vertices and try the same target.'
      }
      return `The checker replayed ${count(proof.steps.length)} search ${proof.steps.length === 1 ? 'node' : 'nodes'}. Each branch ends with too few cliques to reach the target. At most one vertex fits in each clique.`
  }
}

function Outcome({ problem, result, onOpen }: CheckedResult & Pick<SatLabProps, 'onOpen'>) {
  const { n, d, k, pinned } = problem
  const Icon =
    result.status === 'sat' ? CircleCheck : result.status === 'unsat' ? CircleX : CircleHelp
  const title =
    result.status === 'sat'
      ? 'SAT'
      : result.status === 'unknown'
        ? 'Undecided'
        : pinned?.length
          ? 'UNSAT with these pins'
          : 'UNSAT'
  return (
    <div className="sat-outcome" data-result={result.status}>
      <h3>
        <Icon size={19} />
        {title}
      </h3>
      <p>{explain(problem, result)}</p>
      {result.status !== 'unknown' && (
        <div className="sat-actions">
          {result.status === 'sat' && (
            <button className="btn" onClick={() => onOpen(n, d, result.vertices)}>
              Open in Explorer <ArrowUpRight size={15} />
            </button>
          )}
          <button
            className="btn"
            onClick={() =>
              downloadText(
                `c${n}-${d}-k${k}-${result.status}.json`,
                JSON.stringify({ problem, result }),
              )
            }
          >
            <Download size={15} /> Save {result.status === 'sat' ? 'witness' : 'proof'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function SatLab(props: SatLabProps) {
  const [n, setN] = useState(props.n)
  const [d, setD] = useState(props.d)
  const [target, setTarget] = useState(String(props.vertices.length || 1))
  const [pinned, setPinned] = useState<Vertex[]>([])
  const [result, setResult] = useState<Result>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  const active = useRef<Worker | null>(null)
  useEffect(() => () => active.current?.terminate(), [])

  const k = Number(target)
  const valid = Number.isSafeInteger(k) && k > 0
  const problem = { n, d, k, pinned }
  const stats = useMemo(() => (valid ? estimate(n, d, k, pinned) : null), [n, d, k, pinned, valid])
  const sameGraph = n === props.n && d === props.d

  function reset() {
    setResult(undefined)
    setError('')
  }

  function changeGraph(nextN: number, nextD: number) {
    setN(nextN)
    setD(nextD)
    setPinned([])
    const construction = catalog.find((c) => c.n === nextN && c.d === nextD)
    let bound = 1
    for (let i = 0; i < nextD; i++) bound = Math.floor((nextN * bound) / 2)
    setTarget(
      String(
        nextN === props.n && nextD === props.d
          ? props.vertices.length || 1
          : (construction?.size ?? bound),
      ),
    )
    reset()
  }

  async function run(file?: File) {
    reset()
    setBusy(true)
    function finish() {
      active.current?.terminate()
      active.current = null
      setBusy(false)
    }
    function failed() {
      finish()
      setError('The local checker could not finish. Try a smaller graph or a different file.')
    }
    try {
      const worker = new Worker(new URL('../sat/solver.worker.ts', import.meta.url), {
        type: 'module',
      })
      active.current = worker
      worker.onerror = failed
      worker.onmessage = ({ data }: MessageEvent<CheckResponse>) => {
        finish()
        if ('error' in data) return setError(data.error)
        if (file) {
          setN(data.problem.n)
          setD(data.problem.d)
          setTarget(String(data.problem.k))
          setPinned(data.problem.pinned ?? [])
        }
        setResult(data.result)
      }

      const request: CheckRequest = { problem, file }
      if (
        !file &&
        sameGraph &&
        props.vertices.length >= k &&
        (!pinned.length || pinned === props.vertices)
      ) {
        request.candidate = props.vertices
      } else if (!file && !pinned.length) {
        const known = catalog.find((c) => c.n === n && c.d === d && c.size >= k)
        if (known) {
          // If the catalog is offline, fall back to a local search.
          request.candidate = await loadVertices(known).catch(() => undefined)
        }
      }
      if (active.current === worker) worker.postMessage(request)
    } catch {
      failed()
    }
  }

  return (
    <main className="page sat-page">
      <h1>SAT Lab</h1>
      <p className="lede">
        Can you choose at least <span className="math">k</span> vertices without taking both ends of
        an edge?
      </p>

      <div className="sat-layout">
        <section className="sat-problem">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (valid && !busy) void run()
            }}
          >
            <h2>Decision problem</h2>
            <div className="sat-controls">
              <label>
                Cycle length
                <select
                  disabled={busy}
                  value={n}
                  className="field"
                  onChange={(e) => changeGraph(+e.target.value, d)}
                >
                  {cycles.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Power
                <select
                  disabled={busy}
                  value={d}
                  className="field"
                  onChange={(e) => changeGraph(n, +e.target.value)}
                >
                  {powers.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Target k
                <input
                  disabled={busy}
                  type="number"
                  className="field"
                  value={target}
                  min="1"
                  required
                  onChange={(e) => {
                    setTarget(e.target.value)
                    reset()
                  }}
                />
              </label>
            </div>
            <label className="sat-pin">
              <input
                type="checkbox"
                checked={!!pinned.length}
                disabled={busy || (!pinned.length && (!sameGraph || !props.vertices.length))}
                onChange={(e) => {
                  setPinned(e.target.checked ? props.vertices : [])
                  reset()
                }}
              />
              {pinned.length && pinned !== props.vertices
                ? `Keep ${count(pinned.length)} pins from the file`
                : sameGraph && props.vertices.length
                  ? `Pin all ${count(props.vertices.length)} vertices from Explorer`
                  : 'Open a set on this graph in Explorer to pin it'}
            </label>
            <div className="sat-actions">
              <button className="btn primary" disabled={!valid || busy} type="submit">
                {busy ? 'Checking…' : 'Check target'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => upload.current?.click()}
              >
                <FileUp size={16} /> Load result
              </button>
              <input
                ref={upload}
                hidden
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void run(file)
                  event.target.value = ''
                }}
              />
            </div>
          </form>

          <div className="sat-report" aria-live="polite">
            {error ? (
              <p role="alert">{error}</p>
            ) : result ? (
              <Outcome problem={problem} result={result} onOpen={props.onOpen} />
            ) : (
              <div>
                <h3>How it works</h3>
                <p>
                  The checker tries known constructions first. For graphs with up to{' '}
                  {MAX_SEARCH_VERTICES} vertices, it can also search for a set or prove that none
                  fits. An undecided result means the search stopped without a proof.
                </p>
                <p>
                  Load a saved JSON proof to replay it, or check a SAT model or coordinate list
                  against the current target.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="sat-encoding">
          <h2>SAT encoding</h2>
          <p>
            Each vertex has a Boolean variable. Select either end of this edge to see when the
            clause holds.
          </p>
          <EdgeClause key={`${n}-${d}`} n={n} d={d} />
          {stats ? (
            <>
              <p>
                {k > stats.vertices
                  ? 'The target exceeds the number of vertices, so the formula includes an empty clause.'
                  : `The formula includes ${count(stats.edges)} edge clauses and a counter requiring at least ${count(k)} selected ${k === 1 ? 'vertex' : 'vertices'}.`}
                {pinned.length
                  ? ` Unit clauses fix ${count(pinned.length)} pinned ${pinned.length === 1 ? 'vertex' : 'vertices'}.`
                  : ''}
              </p>
              <dl className="sat-stats">
                <div>
                  <dt>Variables</dt>
                  <dd>{count(stats.variables)}</dd>
                </div>
                <div>
                  <dt>Clauses</dt>
                  <dd>{count(stats.clauses)}</dd>
                </div>
              </dl>
              <button
                className="btn"
                disabled={!stats.allowed || busy}
                onClick={() => downloadText(`c${n}-${d}-k${k}.cnf`, encode(n, d, k, pinned).cnf)}
              >
                <Download size={16} /> Download DIMACS CNF
              </button>
              {stats.reason && <p className="sat-limit">{stats.reason}</p>}
            </>
          ) : (
            <p>Enter a positive whole number for the target.</p>
          )}
        </section>
      </div>
    </main>
  )
}
