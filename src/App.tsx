import { Activity, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, Moon, Sun } from 'lucide-react'
import { boundFor, cycles, loadBound, powers, type WordSet } from './data/bounds'
import { defaultConstruction, references } from './data/catalog'
import { type Vertex } from './math/cycles'
import Explorer from './components/Explorer'
import type { Graph } from './components/Controls'
import { Modal } from './components/common'
import Verify from './components/Verify'
import ImportSet from './components/ImportSet'
import { Capacity, Lookup } from './components/Library'
import SetChecker from './components/SetChecker'

const tabs = {
  sets: 'Independent sets',
  bounds: 'Shannon capacity',
  explorer: 'Explorer',
  sat: 'Verify',
} as const
type Tab = keyof typeof tabs
function route() {
  const hash = location.hash.slice(1)
  const params = new URLSearchParams(location.search)
  const id = params.get('graph')
  const [n, d] = (id ?? '').split('-').map(Number)
  const valid = cycles.includes(n) && powers.includes(d) && id === n + '-' + d
  // Preserve existing bare graph links and the original Explorer start graph.
  const tab: Tab = Object.hasOwn(tabs, hash) ? (hash as Tab) : valid && !hash ? 'explorer' : 'sets'
  const bound = valid ? boundFor(n, d) : boundFor(defaultConstruction.n, defaultConstruction.d)
  const rawLayer = params.get('layer')
  const layer = Number(rawLayer)
  const initialLayer =
    valid &&
    d > 2 &&
    String(layer) === rawLayer &&
    Number.isInteger(layer) &&
    layer >= 0 &&
    layer < n ** (d - 2)
      ? layer
      : undefined
  const initialTable = params.get('view') === 'table'
  return { tab, bound, showWords: hash === 'codewords', initialLayer, initialTable }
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
  const [{ tab, bound, showWords, initialLayer, initialTable }, setRoute] = useState(route)
  const { n, d } = bound
  const [loaded, setLoaded] = useState<{ bound: typeof bound; words?: WordSet }>()
  const [custom, setCustom] = useState<Graph>()
  const [revision, bump] = useState(0)
  const [dialog, setDialog] = useState<'import' | 'update' | 'check'>()
  const [visited, setVisited] = useState(tab === 'explorer')
  const restoreFocus = useRef<string | null>(null)
  const checked = loaded?.bound === bound
  const words = checked ? loaded.words : undefined
  const own = custom?.n === n && custom.d === d ? custom : undefined
  const graph = own ?? { n, d, vertices: words?.vertices ?? [], custom: !words }
  const needsSet = tab !== 'bounds' && !checked
  useEffect(() => {
    if (!needsSet) return
    const controller = new AbortController()
    loadBound(bound, controller.signal).then(
      (words) => {
        if (!controller.signal.aborted) setLoaded({ bound, words })
      },
      () => {
        if (!controller.signal.aborted) setLoaded({ bound })
      },
    )
    return () => controller.abort()
  }, [bound, needsSet])

  useEffect(() => {
    function change() {
      const next = route()
      if (next.tab === 'explorer') setVisited(true)
      setRoute(next)
      setDialog(undefined)
      if (!next.showWords) window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('popstate', change)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('popstate', change)
    }
  }, [])
  useEffect(() => {
    document.title = tabs[tab] + ' · Odd Cycles'
  }, [tab])

  function navigate(n: number, d: number, next: Tab, vertices?: Vertex[]) {
    const url = new URL(location.href)
    url.searchParams.set('graph', n + '-' + d)
    url.searchParams.delete('layer')
    url.searchParams.delete('view')
    url.hash = next
    history.replaceState(null, '', url)
    setDialog(undefined)
    setCustom(vertices ? { n, d, vertices, custom: true } : undefined)
    setVisited(next === 'explorer')
    setRoute(route())
    bump((x) => x + 1)
  }
  function load(n: number, d: number) {
    restoreFocus.current = document.activeElement?.closest('.params')
      ? document.activeElement.getAttribute('aria-label')
      : null
    if (checked && !words) setLoaded(undefined)
    navigate(n, d, 'explorer')
  }
  const onOpen = (n: number, d: number, vertices: Vertex[]) => {
    navigate(n, d, 'explorer', vertices)
    window.scrollTo(0, 0)
  }

  // Changing graphs remounts the explorer. Restore the stepper once it is ready.
  useLayoutEffect(() => {
    const label = restoreFocus.current
    if (!label || !checked) return
    restoreFocus.current = null
    if (document.activeElement !== document.body) return
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.params button'))
    const target = buttons.find((button) => button.getAttribute('aria-label') === label)
    const next = target?.disabled
      ? target.closest('.stepper')?.querySelector<HTMLButtonElement>('button:enabled')
      : target
    next?.focus({ preventScroll: true })
  }, [revision, checked])

  return (
    <>
      <header className="topbar">
        <a className="brand" href="./">
          <img src={import.meta.env.BASE_URL + 'cycle.svg'} alt="" width="32" height="32" />
          Odd Cycles
        </a>
        <nav aria-label="Main">
          {(['sets', 'bounds'] as const).map((t) => (
            <a key={t} href={'#' + t} aria-current={tab === t ? 'page' : undefined}>
              {tabs[t]}
            </a>
          ))}
        </nav>
        <div className="top-tools">
          <a href={references.itty.url} target="_blank" rel="noreferrer">
            Paper <ArrowUpRight />
          </a>
          <ThemeToggle />
        </div>
      </header>
      {(tab === 'sets' || (tab === 'explorer' && words && !words.vertices && !own)) && (
        <Lookup
          bound={bound}
          words={words}
          showWords={showWords}
          failed={checked && !words}
          check={() => setDialog('check')}
          update={() => setDialog('update')}
          choose={(n, d) => navigate(n, d, 'sets')}
          retry={() => setLoaded(undefined)}
        />
      )}
      {tab === 'bounds' && <Capacity update={() => setDialog('update')} />}
      {(own || (checked && (!words || words.vertices))) && visited && (
        <Activity mode={tab === 'explorer' ? 'visible' : 'hidden'}>
          <Explorer
            key={[n, d, revision, initialLayer, initialTable].join('-')}
            initialLayer={initialLayer}
            initialTable={initialTable}
            active={tab === 'explorer'}
            {...graph}
            load={load}
            onImport={() => setDialog('import')}
            onEdit={(vertices) => setCustom({ n, d, vertices, custom: true })}
          />
        </Activity>
      )}
      {tab === 'sat' && (checked || own) && <Verify {...graph} onOpen={onOpen} />}
      {dialog === 'import' && (
        <Modal title="Import a construction" close={() => setDialog(undefined)}>
          <ImportSet n={n} d={d} onOpen={onOpen} />
        </Modal>
      )}
      {(dialog === 'update' || dialog === 'check') && (
        <SetChecker
          n={n}
          d={d}
          update={dialog === 'update'}
          onOpen={onOpen}
          close={() => setDialog(undefined)}
        />
      )}
      {(tab === 'explorer' || tab === 'sat') &&
        !own &&
        !words &&
        (checked ? (
          <div className="loading" role="alert">
            Could not verify this construction. Showing an empty set.
            <button className="link-btn" onClick={() => setCustom(graph)}>
              Dismiss
            </button>
          </div>
        ) : (
          <div className="loading" role="status">
            Checking construction…
          </div>
        ))}
    </>
  )
}
