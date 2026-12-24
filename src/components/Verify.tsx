import { useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import PinBoard from './PinBoard'
import { Selector } from './Library'
import { useConstruction } from '../data/useConstruction'
import type { ExportResult } from '../sat/export.worker'
import { useWorkerTask } from './useWorkerTask'
import { cycles, powers, Power, vertexLabel } from './common'
import type { Vertex } from '../math/cycles'
import { boundFor, wordSet, type WordSet, type Bound } from '../data/bounds'
import { downloadText, estimate, vertexFromId, vertexId } from '../sat/encoding'
import { MAX_SEARCH_VERTICES, type Problem, type Result } from '../sat/proof'
import type { CheckedResult, CheckRequest, CheckResponse } from '../sat/solver.worker'
import '../sat.css'

interface VerifyProps {
  initial: Bound
  current?: WordSet
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
}

const count = (x: number) =>
  Number.isSafeInteger(x) ? x.toLocaleString('en-US') : `≈${x.toExponential(3)}`

function EdgeClause({
  n,
  d,
  pinned,
  toggle,
  busy,
}: {
  n: number
  d: number
  pinned: Set<number>
  toggle: (word: Vertex) => void
  busy: boolean
}) {
  const conflict = pinned.has(1) && pinned.has(2)
  return (
    <details>
      <summary>Edge clause</summary>
      <figure className="sat-demo" data-conflict={conflict}>
        <div className="sat-edge">
          {[1, 2].map((id) => {
            const word = vertexFromId(id, n, d)
            return (
              <button
                key={id}
                aria-label={'Select vertex ' + id}
                aria-pressed={pinned.has(id)}
                disabled={busy}
                onClick={() => toggle(word)}
                title={'(' + word.join(', ') + ')'}
              >
                <span>
                  x<sub>{id}</sub>
                </span>
                <code>({d > 4 ? [0, '…', word.at(-1)].join(',') : word.join(',')})</code>
              </button>
            )
          })}
          <span className="sat-logic">¬x₁ ∨ ¬x₂</span>
        </div>
        <figcaption className="sat-clause-state" role="status">
          {conflict
            ? 'Both endpoints are pinned. The clause fails.'
            : pinned.has(1)
              ? 'Pinning x₁ forces x₂ to be false.'
              : pinned.has(2)
                ? 'Pinning x₂ forces x₁ to be false.'
                : 'At most one endpoint can belong to the set.'}
        </figcaption>
      </figure>
    </details>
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
      return `Pinned vertices ${proof.edge.map((id) => vertexLabel(vertexFromId(id, n, d))).join(' and ')} share an edge.`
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
      <h3>{title}</h3>
      <p>{explain(problem, result)}</p>
      {result.status !== 'unknown' && (
        <div className="sat-actions">
          {result.status === 'sat' && (
            <button className="link-btn" onClick={() => onOpen(n, d, result.vertices)}>
              Show on graph
            </button>
          )}
          <button
            className="link-btn"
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
  const [bound, setBound] = useState(props.initial)
  const { n, d } = bound
  const supplied = bound === props.initial ? props.current : undefined
  const { words: loaded, checked, retry } = useConstruction(bound, !supplied)
  const words = supplied ?? loaded
  const vertices = words?.vertices
  const [fixed, setFixed] = useState<Vertex>(() => Array(Math.max(0, d - 2)).fill(0))
  // Paged sets have a known size even when their vertices aren't materialized.
  const initialTarget = (props.current?.size ?? props.initial.size) || 1
  const [target, setTarget] = useState(String(initialTarget))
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
  const pinnedIds = useMemo(() => new Set(pinned.map((v) => vertexId(v, n))), [pinned, n])
  const witness = useMemo(
    () => (result?.status === 'sat' ? wordSet([result.vertices]) : undefined),
    [result],
  )
  const allPinned =
    !!vertices?.length &&
    (vertices === pinned ||
      (pinned.length >= vertices.length && vertices.every((v) => pinnedIds.has(vertexId(v, n)))))
  const pending = !words && !checked

  function reset() {
    setResult(undefined)
    setError('')
  }

  function pins(next: Vertex[]) {
    setPinned(next)
    reset()
  }

  function toggleSet(on: boolean) {
    if (!vertices) return
    if (on) {
      pins(
        pinned.length
          ? [...pinned, ...vertices.filter((v) => !pinnedIds.has(vertexId(v, n)))]
          : vertices,
      )
    } else {
      const ids = new Set(vertices.map((v) => vertexId(v, n)))
      pins(pinned.filter((v) => !ids.has(vertexId(v, n))))
    }
  }

  function toggle(word: Vertex) {
    const id = vertexId(word, n)
    setFixed(word.slice(2))
    pins(pinnedIds.has(id) ? pinned.filter((v) => vertexId(v, n) !== id) : [...pinned, word])
  }

  function changeGraph(nextN: number, nextD: number) {
    const next = boundFor(nextN, nextD)
    setBound(next)
    setFixed(Array(Math.max(0, nextD - 2)).fill(0))
    pins([])
    setTarget(String(next === props.initial ? initialTarget : next.size))
  }

  function check(file?: File) {
    reset()
    const request: CheckRequest = { problem, file }
    if (!file && vertices && vertices.length >= k) {
      request.candidate = vertices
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
          setBound(boundFor(data.problem.n, data.problem.d))
          setFixed(
            (
              data.problem.pinned?.[0] ??
              (data.result.status === 'sat' ? data.result.vertices[0] : null)
            )?.slice(2) ?? Array(Math.max(0, data.problem.d - 2)).fill(0),
          )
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
    <main className="reference sat-page">
      <PinBoard
        key={n + '-' + d}
        problem={problem}
        fixed={fixed}
        setFixed={setFixed}
        words={witness ?? words}
        loading={pending && !witness}
        toggle={toggle}
        clear={() => pins([])}
        busy={busy}
      />
      <section className="sat-problem">
        <h1 className="sat-query">
          {pinned.length ? (
            <>
              |<i>S</i>| ≥ <span>{valid ? count(k) : 'k'}</span> with {count(pinned.length)}{' '}
              {pinned.length === 1 ? 'pin' : 'pins'}?
            </>
          ) : (
            <>
              Is <i>α</i>(<Power n={n} d={d} />) ≥ <span>{valid ? count(k) : 'k'}</span>?
            </>
          )}
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid && !busy && !pending) check()
          }}
        >
          <div className="sat-controls">
            <Selector
              label="Cycle length"
              value={n}
              options={cycles}
              set={(x) => changeGraph(x, d)}
              disabled={busy}
            />
            <Selector
              label="Power"
              value={d}
              options={powers}
              set={(x) => changeGraph(n, x)}
              disabled={busy}
            />
            <label className="lookup-select">
              Target <i>k</i>
              <input
                disabled={busy}
                type="number"
                className={target.length > 6 ? 'field wide' : 'field'}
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
          <div className="sat-pins">
            {!!vertices?.length && (
              <label className="sat-pin">
                <input
                  type="checkbox"
                  checked={allPinned}
                  disabled={busy}
                  onChange={(e) => toggleSet(e.target.checked)}
                />
                Pin all {count(vertices.length)} original vertices
              </label>
            )}
            {checked && !words && (
              <span role="alert">
                Could not load the set.{' '}
                <button type="button" className="link-btn" onClick={retry}>
                  Try again
                </button>
              </span>
            )}
          </div>
          <div className="sat-actions">
            <button className="btn primary" disabled={!valid || busy || pending} type="submit">
              {task === 'check' ? 'Checking…' : 'Check target'}
            </button>
            <button
              type="button"
              className="link-btn"
              disabled={busy}
              title="Open a JSON witness or proof, SAT model or coordinate list"
              onClick={() => upload.current?.click()}
            >
              Load result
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
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) check(file)
                e.target.value = ''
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
              Local search is limited to {count(MAX_SEARCH_VERTICES)} vertices. You can still check
              a witness or load a proof.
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
                <dt>Variables</dt>
                <dd>{count(stats.variables)}</dd>
              </div>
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
            </dl>
            {k > stats.vertices && (
              <p>The target exceeds the graph order. The formula contains an empty clause.</p>
            )}
            <button className="link-btn" disabled={!stats.allowed || busy} onClick={exportCnf}>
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
        <EdgeClause n={n} d={d} pinned={pinnedIds} toggle={toggle} busy={busy} />
      </section>
    </main>
  )
}
