import { Check, RotateCcw, Download, ExternalLink, Info, List, Upload } from 'lucide-react'
import { catalog } from '../data/catalog'
import { theta, type Vertex } from '../math/cycles'
import { downloadText, formatVertices } from '../sat/encoding'
import type { Layout } from './Explorer'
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
  onEdit: (v: Vertex[]) => void
  onBounds: () => void
}
export const vertexLabel = (vertex: Vertex) => '(' + vertex.join(', ') + ')'

interface Props extends ExplorerProps {
  view: Layout
  openList: () => void
  appearance: Appearance
  toggle: (field: keyof Appearance) => void
}

export function Parameters({ n, d, load }: Pick<ExplorerProps, 'n' | 'd' | 'load'>) {
  return (
    <div className="params">
      <div className="param">
        <span>
          Cycle length <i className="math">n</i>
        </span>
        <Stepper label="cycle length" min={5} max={15} step={2} value={n} set={(v) => load(v, d)} />
      </div>
      <div className="param">
        <span>
          Strong power <i className="math">d</i>
        </span>
        <Stepper label="strong power" min={1} max={10} value={d} set={(v) => load(n, v)} />
      </div>
      <button
        aria-label="Reset graph"
        title="Reset graph"
        className="icon-btn"
        onClick={() => load(7, 3)}
      >
        <RotateCcw />
      </button>
    </div>
  )
}

function reading(view: Layout, d: number, n: number) {
  if (d === 1) return 'The last symbol and 0 share an edge. Select a vertex to check its neighbors.'
  switch (view) {
    case 'Graph':
      return (
        <>
          {n < 10
            ? 'Read 21 as (2, 1), with 00 at bottom left. '
            : 'Coordinates start at (0, 0) in the lower left. '}
          {d > 2 ? 'Each layer fixes the remaining coordinates. ' : ''}
          Select a filled vertex to find its four numbered cells. Curved edges wrap around.{' '}
          {d > 2 ? 'Edits check every layer.' : ''}
        </>
      )
    case 'Packing':
      return (
        <>
          A dot marks the start of a {d === 2 ? 'square' : 'box'}. It covers two cells in each
          direction, wrapping at the edges. {d > 2 && 'Hatching marks boxes from other planes. '}
          Select an empty cell to test a new word.
        </>
      )
    case 'Pair counts':
      return 'Different sets can have the same counts. Select a cell to find the words behind it and inspect their boxes.'
    case 'Torus':
      return (
        (d === 2
          ? 'Two coordinates set the angles.'
          : 'The third coordinate shifts both angles. Only three coordinates vary.') +
        ' Screen distance does not measure adjacency.'
      )
    default:
      return 'The first coordinates set the axes. Select a point to see its neighbors. Dashed lines cross opposite faces.'
  }
}

export default function Controls({
  n,
  d,
  vertices,
  custom,
  load,
  onImport,
  onBounds,

  openList,
  view,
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
          Independent set{' '}
          {size > 0 && (
            <span title="No two selected vertices share an edge" className="verified">
              <Check /> Verified
            </span>
          )}
        </h2>
        <div className="set-size">
          <strong>{count(size)}</strong> <span>of {count(n ** d)} vertices</span>
        </div>
        {!custom && source && (
          <div className="attribution">
            Source · {source.source}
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
          <button className="btn primary" disabled={!size} onClick={openList}>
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
            Set lower bound<strong>{decimal(lower)}</strong>
          </span>
          <span>
            Lovász upper bound<strong>{decimal(upper)}</strong>
          </span>
        </div>
        <div
          className="interval"
          title={'Scale from ' + min.toFixed(2) + ' to ' + (Math.ceil(upper * 10) / 10).toFixed(2)}
          style={{ '--lo': position(lower), '--hi': position(upper) } as React.CSSProperties}
        />
        <div className="equation">
          {n === 5 && Math.abs(upper - lower) < 1e-10 ? (
            'Bounds coincide at √5'
          ) : (
            <>
              Gap <span>{decimal(Math.max(0, upper - lower))}</span>
            </>
          )}
        </div>
      </section>
      <section>
        <h2>
          {view === 'Graph'
            ? 'Reading the graph'
            : view === 'Packing'
              ? 'Reading a box'
              : view === 'Pair counts'
                ? 'Comparing positions'
                : view === 'Torus'
                  ? 'On the torus'
                  : d === 1
                    ? 'On the cycle'
                    : 'Reading the axes'}
        </h2>
        <p className="read-view">{reading(view, d, n)}</p>
        {view !== 'Packing' && view !== 'Pair counts' && (
          <div className="display-options">
            {(
              [
                ['edges', 'Show edges'],
                ['others', 'Show other vertices'],
                ['highlight', 'Highlight independent set'],
              ] as const
            )
              .filter(([k]) => view !== 'Graph' || k === 'edges')
              .map(([k, label]) => (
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
          </div>
        )}
      </section>
    </aside>
  )
}
