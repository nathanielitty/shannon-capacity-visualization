import { Activity, useEffect, useMemo, useState, useLayoutEffect, useRef } from 'react'
import { ArrowUpRight, FileText, Moon, Sun } from 'lucide-react'
import { boundFor, cycles, powers, wordSet } from './data/bounds'
import { useConstruction } from './data/useConstruction'
import { defaultConstruction, references } from './data/catalog'
import { type Vertex } from './math/cycles'
import Explorer from './components/Explorer'
import Verify from './components/Verify'
import { Capacity } from './components/Library'
import SetChecker from './components/SetChecker'

const tabs = {
  sets: 'Independent sets',
  bounds: 'Shannon capacity',
  sat: 'SAT',
} as const
type Tab = keyof typeof tabs
function route() {
  const hash = location.hash.slice(1)
  const params = new URLSearchParams(location.search)
  const id = params.get('graph')
  const [n, d] = (id ?? '').split('-').map(Number)
  const valid = cycles.includes(n) && powers.includes(d) && id === n + '-' + d
  // Bare graph links and the old #explorer links open the same figure.
  const tab: Tab = Object.hasOwn(tabs, hash) ? (hash as Tab) : 'sets'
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
  return {
    tab,
    bound,
    satBound: valid ? bound : boundFor(7, 4),
    full: hash === 'figure',
    showWords: hash === 'codewords',
    initialLayer,
    initialTable,
  }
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
  const [{ tab, bound, satBound, full, showWords, initialLayer, initialTable }, setRoute] =
    useState(route)
  const { n, d } = bound
  const [custom, setCustom] = useState<{ n: number; d: number; vertices: Vertex[] }>()
  const [revision, bump] = useState(0)
  const [dialog, setDialog] = useState<'update' | 'check'>()
  const own = custom?.n === n && custom.d === d ? custom : undefined
  const { checked, words, retry } = useConstruction(bound, tab === 'sets' && !own)
  const edited = useMemo(() => own && wordSet([own.vertices]), [own])

  useEffect(() => {
    function change() {
      const next = route()
      setRoute(next)
      setDialog(undefined)
      if (!next.showWords && !next.full) window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('popstate', change)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('popstate', change)
    }
  }, [])
  useEffect(() => {
    document.title =
      tab === 'bounds'
        ? 'Shannon capacity of odd cycles'
        : tabs[tab] + ' · Shannon capacity of odd cycles'
  }, [tab])

  // Changing parameters replaces the diagram. Keep keyboard users on the control they changed.
  const restore = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!restore.current) return
    document.getElementById(restore.current)?.focus({ preventScroll: true })
    restore.current = null
  }, [revision])
  function choose(n: number, d: number, vertices?: Vertex[]) {
    restore.current = document.activeElement?.closest('.lookup-params')
      ? document.activeElement.id
      : null
    const url = new URL(location.href)
    url.searchParams.set('graph', n + '-' + d)
    url.searchParams.delete('layer')
    url.searchParams.delete('view')
    url.hash = 'sets'
    history.replaceState(null, '', url)
    setDialog(undefined)
    setCustom(vertices ? { n, d, vertices } : undefined)
    setRoute(route())
    bump((x) => x + 1)
  }
  function toggleFull() {
    if (full && history.state?.figure) {
      history.back()
      return
    }
    const url = new URL(location.href)
    url.hash = full ? 'sets' : 'figure'
    if (full) history.replaceState(null, '', url)
    else history.pushState({ figure: true }, '', url)
    setRoute(route())
  }

  function onOpen(n: number, d: number, vertices: Vertex[]) {
    choose(n, d, vertices)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <header className="topbar" hidden={full}>
        <nav aria-label="Main">
          {(['sets', 'bounds', 'sat'] as const).map((t) => (
            <a key={t} href={'#' + t} aria-current={tab === t ? 'page' : undefined}>
              {tabs[t]}
            </a>
          ))}
        </nav>
        <div className="top-tools">
          <a
            href={references.itty.url}
            target="_blank"
            rel="noreferrer"
            aria-label="Paper"
            title="Paper"
          >
            <FileText className="paper-icon" />
            <span>Paper</span> <ArrowUpRight />
          </a>
          <ThemeToggle />
        </div>
      </header>
      {(tab === 'sets' || checked || own) && (
        <Activity mode={tab === 'sets' ? 'visible' : 'hidden'}>
          <Explorer
            key={[n, d, revision, initialLayer, initialTable].join('-')}
            bound={bound}
            words={edited ?? words}
            custom={!!own}
            failed={checked && !words && !own}
            showWords={showWords}
            closeWords={() => {
              history.replaceState(null, '', '#sets')
              setRoute(route())
            }}
            initialLayer={initialLayer}
            initialTable={initialTable}
            full={full}
            toggleFull={toggleFull}
            choose={choose}
            check={() => setDialog('check')}
            update={() => setDialog('update')}
            retry={retry}
            onEdit={(vertices) => setCustom({ n, d, vertices })}
          />
        </Activity>
      )}
      {tab === 'bounds' && <Capacity update={() => setDialog('update')} />}
      {tab === 'sat' && (
        <Verify
          key={satBound.n + '-' + satBound.d}
          initial={own ? bound : satBound}
          current={edited ?? (satBound === bound ? words : undefined)}
          onOpen={onOpen}
        />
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
    </>
  )
}
