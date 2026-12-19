import { useState } from 'react'
import { ArrowUpRight, ChevronRight, ExternalLink, Upload } from 'lucide-react'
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
        <button aria-pressed={!n} onClick={() => select(0)}>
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
    <main className="page">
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
        <span>{entries.length} constructions</span>
      </div>
      <div className="library panel">
        <div className="entry column-names">
          <span>Graph</span>
          <span>Construction</span>
          <span>Set size</span>
          <span>Lower bound</span>
          <span>Source</span>
        </div>
        {entries.map((c) => (
          <div className="entry" key={c.id}>
            <span>
              <Power n={c.n} d={c.d} />
            </span>
            <button
              className="entry-title"
              onClick={() => load(c.n, c.d)}
              aria-label={'Open C' + c.n + ' power ' + c.d + ', ' + c.name}
            >
              {c.name}
            </button>
            <span className="entry-size">{count(c.size)}</span>
            <span className="entry-root">{root(c.size, c.d).toFixed(6)}</span>
            <a href={c.url} className="entry-source" target="_blank" rel="noreferrer">
              {c.source} <ExternalLink />
            </a>
            <ChevronRight />
          </div>
        ))}
      </div>
      <p className="footnote">
        Set size counts words in this construction. A larger set may exist.{' '}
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
    <main className="page">
      <h1>Capacity bounds</h1>
      <p className="lede">
        How many messages can you send per use of a noisy channel, with no risk of confusion? Each
        construction gives a lower bound on that rate.
      </p>
      <CycleFilter n={n} select={setN} />
      <section className="bounds-chart panel">
        <div className="chart-top">
          <h2>
            Shannon capacity of{' '}
            <i className="math">
              C<sub>{n}</sub>
            </i>
          </h2>
          <div>
            <span>
              <i className="dot amber" />
              Construction bound
            </span>
            <span>
              <i className="dot" />
              Lovász upper
            </span>
          </div>
        </div>
        <div className="chart-axis">
          <span>Power</span>
          <span>Set size</span>
          <div>
            <span>{base}</span>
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
            >
              <span>
                {d}
                {custom ? ' (yours)' : ''}
              </span>
              <span>{count(size)}</span>
              <span className="plot">
                <i style={{ width: percent + '%' }} />
              </span>
              <span>{value.toFixed(6)}</span>
              <ArrowUpRight />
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
        A channel has seven symbols arranged in a ring. It can confuse neighbors, including 0 and 6.
        You can safely send three messages in one use. Does that limit you to 27 messages in three
        uses?
      </p>
      <h3>Try the 33-word set</h3>
      <p>
        Each point in <Power n={7} d={3} /> is a word of three symbols. Two different words share an
        edge when their symbols are equal or neighbors in every position. The orange points form an
        independent set. No two share an edge.
      </p>
      <p>
        Drag to rotate, then select a point to see its neighbors. With the graph focused, press
        Enter to inspect the first point and use [ and ] to move between points. Remove an orange
        point and see where you can add one back. Changes stay in this tab until you load another
        graph or reload the page.
      </p>
      <button className="btn" onClick={() => load(7, 3)}>
        Open the 33-word set <ChevronRight />
      </button>
      <h3>Read a slice</h3>
      <p>
        Torus and Lattice show up to three coordinates. Grid shows two and omits the lines that wrap
        across the sides. The graph still wraps around. Each slice fixes all remaining coordinates.
        The counts and bounds cover the whole set.
      </p>
      <p>
        Under <strong>View vertices</strong>, choose <strong>Pair counts</strong> to see how often
        two positions take each pair of values. Select a cell, then a word, to jump to its slice.
      </p>
      <h3>Check a claim</h3>
      <p>
        A verified set gives a lower bound. To prove it is maximum for this power, rule out one more
        vertex with no pins. Try the five-cycle at power two in <a href="#sat">SAT Lab</a> with
        targets 5 and 6.
      </p>
      <p>
        <a href={credits} target="_blank" rel="noreferrer">
          Data sources and credits
        </a>
      </p>
    </div>
  )
}
