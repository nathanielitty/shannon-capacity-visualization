import { Check, RotateCcw, Download, ExternalLink, List, Upload } from 'lucide-react'
import { type Construction, defaultConstruction } from '../data/catalog'
import type { Vertex } from '../math/cycles'
import { downloadText, formatVertices } from '../sat/encoding'
import { boundFor, usesTeamResult } from '../data/bounds'
import { count, decimal, Stepper, cycles, powers } from './common'

export interface Graph {
  n: number
  d: number
  vertices: Vertex[]
  custom?: boolean
}
export interface ExplorerProps extends Graph {
  initialLayer?: number
  initialTable: boolean
  active: boolean
  load: (n: number, d: number) => void
  onImport: () => void
  onEdit: (v: Vertex[]) => void
}
export const vertexLabel = (vertex: Vertex) => '(' + vertex.join(', ') + ')'

interface Props extends ExplorerProps {
  source?: Construction
  openList: () => void
}

export function Parameters({ n, d, load }: Pick<ExplorerProps, 'n' | 'd' | 'load'>) {
  return (
    <div className="params">
      <div className="param">
        <span>
          Cycle length <i className="math">n</i>
        </span>
        <Stepper
          label="cycle length"
          min={cycles[0]}
          max={cycles[cycles.length - 1]}
          step={2}
          value={n}
          set={(v) => load(v, d)}
        />
      </div>
      <div className="param">
        <span>
          Strong power <i className="math">d</i>
        </span>
        <Stepper
          label="strong power"
          min={powers[0]}
          max={powers[powers.length - 1]}
          value={d}
          set={(v) => load(n, v)}
        />
      </div>
      <button
        aria-label="Reset graph"
        title="Reset graph"
        className="icon-btn"
        onClick={() => load(defaultConstruction.n, defaultConstruction.d)}
      >
        <RotateCcw />
      </button>
    </div>
  )
}

export default function Controls({
  n,
  d,
  vertices,
  custom,
  load,
  onImport,
  openList,
  source,
}: Props) {
  const size = vertices.length
  const lower = size ** (1 / d)
  return (
    <aside className="controls">
      <section>
        <h2>
          Independent set{' '}
          {size > 0 && (
            <span title="No two selected vertices share an edge" className="verified">
              <Check /> Verified
            </span>
          )}
        </h2>
        {(size > 0 || custom) && (
          <div className="set-size">
            <strong>{count(size)}</strong> <span>of {count(n ** d)} vertices</span>
          </div>
        )}
        {source && (
          <div className="attribution">
            <span>
              {source.status} ·{' '}
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                aria-label={'Source, ' + source.source}
                title={source.source}
              >
                {source.source} <ExternalLink />
              </a>
            </span>
          </div>
        )}
        {!custom && !source && (
          <div className="attribution">
            <a href={size ? '#sets' : '#codewords'}>
              {size
                ? usesTeamResult(boundFor(n, d))
                  ? 'Product with unpublished team data'
                  : 'Product factors'
                : 'Set too large to draw. View codewords'}
            </a>
          </div>
        )}
        {custom && (
          <div className="attribution">
            {size ? 'Custom construction' : 'Select a vertex or import a set.'}
            <button className="link-btn" onClick={() => load(n, d)}>
              Restore
            </button>
          </div>
        )}
        <div className="set-tools">
          <button className="btn" disabled={!size} onClick={openList}>
            <List /> View vertices
          </button>
          <button
            className="btn"
            title="Import a construction"
            aria-label="Import a construction"
            onClick={onImport}
          >
            <Upload />
          </button>
          <button
            className="btn"
            disabled={!size}
            title="Download vertices"
            aria-label="Download vertices"
            onClick={() =>
              downloadText('C' + n + '-' + d + '-' + size + '.txt', formatVertices(vertices))
            }
          >
            <Download />
          </button>
        </div>
      </section>
      <section className="related">
        {size > 0 && <p>Capacity lower bound ≈ {decimal(lower)}</p>}
        <a href="#sat">Verify</a>
      </section>
    </aside>
  )
}
