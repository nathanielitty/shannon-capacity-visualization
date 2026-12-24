import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Maximize, Minimize, X } from 'lucide-react'
import { adjacent, type Vertex } from '../math/cycles'
import { indexOf } from '../scene/geometry'
import { useSection } from '../scene/useSection'
import Coordinates from '../scene/Coordinates'
import Cycle from '../scene/Cycle'
import PaperGraph, { NumberedSquares, WordLayers } from '../scene/PaperGraph'
import Packing, { Planes } from '../scene/Packing'
import { LayerStepper, Parameters, Resources, type ExplorerProps, type Panel } from './Controls'
import { AllBounds, Codewords, Disclaimer, Matrix } from './Library'
import { Modal, Power, vertexLabel } from './common'

export default function Explorer(props: ExplorerProps) {
  const {
    bound,
    words,
    custom,
    full,
    toggleFull,
    initialTable,
    initialLayer,
    onEdit,
    choose,
    showWords,
  } = props
  const { n, d } = bound
  const vertices = words?.vertices
  const [table, setTable] = useState(initialTable)
  const [showEdges, setShowEdges] = useState(true)
  const [modal, setModal] = useState<Panel>()
  const [selected, select] = useState<Vertex>()
  const [pointer, setPointer] = useState<number>()
  const [hover, setHover] = useState<number | null>(null)
  const {
    layers,
    groups,
    section,
    cube,
    index,
    fixed,
    contains,
    canStep,
    step,
    setLayer,
    setPosition,
  } = useSection(n, d, words, initialLayer)
  const inSet = selected && contains(selected)
  const conflicts = useMemo(
    () => (!selected || inSet || !vertices ? [] : vertices.filter((v) => adjacent(selected, v, n))),
    [selected, inSet, vertices, n],
  )
  const members = groups.get(index) ?? []
  const panel = modal ?? (showWords ? 'words' : undefined)
  const close = () => {
    setModal(undefined)
    if (showWords) props.closeWords()
  }

  const fullscreenButton = useRef<HTMLButtonElement>(null)
  const previousFull = useRef(full)
  const viewport = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (previousFull.current === full) return
    previousFull.current = full
    fullscreenButton.current?.focus({ preventScroll: true })
    if (full) window.scrollTo(0, 0)
    else viewport.current?.scrollIntoView({ block: 'nearest' })
  }, [full])
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]')) return
      if (full) toggleFull()
      else select(undefined)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [full, toggleFull])

  function clearPointer() {
    setPointer(undefined)
    setHover(null)
  }
  function switchTable(show: boolean) {
    if (show === table) return
    clearPointer()
    if (show && !inSet) select(undefined)
    if (!show && selected) setLayer(indexOf(selected.slice(2), n))
    setTable(show)
  }
  function changeLayer(id: number) {
    clearPointer()
    select(undefined)
    setLayer(id)
  }
  function pick(word: Vertex, position?: number) {
    if (position !== undefined) setPosition(position)
    close()
    changeLayer(indexOf(word.slice(2), n))
    select(word)
    requestAnimationFrame(() => viewport.current?.querySelector<HTMLElement>('.inspector')?.focus())
  }
  function edit() {
    if (!vertices || !selected || conflicts.length) return
    const id = indexOf(selected, n)
    onEdit(inSet ? vertices.filter((v) => indexOf(v, n) !== id) : [...vertices, selected])
    changeLayer(index)
  }

  const controls = { ...props, open: setModal }
  const diagram = { n, groups, fixed, selected, select }
  const highlight = { pointer, setPointer }
  const activeBox = hover === null ? undefined : section?.cells[hover]?.word

  return (
    <main className={'reference home' + (full ? ' expanded' : '')}>
      <div className="lookup">
        <aside className="sidebar" hidden={full}>
          <Parameters {...controls} />
          <Resources {...controls} />
          {words && layers && d > 2 && (
            <section
              className="layer-panel"
              style={{ '--columns': n <= 8 ? n : Math.ceil(n / 2) } as CSSProperties}
              aria-label="Layers"
            >
              {d > 3 && (
                <Coordinates
                  n={n}
                  d={d}
                  cube={cube}
                  neighbor={layers.neighbor}
                  change={(id) => changeLayer(layers.layerFor(id))}
                />
              )}
              {table ? (
                <Planes
                  {...diagram}
                  emphasis={activeBox ?? selected}
                  changeSlice={(z) => changeLayer(z * layers.stride + cube)}
                />
              ) : (
                <WordLayers
                  {...diagram}
                  changeSlice={(z) => changeLayer(z * layers.stride + cube)}
                />
              )}
            </section>
          )}
          {words && d === 2 && !table && (
            <div className="square-example">
              <NumberedSquares {...diagram} {...highlight} />
              <a href="https://arxiv.org/pdf/1504.01472#page=3" target="_blank" rel="noreferrer">
                Mathew &amp; Östergård, Fig. 1
              </a>
              {n !== 5 && (
                <button className="link-btn" onClick={() => choose(5, 2)}>
                  Open <Power n={5} d={2} />
                </button>
              )}
            </div>
          )}
        </aside>
        <section className="illustration" ref={viewport} aria-label="Independent set figure">
          <div className="figure-tools">
            <div role="group" aria-label="View" className="view-tools segmented">
              <button aria-pressed={!table} onClick={() => switchTable(false)}>
                Graph
              </button>
              <button
                disabled={props.failed}
                aria-pressed={table}
                onClick={() => switchTable(true)}
              >
                Table
              </button>
            </div>
            {full && (
              <span className="figure-title">
                <Power {...bound} />
              </span>
            )}
            {!table && d > 1 && (
              <button
                className="toggle edge-toggle"
                role="switch"
                aria-checked={showEdges}
                onClick={() => setShowEdges(!showEdges)}
              >
                Show edges
                <i />
              </button>
            )}
            <button
              className="expand"
              disabled={!full && !words}
              onClick={toggleFull}
              ref={fullscreenButton}
            >
              {full ? <Minimize /> : <Maximize />}
              {full ? 'Exit full screen' : 'Full screen'}
            </button>
          </div>
          {words || (props.failed && !full && !table) ? (
            <>
              <div className="drawing">
                {d === 1 ? (
                  <Cycle
                    n={n}
                    vertices={members}
                    selected={selected}
                    select={select}
                    table={table}
                  />
                ) : table && section ? (
                  <Packing
                    n={n}
                    fixed={fixed}
                    select={select}
                    selected={selected}
                    section={section}
                    hover={hover}
                    setHover={setHover}
                  />
                ) : (
                  <PaperGraph {...diagram} {...highlight} showEdges={showEdges} />
                )}
              </div>
              <div className="figure-caption">
                <LayerStepper
                  fixed={fixed}
                  canStep={canStep}
                  step={(direction) => {
                    clearPointer()
                    select(undefined)
                    step(direction)
                  }}
                />
                {words && !table && (
                  <output>
                    <i className="dot filled" />
                    {members.length} {members.length === 1 ? 'word' : 'words'}{' '}
                    {d > 2 ? 'in layer' : 'in set'}
                  </output>
                )}
              </div>
              {selected && (
                <div
                  className="inspector"
                  role="region"
                  aria-label="Vertex details"
                  aria-live="polite"
                  tabIndex={-1}
                >
                  <div>
                    <strong>{vertexLabel(selected)}</strong>
                    <p>
                      {conflicts.length ? (
                        <>
                          Adjacent to{' '}
                          {conflicts.slice(0, 3).map((v) => (
                            <button
                              key={v.join()}
                              className="conflict-link"
                              onClick={() => pick(v)}
                            >
                              {vertexLabel(v)}
                            </button>
                          ))}
                          {conflicts.length > 3 ? ' and ' + (conflicts.length - 3) + ' more' : ''}{' '}
                          in the set.
                        </>
                      ) : inSet ? (
                        'In the independent set.'
                      ) : vertices ? (
                        'No neighbors in the set.'
                      ) : words ? (
                        'Outside the independent set.'
                      ) : (
                        'Set unavailable.'
                      )}
                    </p>
                  </div>
                  {vertices && !conflicts.length && (
                    <button className="btn" onClick={edit}>
                      {inSet ? 'Remove from set' : 'Add to set'}
                    </button>
                  )}
                  <button
                    className="icon-btn"
                    aria-label="Close vertex details"
                    onClick={() => select(undefined)}
                  >
                    <X />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="drawing" aria-busy={!props.failed}>
              {full && (props.failed ? 'Could not verify this set.' : 'Checking codewords…')}
            </div>
          )}
        </section>
      </div>
      {!full && <Disclaimer update={props.update} />}
      {panel === 'bounds' && (
        <Modal title="Independence numbers" close={close}>
          <AllBounds
            bound={bound}
            choose={(n, d) => {
              setModal(undefined)
              choose(n, d)
            }}
          />
        </Modal>
      )}
      {panel === 'words' && words && (
        <Modal title="Codewords" close={close}>
          <Codewords bound={bound} words={words} custom={custom} pick={pick} />
        </Modal>
      )}
      {panel === 'matrix' && (
        <Modal title="Adjacency matrix" close={close}>
          <Matrix bound={bound} />
        </Modal>
      )}
    </main>
  )
}
