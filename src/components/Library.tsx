import { useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Download } from 'lucide-react'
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
import { adjacencyCSV, MATRIX_LIMIT } from '../math/matrix'
import { adjacent } from '../math/cycles'
import { digits } from '../scene/geometry'
import { downloadText, formatVertices } from '../sat/encoding'
import { count, decimal, Modal, Power } from './common'
import Preview from './Preview'
import '../library.css'

const credits = import.meta.env.BASE_URL + 'constructions/credits.txt'
const address = ({ n, d }: Bound) => `?graph=${n}-${d}#codewords`

type UpdateProps = { update: () => void }

function Disclaimer({ update }: UpdateProps) {
  return (
    <footer className="disclaimer">
      <p>
        <button className="link-btn" onClick={update}>
          Contact me
        </button>{' '}
        to suggest a correction or share a larger independent set. Include the full set of
        codewords.
      </p>
      <p>
        Last checked 20 December 2026. Bounds and references may be incomplete or outdated.{' '}
        <a href={credits} target="_blank" rel="noreferrer">
          Data credits
        </a>
      </p>
    </footer>
  )
}

function Source(bound: Bound) {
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
          <span className="team-credit">Unpublished factor · {references.team.source}</span>
        )}
      </>
    )
  const { url, source, status } = parts[0]
  return (
    <span>
      {status} ·{' '}
      <a className="citation" target="_blank" rel="noreferrer" href={url}>
        {source} <ArrowUpRight />
      </a>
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

function Selector({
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
        <select className="field" value={value} onChange={(e) => set(Number(e.target.value))}>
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

function AllBounds({ bound, choose }: { bound: Bound; choose: (n: number, d: number) => void }) {
  return (
    <>
      <p className="dialog-note">
        † Includes an unpublished construction by {references.team.source}.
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
                  const team = usesTeamResult(b)
                  return (
                    <td key={b.n}>
                      <button
                        aria-label={`C${b.n} power ${d}, ${count(b.size)} codewords${team ? ', unpublished team construction' : ''}`}
                        aria-current={b === bound ? 'true' : undefined}
                        onClick={() => choose(b.n, d)}
                      >
                        {count(b.size)}
                        {team && <sup aria-hidden="true">†</sup>}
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

function Codewords({ bound, words }: { bound: Bound; words: WordSet }) {
  const [page, setPage] = useState(0)
  const perPage = 36
  const pages = Math.ceil(words.size / perPage)
  const start = page * perPage
  const end = Math.min(start + perPage, words.size)
  return (
    <>
      <div className="dialog-tools">
        <span>
          <Power {...bound} /> · {count(words.size)} codewords
        </span>
        <WordDownload bound={bound} words={words} />
      </div>
      <p className="dialog-note">
        <Source {...bound} />
      </p>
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
      <div
        className="codewords"
        key={page}
        style={{
          gridTemplateColumns: `repeat(auto-fill,minmax(min(100%,${bound.d * (bound.n > 10 ? 4 : 3) + 2}ch),1fr))`,
        }}
      >
        {Array.from({ length: end - start }, (_, i) => (
          <span key={start + i}>({words.at(start + i).join(', ')})</span>
        ))}
      </div>
      {pages > 1 && (
        <div className="list-nav">
          <span aria-live="polite">
            {count(start + 1)}–{count(end)} of {count(words.size)}
          </span>
          <button
            className="icon-btn"
            disabled={!page}
            aria-label="Previous page"
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <input
            className="field"
            aria-label="Page"
            type="number"
            min={1}
            max={pages}
            key={page}
            defaultValue={page + 1}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={(e) => {
              if (e.target.value && e.target.validity.valid) setPage(Number(e.target.value) - 1)
              else e.target.value = String(page + 1)
            }}
          />
          <span>/ {count(pages)}</span>
          <button
            className="icon-btn"
            disabled={page + 1 === pages}
            aria-label="Next page"
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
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

function Matrix({ bound }: { bound: Bound }) {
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

interface LookupProps extends UpdateProps {
  bound: Bound
  words?: WordSet
  failed: boolean
  showWords: boolean
  check: () => void
  retry: () => void
  choose: (n: number, d: number) => void
}

export function Lookup({
  bound,
  words,
  failed,
  showWords,
  retry,
  choose,
  check,
  update,
}: LookupProps) {
  const { n, d, size } = bound
  const order = n ** d
  const feasible = order <= MATRIX_LIMIT
  const [modal, setModal] = useState<'bounds' | 'words' | 'matrix'>()
  const close = () => {
    setModal(undefined)
    if (showWords) choose(n, d)
  }
  return (
    <main className="reference home">
      <div className="lookup">
        <section className="lookup-fields" aria-label="Lower bound lookup">
          <h1>Independent sets</h1>
          <div className="lookup-params">
            <Selector label="Cycle length" value={n} options={cycles} set={(x) => choose(x, d)} />
            <Selector label="Strong power" value={d} options={powers} set={(x) => choose(n, x)} />
          </div>
          <div className="result" aria-live="polite">
            {words ? (
              <>
                <div
                  className="bound-formula"
                  data-long={size >= 10_000_000 || undefined}
                  aria-label={`Independence number of C${n} power ${d} is at least ${size}`}
                >
                  <i>α</i>(<Power n={n} d={d} />) ≥ <a href={address(bound)}>{count(size)}</a>
                </div>
                <div className="byline">
                  <Source {...bound} />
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
          <div className="data-links">
            <button className="link-btn" disabled={!words} onClick={() => setModal('words')}>
              Codewords
            </button>
            {feasible && (
              <button className="link-btn" onClick={() => setModal('matrix')}>
                Adjacency matrix
              </button>
            )}
          </div>
          <div className="lookup-actions">
            <button className="link-btn" onClick={() => setModal('bounds')}>
              All lower bounds
            </button>
            <button className="link-btn" onClick={check}>
              Check a set
            </button>
          </div>
        </section>
        {words && <Preview key={n + '-' + d} words={words} n={n} d={d} />}
      </div>
      <Disclaimer update={update} />
      {modal === 'bounds' && (
        <Modal title="All lower bounds" close={close}>
          <AllBounds
            bound={bound}
            choose={(n, d) => {
              setModal(undefined)
              choose(n, d)
            }}
          />
        </Modal>
      )}
      {(modal === 'words' || (!modal && showWords)) && words && (
        <Modal title="Independent set" close={close}>
          <Codewords bound={bound} words={words} />
        </Modal>
      )}
      {modal === 'matrix' && feasible && (
        <Modal title="Adjacency matrix" close={close}>
          <Matrix bound={bound} />
        </Modal>
      )}
    </main>
  )
}
