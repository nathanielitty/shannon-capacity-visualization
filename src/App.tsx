import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, ChartNoAxesCombined, Layers, Orbit, SquareTerminal } from 'lucide-react'
import { verifiedVertices } from './data/verified'
import { catalog } from './data/catalog'
import { type Vertex } from './math/cycles'
import Explorer from './components/Explorer'
import type { Graph } from './components/Controls'
import { Github, Modal } from './components/common'
import SatLab from './components/SatLab'
import ImportSet from './components/ImportSet'
import { Bounds, Constructions, Guide } from './components/Library'

const tabs = {
  explorer: ['Explorer', Orbit],
  constructions: ['Constructions', Layers],
  bounds: ['Bounds', ChartNoAxesCombined],
  sat: ['SAT Lab', SquareTerminal],
} as const
type Tab = keyof typeof tabs
const initial = catalog.find((c) => c.id === '7-3')!
const initialGraph: Graph = { n: initial.n, d: initial.d, vertices: initial.vertices! }
const currentTab = (): Tab => {
  const hash = location.hash.slice(1)
  return Object.hasOwn(tabs, hash) ? (hash as Tab) : 'explorer'
}

export default function App() {
  const [tab, setTab] = useState(currentTab)
  const [dialog, setDialog] = useState<'help' | 'import' | null>(null)
  const [graph, setGraph] = useState(initialGraph)
  const [revision, bump] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState('')
  const restoreFocus = useRef<string | null>(null)
  // Changing graphs remounts the explorer. Restore the stepper only after
  // React commits its replacement, and never if the user moved on.
  useLayoutEffect(() => {
    const label = restoreFocus.current
    restoreFocus.current = null
    if (!label || document.activeElement !== document.body) return
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.controls button'))
    const target = buttons.find((button) => button.getAttribute('aria-label') === label)
    const next = target?.disabled
      ? target.closest('.stepper')?.querySelector<HTMLButtonElement>('button:enabled')
      : target
    next?.focus({ preventScroll: true })
  }, [revision])

  const pending = useRef<AbortController | null>(null)

  const open = useCallback((next: Graph) => {
    pending.current?.abort()
    setGraph(next)
    bump((x) => x + 1)
    setLoading(false)
    setFailure('')
    setDialog(null)
    const url = new URL(location.href)
    if (
      next.custom ||
      (next.n === 7 && next.d === 3) ||
      !catalog.some((c) => c.n === next.n && c.d === next.d)
    )
      url.searchParams.delete('graph')
    else url.searchParams.set('graph', next.n + '-' + next.d)
    history.replaceState(null, '', url)
    if (currentTab() !== 'explorer') location.hash = 'explorer'
    else if (next.custom) requestAnimationFrame(() => window.scrollTo(0, 0))
  }, [])
  const load = useCallback(
    async (n: number, d: number) => {
      pending.current?.abort()
      const control = new AbortController()
      pending.current = control
      const entry = catalog.find((c) => c.n === n && c.d === d)
      const button = document.activeElement
      const focusLabel = button?.closest('.controls') ? button.getAttribute('aria-label') : null
      setLoading(true)
      try {
        const vertices = entry ? await verifiedVertices(entry, control.signal) : []
        if (!control.signal.aborted) {
          restoreFocus.current = document.activeElement === button ? focusLabel : null
          open({ n, d, vertices })
        }
      } catch {
        if (!control.signal.aborted) {
          setLoading(false)
          setFailure(
            'Could not load and verify those coordinates. Check your connection and try again.',
          )
        }
      }
    },
    [open],
  )
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('graph')
    const example = catalog.find((c) => c.id === id)
    if (example && currentTab() === 'explorer') void load(example.n, example.d)
    const change = () => {
      pending.current?.abort()
      setLoading(false)
      setTab(currentTab())
      setDialog(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => {
      window.removeEventListener('hashchange', change)
      pending.current?.abort()
    }
  }, [load])
  useEffect(() => {
    document.title = 'Shannon Atlas · ' + tabs[tab][0]
  }, [tab])

  function edit(vertices: Vertex[]) {
    const url = new URL(location.href)
    url.searchParams.delete('graph')
    history.replaceState(null, '', url)
    setGraph({ ...graph, vertices, custom: true })
  }
  const onImport = () => setDialog('import')
  const onOpen = (n: number, d: number, vertices: Vertex[]) =>
    open({ n, d, vertices, custom: true })

  return (
    <>
      <header className="topbar">
        <a className="wordmark" href="#explorer">
          <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
          Shannon Atlas
        </a>
        <nav aria-label="Main">
          {(Object.keys(tabs) as Tab[]).map((t) => {
            const [name, Icon] = tabs[t]
            return (
              <a key={t} href={'#' + t} aria-current={tab === t ? 'page' : undefined}>
                <Icon />
                {name}
              </a>
            )
          })}
        </nav>
        <div className="top-tools">
          <button onClick={() => setDialog('help')}>
            <BookOpen /> Guide
          </button>
          <span className="vr" />
          <a
            href="https://github.com/nathanielitty/shannon-capacity-visualization"
            aria-label="Source code on GitHub"
            title="Source code on GitHub"
            target="_blank"
            rel="noreferrer"
          >
            <Github />
          </a>
        </div>
      </header>
      {tab === 'explorer' && (
        <Explorer
          key={revision}
          {...graph}
          load={load}
          onImport={onImport}
          onGuide={() => setDialog('help')}
          onBounds={() => (location.hash = 'bounds')}
          onEdit={edit}
        />
      )}
      {tab === 'constructions' && <Constructions load={load} onImport={onImport} />}
      {tab === 'bounds' && <Bounds graph={graph} load={load} />}
      {tab === 'sat' && <SatLab {...graph} onOpen={onOpen} onImport={onImport} />}
      {dialog === 'help' && (
        <Modal title="Exploring Shannon capacity" close={() => setDialog(null)}>
          <Guide load={load} />
        </Modal>
      )}
      {dialog === 'import' && (
        <Modal title="Import a construction" close={() => setDialog(null)}>
          <ImportSet n={graph.n} d={graph.d} onOpen={onOpen} />
        </Modal>
      )}
      {loading && (
        <div className="loading panel" role="status">
          Loading construction…
        </div>
      )}
      {failure && (
        <div className="loading panel" role="alert">
          {failure}
          <button className="link-btn" onClick={() => setFailure('')}>
            Dismiss
          </button>
        </div>
      )}
    </>
  )
}
