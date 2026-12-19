import { useState } from 'react'
import { ChevronRight, ExternalLink, Upload } from 'lucide-react'
import { catalog } from '../data/catalog'
import { theta } from '../math/cycles'
import { count, Power } from './common'
import type { Graph } from './Controls'
import '../library.css'

type OpenExample = { load: (n: number, d: number) => void }
const cycles = [...new Set(catalog.map((c) => c.n))]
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
        <div>
          <h1>Constructions</h1>
          <p className="lede">
            Explore verified independent sets, including{' '}
            <button className="paper-link" onClick={() => load(7, 10)}>
              134,753 words in the tenth power of C₇
            </button>{' '}
            from Itty, Rosin, Carstensen and Reichman.
          </p>
        </div>
        <button className="btn primary" onClick={onImport}>
          <Upload /> Import construction
        </button>
      </div>
      <div className="filter-row">
        <CycleFilter n={n} select={setN} all />
        <span aria-live="polite">{entries.length} constructions</span>
      </div>
      <table className="library" aria-label="Independent sets in strong powers of odd cycles">
        <thead>
          <tr>
            <th scope="col">Graph</th>
            <th scope="col">Construction</th>
            <th scope="col">Set size</th>
            <th scope="col">For this power</th>
            <th scope="col">Capacity bound</th>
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
              <td className="entry-status">{c.exact ? 'Exact' : 'Lower bound'}</td>
              <td className="entry-root">{root(c.size, c.d).toFixed(6)}</td>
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
        “Exact” means the set has the largest possible size for this power. Otherwise, the set gives
        a lower bound on that size. The capacity column shows the rounded root of each set size.{' '}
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
  const best = Math.max(...rows.map((r) => root(r.size, r.d)))
  const exact = Math.abs(upper - best) < 1e-12
  return (
    <main className="page bounds-page">
      <h1>Capacity bounds</h1>
      <p className="lede">
        How many messages can you send per use of a noisy channel, with no risk of confusion? Each
        construction gives a lower bound on that rate.
      </p>
      <CycleFilter n={n} select={setN} />
      <section className="bounds-chart">
        <div className="chart-top">
          <h2>
            Shannon capacity of{' '}
            <i className="math">
              C<sub>{n}</sub>
            </i>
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
            <span>{upper.toFixed(6)}</span>
          </div>
          <span>Root</span>
        </div>
        {rows.map(({ id, d, size, custom }) => {
          const value = root(size, d)
          const percent = Math.max(0, Math.min(100, (100 * (value - base)) / (upper - base)))
          return (
            <button
              key={id}
              className="bound-row"
              onClick={() => (custom ? (location.hash = 'explorer') : load(n, d))}
              aria-label={'Open ' + (custom ? 'your set' : 'power ' + d)}
              aria-describedby={'size-' + id + ' root-' + id}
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
                {value.toFixed(6)}
              </span>
            </button>
          )
        })}
        <p className="chart-note">
          {exact ? (
            <>
              The five words in <Power n={5} d={2} /> reach the upper bound. The capacity is exactly
              √5.
            </>
          ) : (
            <>
              The strongest lower bound shown is <strong>{best.toFixed(6)}</strong>. It falls{' '}
              {(upper - best).toFixed(6)} short of the Lovász upper bound.
            </>
          )}{' '}
          Select a row to see its vertices.
        </p>
      </section>
      <div className="notes">
        <section>
          <h2>Why take the root?</h2>
          <p>
            A set of <i>m</i> words of length <i>d</i> gives <i>m</i> distinguishable messages over{' '}
            <i>d</i> channel uses. The equivalent rate per use is <i>m</i>
            <sup>1/d</sup>. For instance, 33 words in three uses give ∛33 ≈ 3.207534.
          </p>
        </section>
        <section>
          <h2>What caps the rate?</h2>
          <p>
            The{' '}
            <a href="https://doi.org/10.1109/TIT.1979.1055985" target="_blank" rel="noreferrer">
              Lovász number
            </a>{' '}
            bounds the rate for every power of an odd cycle. For cycle length <i>n</i>, its value is{' '}
            <span className="math">n cos(π/n) / (1 + cos(π/n))</span>.
          </p>
        </section>
      </div>
      <p className="footnote">
        Values are rounded to six decimals. The chart compares the sets in this collection. Other
        constructions can give stronger bounds, including{' '}
        <a
          href="https://teorth.github.io/optimizationproblems/constants/9a.html"
          target="_blank"
          rel="noreferrer"
        >
          later work on C₇
        </a>
        .
      </p>
    </main>
  )
}

export function Guide({ load }: OpenExample) {
  return (
    <div className="guide">
      <p>
        Start with the five-cycle. Pick any filled vertex. Its eight neighbors are the words you
        could confuse with it. None of those neighbors belongs to the set.
      </p>
      <button className="btn" onClick={() => load(5, 2)}>
        Open the five-cycle square <ChevronRight />
      </button>
      <h3>How to read the two figures</h3>
      <p>
        Read 21 as (2, 1). The first coordinate increases to the right and the second goes up.
        Curved edges wrap around the grid. The graph and numbered squares follow{' '}
        <a target="_blank" rel="noreferrer" href="https://arxiv.org/pdf/1504.01472#page=3">
          Figure 1 in Mathew and Östergård
        </a>
        .
      </p>
      <p>
        In the five-cycle example, select 34. All four cells marked 5 belong to that word, even
        though two appear at the bottom. Every box covers its starting symbol and the next symbol in
        each position. Two distinct words share an edge exactly when their boxes overlap.
      </p>
      <h3>Where do 33 words fit?</h3>
      <p>
        Choosing three safe symbols independently on each of three uses of the seven-cycle gives 27
        words. A coordinated choice gives 33.
      </p>
      <button className="btn" onClick={() => load(7, 3)}>
        Open the 33-word set <ChevronRight />
      </button>
      <p>
        In Graph, choose layer 0. Three words start there. Switch to Packing and you’ll see seven
        more boxes extending from layer 6. An empty cell alone doesn’t guarantee space for a box.
        Select it to check the candidate against the full set.
      </p>
      <p>
        Cube shows three coordinates at once. Drag to rotate, use + and − to zoom or press [ and ]
        to step through vertices. In Torus the third coordinate shifts both angles, so screen
        distance can be misleading. Pair counts summarize the full set by two positions. Select a
        count to inspect the words behind it.
      </p>
      <h3>Check a claim</h3>
      <p>
        Verification checks independence. To prove the set is maximum for this power, rule out one
        more vertex without pins. Try the five-cycle at power two in <a href="#sat">SAT Lab</a> with
        targets 5 and 6.
      </p>
      <p>
        Download your edits before changing graphs or reloading.{' '}
        <a href={credits} target="_blank" rel="noreferrer">
          Data sources and credits
        </a>
      </p>
    </div>
  )
}
