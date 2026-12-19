import {
  Check,
  CircleHelp,
  Download,
  ExternalLink,
  Info,
  List,
  SlidersHorizontal,
  Upload,
} from 'lucide-react'
import { catalog } from '../data/catalog'
import { theta, type Vertex } from '../math/cycles'
import { downloadText, formatVertices } from '../sat/encoding'
import type { Appearance } from '../scene/render'
import { count, decimal, Stepper } from './common'

export interface Graph {
  n: number
  d: number
  vertices: Vertex[]
  custom?: boolean
}
export interface ExplorerProps extends Graph {
  load: (n: number, d: number) => void
  onImport: () => void
  onGuide: () => void
  onEdit: (v: Vertex[]) => void
  onBounds: () => void
}
export const vertexLabel = (vertex: Vertex) => '(' + vertex.join(', ') + ')'

interface Props extends ExplorerProps {
  openList: () => void
  appearance: Appearance
  toggle: (field: keyof Appearance) => void
}

export default function Controls({
  n,
  d,
  vertices,
  custom,
  load,
  onImport,
  onBounds,
  onGuide,
  openList,
  appearance,
  toggle,
}: Props) {
  const size = vertices.length
  const lower = size ** (1 / d),
    upper = theta(n)
  const min = Math.min(lower, Math.floor(upper))
  const position = (x: number) => ((x - min) / (Math.ceil(upper * 10) / 10 - min)) * 100 + '%'
  const source = catalog.find((c) => c.n === n && c.d === d)
  return (
    <aside className="controls">
      <section>
        <h2>
          <SlidersHorizontal /> Graph parameters{' '}
          <button aria-label="Reset graph" className="link-btn" onClick={() => load(7, 3)}>
            Reset
          </button>
        </h2>
        <div className="param">
          Cycle length <i className="math">n</i>
          <Stepper
            label="cycle length"
            min={5}
            max={15}
            step={2}
            value={n}
            set={(v) => load(v, d)}
          />
        </div>
        <div className="param">
          Strong power <i className="math">d</i>
          <Stepper label="strong power" min={1} max={10} value={d} set={(v) => load(n, v)} />
        </div>
      </section>
      <section>
        <h2>
          Independent set{' '}
          {size > 0 && (
            <span title="No two selected vertices share an edge" className="verified">
              <Check /> Verified
            </span>
          )}
        </h2>
        <div className="set-size">
          <strong>{count(size)}</strong> <span>/</span> {count(n ** d)} vertices
        </div>
        {!custom && source && (
          <div className="attribution">
            {source.name}
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              aria-label={'Source, ' + source.source}
              title={source.source}
            >
              <ExternalLink />
            </a>
          </div>
        )}
        {(custom || !source) && (
          <div className="attribution">
            {size ? 'Custom construction' : 'Select a vertex or import a set.'}
            {source && (
              <button className="link-btn" onClick={() => load(n, d)}>
                Restore
              </button>
            )}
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
      <section>
        <h2>
          Shannon capacity{' '}
          <button
            className="info"
            title="How bounds work"
            aria-label="How bounds work"
            onClick={onBounds}
          >
            <Info />
          </button>
        </h2>
        <div className="comparison">
          <span>
            Lower bound<strong>{decimal(lower)}</strong>
          </span>
          <span>
            Lovász upper bound<strong>{decimal(upper)}</strong>
          </span>
        </div>
        <div
          className="interval"
          title="Bounds from the current set and the Lovász number"
          style={{ '--lo': position(lower), '--hi': position(upper) } as React.CSSProperties}
        />
        <div className="equation">
          Gap <span>{decimal(upper - lower)}</span>
        </div>
      </section>
      <section>
        <h2>Display</h2>
        {(
          [
            ['edges', 'Show edges'],
            ['others', 'Show other vertices'],
            ['highlight', 'Highlight independent set'],
          ] as const
        ).map(([k, label]) => (
          <button
            role="switch"
            key={k}
            aria-checked={appearance[k]}
            className="toggle"
            onClick={() => toggle(k)}
          >
            {label}
            <i />
          </button>
        ))}
      </section>
      <button className="learn" onClick={onGuide}>
        <CircleHelp /> How to use the explorer
      </button>
    </aside>
  )
}
