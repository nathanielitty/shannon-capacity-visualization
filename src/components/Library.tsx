import { useState } from 'react'
import { ExternalLink, Upload } from 'lucide-react'
import { catalog } from '../data/catalog'
import { attainsPentagonBound, compareRates, theta } from '../math/cycles'
import { count, cycles, decimal, Power } from './common'
import type { Graph } from './Controls'
import '../library.css'

type OpenExample = { load: (n: number, d: number) => void }
const root = (size: number, d: number) => size ** (1 / d)
const credits = import.meta.env.BASE_URL + 'constructions/credits.txt'

function CycleFilter({
  n,
  select,
  all,
}: {
  n: number
  select: (x: number) => void
  all?: boolean
}) {
  return (
    <div className="filters" role="group" aria-label="Cycle length">
      {all && (
        <button className="filter-all" aria-pressed={!n} onClick={() => select(0)}>
          All
        </button>
      )}
      {cycles.map((x) => (
        <button key={x} aria-label={'Cycle ' + x} aria-pressed={n === x} onClick={() => select(x)}>
          C<sub>{x}</sub>
        </button>
      ))}
    </div>
  )
}

export function Constructions({ load, onImport }: OpenExample & { onImport: () => void }) {
  const [n, setN] = useState(0)
  const entries = catalog.filter((c) => !n || c.n === n)
  return (
    <main className="page catalog-page">
      <div className="library-head">
        <h1>Constructions</h1>
        <button className="btn" onClick={onImport} aria-label="Import construction">
          <Upload /> Import
        </button>
      </div>
      <div className="filter-row">
        <CycleFilter n={n} select={setN} all />
        <span aria-live="polite">{entries.length} verified sets</span>
      </div>
      <table className="library" aria-label="Independent sets in strong powers of odd cycles">
        <thead>
          <tr>
            <th scope="col">Graph</th>
            <th scope="col">Construction</th>
            <th scope="col">Set size</th>
            <th scope="col">For this power</th>
            <th scope="col">Capacity lower bound</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((c) => (
            <tr className="entry" key={c.id}>
              <th scope="row">
                <Power n={c.n} d={c.d} />
              </th>
              <td className="entry-name">
                <button
                  className="entry-title"
                  onClick={() => load(c.n, c.d)}
                  aria-label={'Open C' + c.n + ' power ' + c.d + ', ' + c.name}
                >
                  {c.name}
                </button>
              </td>
              <td className="entry-size">{count(c.size)}</td>
              <td className="entry-status">{c.exact ? 'Maximum' : 'Lower bound'}</td>
              <td className="entry-root">{decimal(root(c.size, c.d))}</td>
              <td className="entry-citation">
                <a href={c.url} className="entry-source" target="_blank" rel="noreferrer">
                  {c.source} <ExternalLink aria-hidden="true" />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="footnote">
        A maximum set attains the independence number of its power.{' '}
        <a href="https://arxiv.org/pdf/1504.01472#page=7" target="_blank" rel="noreferrer">
          Known maxima
        </a>
        {' · '}
        <a target="_blank" rel="noreferrer" href={credits}>
          Data sources and credits
        </a>
      </p>
    </main>
  )
}

export function Bounds({ load, graph }: OpenExample & { graph: Graph }) {
  const [n, setN] = useState(graph.n)
  const upper = theta(n)
  const cycleBound = Math.floor(n / 2)
  const rows = catalog
    .filter((c) => c.n === n)
    .map(({ d, size, id }) => ({ id, d, size, custom: false }))
  if (graph.n === n && graph.custom && graph.vertices.length) {
    rows.push({ id: 'own', d: graph.d, size: graph.vertices.length, custom: true })
  }
  rows.sort((a, b) => a.d - b.d)
  const base = Math.min(cycleBound, ...rows.map((r) => root(r.size, r.d)))
  const best = rows.reduce((a, b) => (compareRates(a, b) >= 0 ? a : b))
  const winners = rows.filter((r) => compareRates(r, best) === 0)
  const exact = attainsPentagonBound(n, best)
  return (
    <main className="page bounds-page">
      <h1>Capacity bounds</h1>
      <CycleFilter n={n} select={setN} />
      <section className="bounds-chart">
        <div className="chart-top">
          <h2 className="bound-expression">
            {exact ? (
              <>
                Θ(<i>C</i>
                <sub>{n}</sub>) = √5
              </>
            ) : (
              <>
                {count(best.size)}
                <sup>1/{best.d}</sup> ≤ Θ(<i>C</i>
                <sub>{n}</sub>) ≤ θ(<i>C</i>
                <sub>{n}</sub>)
              </>
            )}
          </h2>
          <div>
            <span>
              <i className="lower-key" aria-hidden="true" />
              Lower bound
            </span>
            <span>
              <i className="upper-key" aria-hidden="true" />
              Lovász upper bound <span className="mobile-upper">≈ {upper.toFixed(6)}</span>
            </span>
          </div>
        </div>
        <div className="chart-axis">
          <span>Power</span>
          <span>Set size</span>
          <div>
            <span>{Number.isInteger(base) ? base : base.toFixed(6)}</span>
            <span>{decimal(upper)}</span>
          </div>
          <span>Lower bound</span>
          <span className="bound-gap">Gap to θ</span>
        </div>
        {rows.map(({ id, d, size, custom }) => {
          const value = root(size, d)
          const percent = Math.max(0, Math.min(100, (100 * (value - base)) / (upper - base)))
          return (
            <button
              key={id}
              className="bound-row"
              data-best={winners.some((r) => r.id === id) || undefined}
              aria-current={
                graph.n === n && graph.d === d && custom === Boolean(graph.custom)
                  ? 'true'
                  : undefined
              }
              onClick={() => (custom ? (location.hash = 'explorer') : load(n, d))}
              aria-label={'Open ' + (custom ? 'your set' : 'power ' + d)}
              aria-describedby={'size-' + id + ' root-' + id + ' gap-' + id}
            >
              <span>
                {d}
                {custom ? ' (yours)' : ''}
              </span>
              <span id={'size-' + id}>{count(size)}</span>
              <span className="plot" aria-hidden="true">
                <i style={{ width: percent + '%' }} />
              </span>
              <span className="bound-value" id={'root-' + id}>
                {decimal(value)}
              </span>
              <span id={'gap-' + id} className="bound-gap">
                {decimal(Math.max(0, upper - value))}
              </span>
            </button>
          )
        })}
        <p className="chart-note">
          {winners.length === 1 ? 'Power ' : 'Powers '}
          {new Intl.ListFormat('en').format(winners.map((r) => r.d + (r.custom ? ' (yours)' : '')))}
          {exact ? (
            winners.length === 1 ? (
              ' reaches the Lovász bound.'
            ) : (
              ' reach the Lovász bound.'
            )
          ) : (
            <>
              {winners.length === 1 ? ' gives' : ' give'} the highest lower bound in this
              collection, <strong>{decimal(root(best.size, best.d))}</strong>.
            </>
          )}
        </p>
      </section>
      <div className="notes">
        <section>
          <h2>Lower bound</h2>
          <p>
            An independent set of <i>m</i> words of length <i>d</i> gives the bound <i>m</i>
            <sup>1/d</sup> ≤ Θ(<i>C</i>
            <sub>{n}</sub>).
          </p>
        </section>
        <section>
          <h2>
            <a href="https://doi.org/10.1109/TIT.1979.1055985" target="_blank" rel="noreferrer">
              Lovász bound
            </a>
          </h2>
          <p>
            For an odd cycle,{' '}
            <span className="math">
              θ(C<sub>n</sub>) = n cos(π/n) / (1 + cos(π/n))
            </span>
            .
          </p>
        </section>
      </div>
      <p className="footnote">
        Bounds and gaps are rounded to six decimals.
        {n === 7 && (
          <>
            {' '}
            See{' '}
            <a
              href="https://teorth.github.io/optimizationproblems/constants/9a.html"
              target="_blank"
              rel="noreferrer"
            >
              other bounds for C₇
            </a>
            .
          </>
        )}
      </p>
    </main>
  )
}
