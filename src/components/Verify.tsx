import { useMemo, useRef, useState } from 'react'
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
import type { ExportResult } from '../sat/export.worker'
import { useWorkerTask } from './useWorkerTask'
import { cycles, powers, Power } from './common'
import type { Vertex } from '../math/cycles'
import { catalog } from '../data/catalog'
import { downloadText, estimate, vertexFromId } from '../sat/encoding'
import { MAX_SEARCH_VERTICES, type Problem, type Result } from '../sat/proof'
import type { CheckedResult, CheckRequest, CheckResponse } from '../sat/solver.worker'
import '../sat.css'

interface VerifyProps {
  n: number
  d: number
  vertices: Vertex[]
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
}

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
        {conflict ? <X /> : <Check />}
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

function Outcome({ problem, result, onOpen }: CheckedResult & Pick<VerifyProps, 'onOpen'>) {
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
        <Icon />
        {title}
      </h3>
      <p>{explain(problem, result)}</p>
      {result.status !== 'unknown' && (
        <div className="sat-actions">
          {result.status === 'sat' && (
            <button className="btn" onClick={() => onOpen(n, d, result.vertices)}>
              Open in Explorer <ArrowUpRight />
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
            <Download /> Save {result.status === 'sat' ? 'witness' : 'proof'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function Verify(props: VerifyProps) {
  const [n, setN] = useState(props.n)
  const [d, setD] = useState(props.d)
  const [target, setTarget] = useState(String(props.vertices.length || 1))
  const [pinned, setPinned] = useState<Vertex[]>([])
  const [result, setResult] = useState<Result>()
  const { task, run, cancel } = useWorkerTask()
  const busy = task !== null
  const [error, setError] = useState('')
  const upload = useRef<HTMLInputElement>(null)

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

  function check(file?: File) {
    reset()
    const request: CheckRequest = { problem, file }
    if (
      !file &&
      sameGraph &&
      props.vertices.length >= k &&
      (!pinned.length || pinned === props.vertices)
    ) {
      request.candidate = props.vertices
    } else if (!file && !pinned.length) {
      request.catalogBase = new URL(import.meta.env.BASE_URL, document.baseURI).href
    }
    run<CheckRequest, CheckResponse>({
      name: 'check',
      start: () =>
        new Worker(new URL('../sat/solver.worker.ts', import.meta.url), { type: 'module' }),
      request,
      complete(data) {
        if ('error' in data) return setError(data.error)
        if (file) {
          setN(data.problem.n)
          setD(data.problem.d)
          setTarget(String(data.problem.k))
          setPinned(data.problem.pinned ?? [])
        }
        setResult(data.result)
      },
      failed: () => setError('The checker stopped before reaching a result.'),
    })
  }

  function exportCnf() {
    setError('')
    run<Problem, ExportResult>({
      name: 'export',
      start: () =>
        new Worker(new URL('../sat/export.worker.ts', import.meta.url), { type: 'module' }),
      request: problem,
      complete(data) {
        if ('error' in data) return setError(data.error)
        downloadText(`c${n}-${d}-k${k}.cnf`, data.cnf)
      },
      failed: () => setError('Could not create the DIMACS file.'),
    })
  }

  return (
    <main className="page sat-page">
      <h1>Independent set verification</h1>

      <div className="sat-layout">
        <section className="sat-problem">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (valid && !busy) check()
            }}
          >
            <h2 className="sat-query">
              {pinned.length ? (
                <>Can a set of at least {valid ? count(k) : 'k'} include all pins?</>
              ) : (
                <>
                  Is <i>α</i>(<Power n={n} d={d} />) ≥ {valid ? count(k) : 'k'}?
                </>
              )}
            </h2>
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
                  : 'No Explorer vertices to pin for this graph'}
            </label>
            <div className="sat-actions">
              <button className="btn primary" disabled={!valid || busy} type="submit">
                {task === 'check' ? 'Checking…' : 'Check target'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                title="Open a JSON witness or proof, SAT model or coordinate list"
                onClick={() => upload.current?.click()}
              >
                <FileUp /> Load result
              </button>
              {task === 'check' && (
                <button type="button" className="link-btn" onClick={cancel}>
                  Cancel
                </button>
              )}
              <input
                ref={upload}
                hidden
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) check(file)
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
            ) : n ** d > MAX_SEARCH_VERTICES ? (
              <p className="sat-help">
                Local search supports graphs of up to {MAX_SEARCH_VERTICES} vertices. You can still
                check a witness or load a proof.
              </p>
            ) : null}
          </div>
        </section>

        <section className="sat-encoding">
          <h2>SAT encoding</h2>
          {stats ? (
            <>
              <dl className="sat-stats">
                <div>
                  <dt>Edge clauses</dt>
                  <dd>{count(stats.edges)}</dd>
                </div>
                <div>
                  <dt>Cardinality clauses</dt>
                  <dd>{count(stats.counterClauses)}</dd>
                </div>
                {!!pinned.length && (
                  <div>
                    <dt>Pinned vertices</dt>
                    <dd>{count(pinned.length)}</dd>
                  </div>
                )}
                <div>
                  <dt>Total clauses</dt>
                  <dd>{count(stats.clauses)}</dd>
                </div>
                <div>
                  <dt>Variables</dt>
                  <dd>{count(stats.variables)}</dd>
                </div>
              </dl>
              {k > stats.vertices && (
                <p>The target exceeds the graph order. The formula contains an empty clause.</p>
              )}
              <button className="btn" disabled={!stats.allowed || busy} onClick={exportCnf}>
                <Download /> {task === 'export' ? 'Preparing CNF…' : 'Download DIMACS CNF'}
              </button>
              {task === 'export' && (
                <button type="button" className="link-btn cancel-export" onClick={cancel}>
                  Cancel
                </button>
              )}
              {stats.reason && <p className="sat-limit">{stats.reason}</p>}
            </>
          ) : (
            <p>Enter a positive whole number for the target.</p>
          )}
          <details>
            <summary>Edge clause</summary>
            <EdgeClause key={`${n}-${d}`} n={n} d={d} />
          </details>
        </section>
      </div>
    </main>
  )
}
