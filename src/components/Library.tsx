import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Download,
  Grid3X3,
  Info,
  List,
  Table2,
  CircleCheck,
} from 'lucide-react'
import {
  bounds,
  capacities,
  cycles,
  powers,
  productScript,
  type Bound,
  type WordSet,
} from '../data/bounds'
import { fifteenEighth } from '../data/catalog'
import { adjacencyCSV, MATRIX_LIMIT } from '../math/matrix'
import { adjacent } from '../math/cycles'
import { digits } from '../scene/geometry'
import { downloadText, formatVertices } from '../sat/encoding'
import { count, decimal, Modal, Power } from './common'
import Preview from './Preview'
import '../library.css'

const generator = import.meta.env.BASE_URL + 'odd_cycle.py'
const credits = import.meta.env.BASE_URL + 'constructions/credits.txt'
const address = ({ n, d }: Bound) => `?graph=${n}-${d}#codewords`

function Disclaimer() {
  return (
    <footer className="disclaimer">
      <Info />
      <p>
        Bounds reflect the strongest sets in this collection. Values and references may be
        incomplete or outdated.{' '}
        <a href={credits} target="_blank" rel="noreferrer">
          Data credits
        </a>
      </p>
    </footer>
  )
}

function Source({ parts }: Bound) {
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
      </>
    )
  const { url, source } = parts[0]
  return (
    <a className="citation" target="_blank" rel="noreferrer" href={url}>
      {source} <ArrowUpRight />
    </a>
  )
}

export function Capacity() {
  return (
    <main className="reference capacity">
      <h1>Shannon capacity</h1>
      <p>
        A set of <i>m</i> codewords in power <i>d</i> gives a lower bound of <i>m</i>
        <sup>1/d</sup>. Select a bound to see the set.
      </p>
      <table className="rates">
        <thead>
          <tr>
            <th>Cycle</th>
            <th>Lower bound</th>
            <th>Power</th>
            <th>Codewords</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {capacities.map((b) => (
            <tr key={b.n}>
              <th scope="row">
                <i>C</i>
                <sub>{b.n}</sub>
              </th>
              <td>
                <a
                  href={address(b)}
                  aria-label={`C${b.n} lower bound, view ${count(b.size)} codewords`}
                >
                  <span>
                    {b.n === 5 ? (
                      '√5'
                    ) : (
                      <>
                        {count(b.size)}
                        <sup>1/{b.d}</sup>
                      </>
                    )}
                  </span>
                  <span>≈ {decimal(b.size ** (1 / b.d))}</span>
                </a>
              </td>
              <td>{b.d}</td>
              <td>
                <a href={address(b)}>{count(b.size)}</a>
              </td>
              <td>
                <Source {...b} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rate-note">
        The{' '}
        <a href="https://doi.org/10.1109/TIT.1979.1055985" target="_blank" rel="noreferrer">
          five-cycle
        </a>{' '}
        has capacity exactly √5. Decimals are rounded to six places.
      </p>
      <Disclaimer />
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
      <p className="dialog-note">Choose a set size to open its graph and codewords.</p>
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
                        aria-label={`C${b.n} power ${d}, ${count(b.size)} codewords`}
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

function WordDownload({ bound, words }: { bound: Bound; words?: WordSet }) {
  const script = words && !words.vertices
  return (
    <button
      className="btn file"
      disabled={!words}
      aria-label={script ? 'Download independent set generator' : 'Download independent set TXT'}
      onClick={() => {
        if (!words) return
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

function Resource({
  icon,
  title,
  detail,
  children,
}: {
  icon: ReactNode
  title: string
  detail: ReactNode
  children: ReactNode
}) {
  return (
    <div className="resource">
      {icon}
      <strong>{title}</strong>
      <span className="detail">{detail}</span>
      <div className="resource-actions">{children}</div>
    </div>
  )
}

interface LookupProps {
  bound: Bound
  words?: WordSet
  failed: boolean
  showWords: boolean
  check: () => void
  retry: () => void
  choose: (n: number, d: number) => void
}

export function Lookup({ bound, words, failed, showWords, retry, choose, check }: LookupProps) {
  const { n, d, size } = bound
  const order = n ** d
  const feasible = order <= MATRIX_LIMIT
  const [modal, setModal] = useState<'bounds' | 'words' | 'matrix' | 'python'>()
  const close = () => {
    setModal(undefined)
    if (showWords) choose(n, d)
  }
  const command = `python odd_cycle.py ${n} ${d}`
  return (
    <main className="reference">
      <div className="lookup-head">
        <h1>Independent sets</h1>
        <div className="lookup-actions">
          <button className="link-btn" onClick={() => setModal('bounds')}>
            <Table2 /> All lower bounds
          </button>
          <button className="btn" onClick={check}>
            <CircleCheck /> Check a set
          </button>
        </div>
      </div>
      <section className="lookup" aria-label="Lower bound lookup">
        <div className="lookup-fields">
          <div className="lookup-params">
            <Selector label="Cycle length" value={n} options={cycles} set={(x) => choose(x, d)} />
            <Selector label="Strong power" value={d} options={powers} set={(x) => choose(n, x)} />
          </div>
          <div className="result" aria-live="polite">
            {words ? (
              <>
                <span>Best lower bound</span>
                <div
                  className="bound-formula"
                  data-long={size >= 10_000_000 || undefined}
                  aria-label={`Independence number of C${n} power ${d} is at least ${size}`}
                >
                  <i>α</i>(<Power n={n} d={d} />) ≥ <strong>{count(size)}</strong>
                </div>
                <div className="byline">
                  {bound.parts.length === 1 && 'Source '}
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
        </div>
        {words && <Preview words={words} n={n} d={d} />}
      </section>
      <section className="resources" aria-label="Graph data">
        <Resource
          icon={<List />}
          title="Independent set"
          detail={words && count(size) + ' codewords'}
        >
          <button
            className="link-btn"
            aria-label="View independent set"
            disabled={!words}
            onClick={() => setModal('words')}
          >
            View
          </button>
          <WordDownload bound={bound} words={words} />
        </Resource>
        <Resource
          icon={<Grid3X3 />}
          title="Adjacency matrix"
          detail={
            feasible ? `${count(order)} × ${count(order)}` : `Over ${count(MATRIX_LIMIT)} vertices`
          }
        >
          {feasible ? (
            <>
              <button
                className="link-btn"
                aria-label="View adjacency matrix"
                onClick={() => setModal('matrix')}
              >
                View
              </button>
              <MatrixDownload {...bound} />
            </>
          ) : (
            <button className="link-btn" onClick={() => setModal('python')}>
              Use Python <ChevronRight />
            </button>
          )}
        </Resource>
        <Resource icon={<CodeXml />} title="Graph generator" detail={<code>odd_cycle.py</code>}>
          <button className="link-btn" onClick={() => setModal('python')}>
            Usage
          </button>
          <a
            className="btn file"
            aria-label="Download Python graph generator"
            href={generator}
            download
          >
            <Download /> PY
          </a>
        </Resource>
      </section>
      <Disclaimer />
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
      {modal === 'python' && (
        <Modal title="Python graph generator" close={close}>
          <div className="usage">
            <p>
              Download{' '}
              <a href={generator} download>
                odd_cycle.py
              </a>{' '}
              and run it with Python 3. No packages required.
            </p>
            <p>Undirected edges, one pair of vertex IDs per row</p>
            <code>{command} &gt; edges.csv</code>
            <p>Vertices in ID order, starting at zero</p>
            <code>{command} --vertices &gt; vertices.csv</code>
            <p>Adjacency matrix in the same order</p>
            <code>{command} --matrix &gt; matrix.csv</code>
            {!feasible && (
              <p>
                This graph has {count(order)} vertices. A full matrix requires about{' '}
                {(2 * order ** 2).toExponential(2)} bytes. For large powers, use the script’s
                neighbors() function to query a single vertex.
              </p>
            )}
          </div>
        </Modal>
      )}
    </main>
  )
}
