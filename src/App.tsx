import { Activity, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, Moon, Sun } from 'lucide-react'
import { verifiedVertices } from './data/verified'
import { catalog, references } from './data/catalog'
import { type Vertex } from './math/cycles'
import Explorer from './components/Explorer'
import type { Graph } from './components/Controls'
import { Modal, cycles, powers } from './components/common'
import Verify from './components/Verify'
import ImportSet from './components/ImportSet'
import { Bounds, Constructions } from './components/Library'

const tabs = {
  explorer: 'Explorer',
  constructions: 'Constructions',
  bounds: 'Bounds',
  sat: 'Verify',
} as const
type Tab = keyof typeof tabs
const initial = catalog.find((c) => c.id === '7-3')!
const initialGraph: Graph = { n: initial.n, d: initial.d, vertices: initial.vertices! }
function routeGraph() {
  const id = new URLSearchParams(location.search).get('graph')
  if (!id) return null
  const [n, d] = id.split('-').map(Number)
  return cycles.includes(n) && powers.includes(d) && id === n + '-' + d ? id : null
}

const currentTab = (): Tab => {
  const hash = location.hash.slice(1)
  return Object.hasOwn(tabs, hash) ? (hash as Tab) : 'explorer'
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  function toggle() {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setDark(!dark)
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Keep the choice for this session when browser storage is disabled.
    }
  }
  return (
    <button aria-label={label} title={label} onClick={toggle}>
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}

export default function App() {
  const [tab, setTab] = useState(currentTab)
  // Restore a layer or pair selection on return without constructing an
  // expensive hidden explorer for a direct link to the checker.
  const [visitedExplorer, setVisitedExplorer] = useState(() => currentTab() === 'explorer')
  const [importing, setImporting] = useState(false)
  const [requested, restore] = useState(() => ({ id: routeGraph() }))
  const activeId = useRef(requested.id)
  const [graph, setGraph] = useState<Graph | null>(requested.id ? null : initialGraph)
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
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.params button'))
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
    setImporting(false)
    const url = new URL(location.href)
    activeId.current = next.custom || (next.n === 7 && next.d === 3) ? null : next.n + '-' + next.d
    if (activeId.current) url.searchParams.set('graph', activeId.current)
    else url.searchParams.delete('graph')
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
      const focusLabel = button?.closest('.params') ? button.getAttribute('aria-label') : null
      setFailure('')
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
    // A deep link can target any tab. Resolve its construction before mounting
    // the form so that its initial target comes from the requested graph.
    if (!requested.id) return
    const [n, d] = requested.id.split('-').map(Number)
    const entry = catalog.find((c) => c.id === requested.id)
    const controller = new AbortController()
    const vertices = entry ? verifiedVertices(entry, controller.signal) : Promise.resolve([])
    vertices
      .then((vertices) => {
        if (!controller.signal.aborted) setGraph({ n, d, vertices })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setFailure('Could not verify this construction. Showing an empty set.')
        setGraph({ n, d, vertices: [], custom: true })
      })
    return () => controller.abort()
  }, [requested])
  useEffect(() => {
    const change = () => {
      pending.current?.abort()
      setLoading(false)
      const nextTab = currentTab()
      setTab(nextTab)
      setImporting(false)
      const id = routeGraph()
      if (nextTab === 'explorer' || id !== activeId.current)
        setVisitedExplorer(nextTab === 'explorer')
      if (id !== activeId.current) {
        activeId.current = id
        setFailure('')
        setGraph(id ? null : initialGraph)
        restore({ id })
        bump((x) => x + 1)
      }
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('popstate', change)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('popstate', change)
      pending.current?.abort()
    }
  }, [])
  useEffect(() => {
    document.title = tabs[tab] + ' · Shannon capacity of odd cycles'
  }, [tab])

  const edit = (vertices: Vertex[]) => {
    if (!graph) return
    pending.current?.abort()
    setLoading(false)
    activeId.current = null
    const url = new URL(location.href)
    url.searchParams.delete('graph')
    history.replaceState(null, '', url)
    setGraph({ ...graph, vertices, custom: true })
  }
  const onImport = () => {
    pending.current?.abort()
    setLoading(false)
    setFailure('')
    setImporting(true)
  }
  const onOpen = (n: number, d: number, vertices: Vertex[]) =>
    open({ n, d, vertices, custom: true })

  return (
    <>
      <header className="topbar">
        <nav aria-label="Main">
          {(Object.keys(tabs) as Tab[]).map((t) => {
            const name = tabs[t]
            return (
              <a key={t} href={'#' + t} aria-current={tab === t ? 'page' : undefined}>
                {name}
              </a>
            )
          })}
        </nav>
        <div className="top-tools">
          <a
            href={references.itty.url}
            title="Improved lower bounds for the Shannon capacity of odd cycles"
            aria-label="Paper by Itty et al. on arXiv"
            target="_blank"
            rel="noreferrer"
          >
            Paper <ArrowUpRight />
          </a>
          <ThemeToggle />
        </div>
      </header>
      {graph && visitedExplorer && (
        <Activity mode={tab === 'explorer' ? 'visible' : 'hidden'}>
          <Explorer
            key={revision}
            active={tab === 'explorer'}
            {...graph}
            load={load}
            onImport={onImport}
            onBounds={() => (location.hash = 'bounds')}
            onEdit={edit}
          />
        </Activity>
      )}
      {graph && tab === 'constructions' && <Constructions load={load} onImport={onImport} />}
      {graph && tab === 'bounds' && <Bounds graph={graph} load={load} />}
      {graph && tab === 'sat' && <Verify {...graph} onOpen={onOpen} />}
      {graph && importing && (
        <Modal title="Import a construction" close={() => setImporting(false)}>
          <ImportSet n={graph.n} d={graph.d} onOpen={onOpen} />
        </Modal>
      )}
      {(!graph || loading) && (
        <div className="loading" role="status">
          Loading construction…
        </div>
      )}
      {failure && (
        <div className="loading" role="alert">
          {failure}
          <button className="link-btn" onClick={() => setFailure('')}>
            Dismiss
          </button>
        </div>
      )}
    </>
  )
}
