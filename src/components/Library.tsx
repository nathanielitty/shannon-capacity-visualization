import { ArrowUpRight, ChevronDown, Download } from 'lucide-react'
import {
  bounds,
  capacities,
  cycles,
  powers,
  productScript,
  usesTeamResult,
  type Bound,
  type WordSet,
} from '../data/bounds'
import { reports } from '../data/reports'
import { fifteenEighth, references } from '../data/catalog'
import { adjacencyCSV } from '../math/matrix'
import { adjacent, type Vertex } from '../math/cycles'
import { digits } from '../scene/geometry'
import { downloadText, formatVertices } from '../sat/encoding'
import { count, decimal, Power } from './common'
import VertexList from './VertexList'
import '../library.css'

const credits = import.meta.env.BASE_URL + 'constructions/credits.txt'
const address = ({ n, d }: Bound) => `?graph=${n}-${d}#codewords`

type UpdateProps = { update: () => void }

export function Disclaimer({ update }: UpdateProps) {
  return (
    <footer className="disclaimer">
      <p>
        <button className="link-btn" onClick={update}>
          Contact me
        </button>{' '}
        if you know of a larger independent set or spot an error.
      </p>
      <p>
        Last updated 24 December 2026. Bounds and references may be out of date.{' '}
        <a href={credits} target="_blank" rel="noreferrer">
          Data credits
        </a>
      </p>
    </footer>
  )
}

export function Source(bound: Bound) {
  const { parts } = bound
  if (parts.length > 1)
    return (
      <>
        Product of{' '}
        {parts.map((part, i) => (
          <span key={i}>
            {i > 0 && ' × '}
            <a href={`?graph=${part.id}#sets`}>{count(part.size)}</a>
          </span>
        ))}
        {usesTeamResult(bound) && (
          <span className="team-credit">{references.team.source} (unpublished factor)</span>
        )}
      </>
    )
  const { url, source, status } = parts[0]
  return (
    <span>
      <a className="citation" target="_blank" rel="noreferrer" href={url}>
        {source} <ArrowUpRight />
      </a>{' '}
      ({status.toLowerCase()})
    </span>
  )
}

export function Capacity({ update }: UpdateProps) {
  return (
    <main className="reference capacity">
      <h1>Shannon capacity</h1>
      <p>
        An independent set of <i>m</i> words in power <i>d</i> gives Θ(<i>C</i>
        <sub>n</sub>) ≥ <i>m</i>
        <sup>1/d</sup>.
      </p>
      <table className="rates">
        <thead>
          <tr>
            <th>Cycle</th>
            <th>Reported bound</th>
            <th>Construction</th>
            <th>
              Best rate, <i>d</i> ≤ 10
            </th>
          </tr>
        </thead>
        <tbody>
          {capacities.map((b) => {
            const report = reports[b.n]
            const construction = report ? (
              <>
                {report.author} · {report.power ? 'power ' + count(report.power) : 'matching'}
              </>
            ) : (
              <Source {...b} />
            )
            return (
              <tr key={b.n}>
                <th scope="row">
                  <i>C</i>
                  <sub>{b.n}</sub>
                </th>
                <td>
                  <a
                    className="rate"
                    href={report?.url ?? address(b)}
                    target={report ? '_blank' : undefined}
                    rel="noreferrer"
                  >
                    {report ? (
                      '> ' + report.lower
                    ) : b.n === 5 ? (
                      '= √5'
                    ) : (
                      <>
                        ≥ {count(b.size)}
                        <sup>1/{b.d}</sup>
                      </>
                    )}
                  </a>
                  {report?.status && <small>{report.status}</small>}
                  <span className="narrow-source">{construction}</span>
                </td>
                <td>{construction}</td>
                <td>
                  <a
                    href={address(b)}
                    aria-label={`C${b.n} lower bound, view ${count(b.size)} codewords`}
                  >
                    {count(b.size)}
                    <sup>1/{b.d}</sup>
                  </a>
                  <small>≈ {decimal(b.size ** (1 / b.d))}</small>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="rate-note">
        The last column links to the sets checked here. This site does not verify external proofs.
        For <i>C</i>
        <sub>7</sub>, see also the{' '}
        <a
          href="https://github.com/math-optimization-problems/c9a-shannon-capacity-c7/tree/9094aa7458e4204f431032444358efefb14e436b/lower-bound-lean"
          target="_blank"
          rel="noreferrer"
        >
          power 700 construction
        </a>{' '}
        and the{' '}
        <a
          href="https://teorth.github.io/optimizationproblems/constants/9a.html"
          target="_blank"
          rel="noreferrer"
        >
          record history
        </a>
        .{' '}
        <a href="https://doi.org/10.1109/TIT.1979.1055985" target="_blank" rel="noreferrer">
          Lovász
        </a>{' '}
        proved the exact value for <i>C</i>
        <sub>5</sub>.
      </p>
      <Disclaimer update={update} />
    </main>
  )
}

export function Selector({
  label,
  value,
  options,
  set,
}: {
  label: string
  value: number
  options: number[]
  set: (value: number) => void
}) {
  return (
    <label className="lookup-select">
      {label}
      <span>
        <select
          id={label === 'Cycle length' ? 'cycle-length' : 'strong-power'}
          className="field"
          value={value}
          onChange={(e) => set(Number(e.target.value))}
        >
          {options.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
        <ChevronDown />
      </span>
    </label>
  )
}

export function AllBounds({
  bound,
  choose,
}: {
  bound: Bound
  choose: (n: number, d: number) => void
}) {
  return (
    <>
      <p className="dialog-note">
        Each entry is a lower bound on the independence number. Select a value to see the set.
      </p>
      <div className="bounds-scroll">
        <table className="all-bounds">
          <thead>
            <tr>
              <th>Power</th>
              {cycles.map((n) => (
                <th key={n}>
                  <i>C</i>
                  <sub>{n}</sub>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {powers.map((d) => (
              <tr key={d}>
                <th scope="row">{d}</th>
                {bounds.map((row) => {
                  const b = row[d - 1]
                  return (
                    <td key={b.n}>
                      <button
                        aria-label={`C${b.n} power ${d}, ${count(b.size)} codewords, lower bound`}
                        aria-current={b === bound ? 'true' : undefined}
                        onClick={() => choose(b.n, d)}
                      >
                        {count(b.size)}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function WordDownload({ bound, words }: { bound: Bound; words: WordSet }) {
  const script = !words.vertices
  return (
    <button
      className="btn file"
      aria-label={script ? 'Download independent set generator' : 'Download independent set TXT'}
      onClick={() => {
        const file = `C${bound.n}-${bound.d}-${bound.size}`
        if (words.vertices) downloadText(file + '.txt', formatVertices(words.vertices))
        else downloadText(file + '.py', productScript(bound, words))
      }}
    >
      <Download /> {script ? 'PY' : 'TXT'}
    </button>
  )
}

export function Codewords({
  bound,
  words,
  custom,
  pick,
}: {
  bound: Bound
  words: WordSet
  custom: boolean
  pick: (v: Vertex, position?: number) => void
}) {
  return (
    <>
      <div className="dialog-tools">
        <span>
          <Power {...bound} /> · {count(words.size)} codewords
        </span>
        <WordDownload bound={bound} words={words} />
      </div>
      <p className="dialog-note">{custom ? 'Custom set' : <Source {...bound} />}</p>
      {!words.vertices && (
        <p className="dialog-note">
          Run the Python file to print every codeword, one per line.
          {bound.d === fifteenEighth.d && bound.n === fifteenEighth.n && (
            <>
              {' '}
              <a
                href="https://raw.githubusercontent.com/nathanielitty/lower-bounds-for-shannon-capacity/fe8966079013abaac21d1c08441500100f8e3b86/c15/CC_8_15_8076974.txt.gz"
                target="_blank"
                rel="noreferrer"
              >
                Original set (.txt.gz)
              </a>
            </>
          )}
        </p>
      )}
      <VertexList words={words} n={bound.n} d={bound.d} pick={pick} />
    </>
  )
}

function MatrixDownload({ n, d }: Bound) {
  return (
    <button
      className="btn file"
      aria-label="Download adjacency matrix CSV"
      onClick={() => downloadText(`C${n}-${d}-adjacency.csv`, adjacencyCSV(n, d))}
    >
      <Download /> CSV
    </button>
  )
}

export function Matrix({ bound }: { bound: Bound }) {
  const { n, d } = bound
  const size = n ** d
  const side = Math.min(12, size)
  const rows = Array.from({ length: side }, (_, i) => digits(i, n, d))
  return (
    <>
      <div className="dialog-tools">
        <span>
          {count(size)} × {count(size)}
        </span>
        <MatrixDownload {...bound} />
      </div>
      <p className="dialog-note">
        {size > side && 'First 12 rows and columns. '}Rows and columns follow lexicographic order,
        starting at ({rows[0].join(', ')}). The CSV has no headers.
      </p>
      <table className="matrix-sample">
        <tbody>
          {rows.map((a, i) => (
            <tr key={i}>
              {rows.map((b, j) => (
                <td
                  key={j}
                  className={adjacent(a, b, n) ? 'edge' : undefined}
                  title={`(${a.join(', ')}) × (${b.join(', ')})`}
                >
                  {Number(adjacent(a, b, n))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
