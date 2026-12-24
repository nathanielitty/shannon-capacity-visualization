import { useMemo, useState } from 'react'
import type { WordSet } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import type { Problem } from '../sat/proof'
import { indexOf } from '../scene/geometry'
import { groupOrigins } from '../scene/packing'
import { sectionGroups } from '../scene/sections'
import Cycle from '../scene/Cycle'
import PaperGraph from '../scene/PaperGraph'
import { count } from './common'

interface PinBoardProps {
  problem: Problem
  words?: WordSet
  fixed: Vertex
  setFixed: (fixed: Vertex) => void
  toggle: (v: Vertex) => void
  clear: () => void
  busy: boolean
  loading: boolean
}

export default function PinBoard({
  problem,
  words,
  fixed,
  setFixed,
  toggle,
  clear,
  busy,
  loading,
}: PinBoardProps) {
  const { n, d, pinned = [] } = problem
  const [edges, setEdges] = useState(true)
  const layer = indexOf(fixed, n)
  const groups = useMemo(
    () => (words ? sectionGroups(words, n, fixed) : new Map<number, Vertex[]>()),
    [words, n, fixed],
  )
  // Figure cells count from the bottom left. The solver uses full DIMACS IDs.
  const grouped = useMemo(() => groupOrigins(pinned, n), [pinned, n])
  const members = groups.get(layer)?.length ?? 0
  const pins = new Set((grouped.get(layer) ?? []).map(([x, y = 0]) => y * n + x))
  return (
    <section className="pin-board" aria-label="Pin vertices">
      <div className="figure-tools">
        {fixed.length > 0 ? (
          <div className="coordinates" role="group" aria-label="Layer">
            {fixed.map((value, i) => (
              <label key={i}>
                <i className="math">
                  x<sub>{i + 3}</sub>
                </i>
                <select
                  value={value}
                  aria-label={'Coordinate ' + (i + 3)}
                  onChange={(e) => {
                    const next = fixed.slice()
                    next[i] = Number(e.target.value)
                    setFixed(next)
                  }}
                >
                  {Array.from({ length: n }, (_, x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : (
          <span>{count(n ** d)} vertices</span>
        )}
        {d > 1 && (
          <button
            className="toggle edge-toggle"
            role="switch"
            aria-checked={edges}
            onClick={() => setEdges(!edges)}
          >
            Show edges <i />
          </button>
        )}
      </div>
      <div className="drawing" inert={busy}>
        {d === 1 ? (
          <Cycle n={n} vertices={groups.get(0) ?? []} pins={pins} select={toggle} table={false} />
        ) : (
          <PaperGraph
            n={n}
            fixed={fixed}
            groups={groups}
            pins={pins}
            select={toggle}
            showEdges={edges}
          />
        )}
      </div>
      <div className="figure-caption">
        <output>
          {words ? (
            <>
              <i className="set-symbol" aria-hidden="true" />
              {members} {members === 1 ? 'word' : 'words'} in {d > 2 ? 'layer' : 'set'}
            </>
          ) : loading ? (
            'Loading set…'
          ) : (
            'Set unavailable'
          )}
        </output>
        {pinned.length ? (
          <button type="button" className="link-btn" disabled={busy} onClick={clear}>
            Clear {count(pinned.length)} {pinned.length === 1 ? 'pin' : 'pins'}
          </button>
        ) : (
          <span>Click to pin a vertex.</span>
        )}
      </div>
    </section>
  )
}
