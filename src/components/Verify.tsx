import { useMemo, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { amount, Constraints, EncodingDetails } from './SatDetails'
import { Selector } from './Library'
import { useConstruction } from '../data/useConstruction'
import type { ExportResult } from '../sat/export.worker'
import { useWorkerTask } from './useWorkerTask'
import { count, cycles, powers, Power, vertexLabel } from './common'
import type { Vertex } from '../math/cycles'
import { boundFor, type WordSet, type Bound } from '../data/bounds'
import { downloadText, estimate, formatVertices, parsePins, vertexFromId } from '../sat/encoding'
import { MAX_SEARCH_VERTICES, searchNodeLimit, type Problem, type Result } from '../sat/proof'
import type { CheckOutcome, CheckRequest, CheckResponse } from '../sat/solver.worker'
import '../sat.css'

interface VerifyProps {
  initial: Bound
  current?: WordSet
  custom: boolean
  onOpen: (n: number, d: number, vertices?: Vertex[]) => void
}

function methodLabel({ method, result }: CheckOutcome, custom: boolean) {
  const set = custom ? 'your set' : 'the known construction'
  switch (method) {
    case 'construction':
      return `Verified ${set} without a search.`
    case 'translated':
      return `Verified a translation of ${set} that includes every pin.`
    case 'file':
      return result.status === 'unsat'
        ? 'Replayed the uploaded proof.'
        : 'Verified the uploaded witness.'
    case 'direct':
      return result.status === 'unknown'
        ? 'Search unavailable.'
        : 'Resolved directly without a search.'
    case 'search':
      return `Local search visited ${count(result.nodes)} ${result.nodes === 1 ? 'node' : 'nodes'}.`
  }
}

function explain(problem: Problem, result: Result) {
  const { n, d, pinned } = problem
  if (result.status === 'unknown') return result.reason
  if (result.status === 'sat') {
    if (result.vertices.length === 1) return 'Verified a single vertex.'
    return `The set contains ${count(result.vertices.length)} distinct vertices with no edges between them.`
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
        return 'Every remaining vertex touches a pin. This set is maximal. A larger set could still exist with different vertices.'
      }
      return 'Each branch ends with too few cliques to reach the target. At most one vertex fits in each clique.'
  }
}

function Outcome({
  outcome,
  onOpen,
  custom,
  available,
}: { outcome: CheckOutcome; available?: number } & Pick<VerifyProps, 'onOpen' | 'custom'>) {
  const { problem, result } = outcome
  const { n, d, k, pinned } = problem
  const knownMeetsTarget = !pinned?.length && available !== undefined && available >= k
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
      <h2>{title}</h2>
      <p>
        {methodLabel(outcome, custom)}{' '}
        {outcome.method === 'search' && result.status === 'unknown' && knownMeetsTarget ? (
          <>
            The search reached its limit. <strong>Verify set</strong> checks the existing{' '}
            {count(available)}-vertex set separately.
          </>
        ) : (
          explain(problem, result)
        )}
      </p>
      {result.status !== 'unknown' && (
        <div className="sat-actions">
          {result.status === 'sat' && (
            <button
              className="link-btn"
              onClick={() =>
                onOpen(
                  n,
                  d,
                  outcome.method === 'construction' && !custom ? undefined : result.vertices,
                )
              }
            >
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
  const custom = props.custom && bound === props.initial
  // Paged sets have a known size even when their vertices aren't materialized.
  const initialTarget = (props.current?.size ?? props.initial.size) || 1
  const [target, setTarget] = useState(String(initialTarget))
  const [pinText, setPinText] = useState('')
  const { pinned, pinError } = useMemo(() => {
    try {
      return { pinned: parsePins(pinText, n, d) }
    } catch (error) {
      return {
        pinned: [],
        pinError: error instanceof Error ? error.message : 'Invalid coordinates.',
      }
    }
  }, [pinText, n, d])
  const [outcome, setOutcome] = useState<CheckOutcome>()
  const { task, run, cancel } = useWorkerTask()
  const busy = task !== null
  const [error, setError] = useState('')
  const upload = useRef<HTMLInputElement>(null)

  const k = Number(target)
  const valid = Number.isSafeInteger(k) && k > 0
  const problem = { n, d, k, pinned }
  const stats = useMemo(
    () => (valid && !pinError ? estimate(n, d, k, pinned) : undefined),
    [n, d, k, pinned, pinError, valid],
  )
  const canSearch = n ** d <= MAX_SEARCH_VERTICES
  const pending = !words && !checked
  const report = useRef<HTMLDivElement>(null)

  function reset() {
    setOutcome(undefined)
    setError('')
  }

  function changePins(text: string) {
    setPinText(text)
    reset()
  }

  function changeGraph(nextN: number, nextD: number) {
    const next = boundFor(nextN, nextD)
    setBound(next)
    changePins('')
    setTarget(String(next === props.initial ? initialTarget : next.size))
  }

  function check(request: CheckRequest) {
    reset()
    run<CheckRequest, CheckResponse>({
      name: request.mode,
      start: () =>
        new Worker(new URL('../sat/solver.worker.ts', import.meta.url), { type: 'module' }),
      request,
      complete(data) {
        requestAnimationFrame(() => report.current?.scrollIntoView({ block: 'nearest' }))
        if ('error' in data) return setError(data.error)
        if (data.method === 'file') {
          setBound(boundFor(data.problem.n, data.problem.d))
          setTarget(String(data.problem.k))
          setPinText(formatVertices(data.problem.pinned ?? []))
        }
        setOutcome(data)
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
      <h1 className="sat-query">
        {pinned.length ? (
          <>
            Independent set of size ≥ <span>{valid ? count(k) : 'k'}</span> with{' '}
            {count(pinned.length)} {pinned.length === 1 ? 'pin' : 'pins'}?
          </>
        ) : (
          <>
            Is <i>α</i>(<Power n={n} d={d} />) ≥ <span>{valid ? count(k) : 'k'}</span>?
          </>
        )}
      </h1>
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
      <div className="sat-actions">
        <button className="btn primary" disabled={!stats?.allowed || busy} onClick={exportCnf}>
          <Download /> {task === 'export' ? 'Preparing CNF…' : 'Download DIMACS CNF'}
        </button>
        <button
          className="link-btn"
          disabled={busy || !!pinError}
          title="Open a JSON witness or proof, SAT model or coordinate list"
          onClick={() => upload.current?.click()}
        >
          <Upload /> {task === 'file' ? 'Verifying…' : 'Load result'}
        </button>
        <input
          ref={upload}
          hidden
          type="file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) check({ mode: 'file', problem, file })
            e.target.value = ''
          }}
        />
        {busy && (
          <button className="link-btn" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      {!valid && <p role="alert">Enter a positive whole number for the target.</p>}
      {stats?.reason && <p className="sat-limit">{stats.reason}</p>}
      {stats && k > stats.vertices && (
        <p className="sat-limit">
          The target exceeds the graph order. The formula contains an empty clause.
        </p>
      )}

      <dl className="sat-stats">
        <div>
          <dt>Vertices</dt>
          <dd>{count(n ** d)}</dd>
        </div>
        <div>
          <dt>Variables</dt>
          <dd>{stats ? amount(stats.variables) : '—'}</dd>
        </div>
        <div>
          <dt>Clauses</dt>
          <dd>{stats ? amount(stats.clauses) : '—'}</dd>
        </div>
      </dl>
      <section className="sat-checks" aria-label="Local checks">
        <div>
          <span>{custom ? 'Your set' : 'Known construction'}</span>
          <span>
            {pending ? 'Loading…' : !words ? 'Unavailable' : count(words.size) + ' vertices'}
          </span>
          {checked && !words ? (
            <button className="link-btn" onClick={retry}>
              Try again
            </button>
          ) : words && words.size < k ? (
            <span className="check-limit">Below target</span>
          ) : words && !vertices ? (
            <span className="check-limit">Too large to verify</span>
          ) : (
            <button
              className="link-btn"
              disabled={busy || !stats || !vertices?.length}
              onClick={() => vertices && check({ mode: 'verify', problem, candidate: vertices })}
            >
              {task === 'verify' ? 'Verifying…' : 'Verify set'}
            </button>
          )}
        </div>
        <div>
          <span>{canSearch ? 'Bounded search' : 'Direct checks'}</span>
          <span>
            {canSearch ? count(searchNodeLimit(n ** d)) + ' nodes max.' : 'Pins and bounds only'}
          </span>
          <button
            className="link-btn"
            disabled={busy || !stats}
            onClick={() => check({ mode: 'search', problem })}
          >
            {task === 'search'
              ? canSearch
                ? 'Searching…'
                : 'Checking…'
              : canSearch
                ? 'Run search'
                : 'Check'}
          </button>
        </div>
        {!canSearch && (
          <p className="sat-limit">
            Local search is limited to {count(MAX_SEARCH_VERTICES)} vertices.
          </p>
        )}
      </section>
      <div ref={report} className="sat-report" aria-live="polite">
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          outcome && (
            <Outcome
              outcome={outcome}
              available={vertices?.length}
              custom={custom}
              onOpen={props.onOpen}
            />
          )
        )}
      </div>
      <Constraints
        n={n}
        d={d}
        vertices={vertices}
        custom={custom}
        pinned={pinned}
        text={pinText}
        error={pinError}
        onChange={changePins}
        busy={busy}
      />
      <EncodingDetails n={n} d={d} stats={stats} pins={pinned.length} />
    </main>
  )
}
