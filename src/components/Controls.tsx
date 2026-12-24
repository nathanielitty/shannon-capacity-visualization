import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { defaultConstruction } from '../data/catalog'
import { type Bound, type WordSet } from '../data/bounds'
import { MATRIX_LIMIT } from '../math/matrix'
import type { Vertex } from '../math/cycles'
import { count, cycles, decimal, Power, powers, vertexLabel } from './common'
import { Selector, Source } from './Library'

export interface ExplorerProps {
  bound: Bound
  words?: WordSet
  custom: boolean
  full: boolean
  toggleFull: () => void
  initialLayer?: number
  initialTable: boolean
  failed: boolean
  showWords: boolean
  closeWords: () => void
  retry: () => void
  choose: (n: number, d: number) => void
  check: () => void
  update: () => void
  onEdit: (v: Vertex[]) => void
}
export type Panel = 'bounds' | 'matrix' | 'words'

export function LayerStepper({
  fixed,
  step,
  canStep,
}: {
  fixed: Vertex
  step: (direction: -1 | 1) => void
  canStep: boolean
}) {
  if (!fixed.length) return null
  return (
    <div className="layer-stepper">
      <button
        className="icon-btn"
        aria-label="Previous occupied layer"
        disabled={!canStep}
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </button>
      <span aria-live="polite">Layer {fixed.length === 1 ? fixed[0] : vertexLabel(fixed)}</span>
      <button
        className="icon-btn"
        aria-label="Next occupied layer"
        disabled={!canStep}
        onClick={() => step(1)}
      >
        <ChevronRight />
      </button>
    </div>
  )
}

type ControlProps = ExplorerProps & { open: (panel: Panel) => void }
export function Parameters({ bound, words, custom, choose, failed, retry, open }: ControlProps) {
  const { n, d } = bound
  const size = words?.size ?? 0
  return (
    <section className="lookup-fields" aria-label="Independent set">
      <div className="lookup-params">
        <Selector label="Cycle length" value={n} options={cycles} set={(x) => choose(x, d)} />
        <Selector label="Strong power" value={d} options={powers} set={(x) => choose(n, x)} />
      </div>
      <div className="result" aria-live="polite">
        {words ? (
          <>
            <h1
              className="bound-formula"
              aria-label={
                custom
                  ? 'Custom set of ' + size + ' vertices'
                  : 'Independence number of C' + n + ' power ' + d + ' is at least ' + size
              }
            >
              {custom ? (
                <>
                  |<i>S</i>| ={' '}
                </>
              ) : (
                <>
                  <i>α</i>(<Power n={n} d={d} />) ≥{' '}
                </>
              )}
              <button onClick={() => open('words')} disabled={!size} title="View codewords">
                {count(size)}
              </button>
            </h1>
            <div className="byline">
              {custom ? (
                <>
                  Custom set ·{' '}
                  <button className="link-btn" onClick={() => choose(n, d)}>
                    Restore original
                  </button>
                </>
              ) : (
                <Source {...bound} />
              )}
            </div>
          </>
        ) : failed ? (
          <p role="alert">
            Could not verify this set.{' '}
            <button className="link-btn" onClick={retry}>
              Try again
            </button>
          </p>
        ) : (
          <p role="status">Checking codewords…</p>
        )}
      </div>
    </section>
  )
}

export function Resources({ bound, words, custom, check, open, choose }: ControlProps) {
  const { n, d } = bound
  const total = n ** d
  const edges = BigInt(total) * BigInt((3 ** d - 1) / 2)
  const reset = n !== defaultConstruction.n || d !== defaultConstruction.d
  return (
    <section className="resources" aria-label="Construction data">
      <div className="data-links">
        <button className="link-btn" disabled={!words?.size} onClick={() => open('words')}>
          Codewords
        </button>
        {total <= MATRIX_LIMIT && (
          <button className="link-btn" onClick={() => open('matrix')}>
            Adjacency matrix
          </button>
        )}
      </div>
      <div className="lookup-actions">
        <button className="link-btn" onClick={() => open('bounds')}>
          Independence numbers
        </button>
        <button className="link-btn" onClick={check}>
          Check a set
        </button>
      </div>
      <details className="graph-details">
        <summary>Graph details</summary>
        <div>
          <p className="graph-counts">
            {count(total)} vertices · {count(edges)} edges
          </p>
          {!!words?.size && <p>Capacity lower bound ≈ {decimal(words.size ** (1 / d))}</p>}
          {!custom && bound.parts.length === 1 && <p>{bound.parts[0].name}</p>}
          <div className="detail-tools">
            {words?.vertices && <a href="#sat">Verify with SAT</a>}
            {reset && (
              <button
                className="link-btn"
                onClick={() => choose(defaultConstruction.n, defaultConstruction.d)}
              >
                <RotateCcw />
                Reset graph
              </button>
            )}
          </div>
        </div>
      </details>
    </section>
  )
}
