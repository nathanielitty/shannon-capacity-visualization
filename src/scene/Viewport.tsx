import { useCallback, useEffect, useRef, useState } from 'react'
import { initialCamera, type Camera, type Scene } from './geometry'
import { draw, hitTest, type Appearance, type ScreenPoint } from './render'

interface Props {
  scene: Scene
  appearance: Appearance
  spin: boolean
  zoom: number
  focus: number
  reset: number
  onZoom: (zoom: number) => void
  onStop: () => void
  onPick: (index: number) => void
}

type Hint = { left: number; top: number; text: string; selected: boolean }
type Gesture = { x: number; y: number; dragging: boolean; id: number }

// Ignore hand jitter until the pointer actually leaves the tap area. After
// that it remains a drag, even when the pointer returns to its starting point.
export function dragStep(p: Gesture, x: number, y: number) {
  const dx = x - p.x
  const dy = y - p.y
  if (!p.dragging && Math.hypot(dx, dy) < 5) return
  p.dragging = true
  p.x = x
  p.y = y
  return { dx, dy }
}

export function keyboardPick(scene: Scene, others: boolean, focus: number, key: string) {
  const step = key === '[' ? -1 : 1
  const start = Math.max(0, focus) + (key === '[' || key === ']' ? step : 0)
  const size = scene.nodes.length
  for (let i = 0; i < size; i++) {
    const index = (start + i * step + size) % size
    if (others || scene.nodes[index].selected) return index
  }
  return -1
}

export default function Viewport({
  scene,
  appearance,
  spin,
  zoom,
  focus,
  reset,
  onZoom,
  onStop,
  onPick,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const points = useRef<ScreenPoint[]>([])
  const camera = useRef<Camera>(initialCamera(scene.view))
  const pointer = useRef<Gesture | null>(null)
  const hover = useRef(-1)
  const [hint, setHint] = useState<Hint | null>(null)
  const redraw = useRef<() => void>(() => {})
  const flat = scene.view === 'Grid' || scene.dim === 1
  const viewName =
    scene.dim === 1 ? 'Cycle' : scene.view === 'Lattice' && scene.dim === 3 ? 'Cube' : scene.view

  const clearHint = useCallback(() => {
    if (hover.current < 0) return
    hover.current = -1
    setHint(null)
    redraw.current()
  }, [])

  useEffect(() => {
    camera.current = initialCamera(scene.view)
  }, [reset, scene.view])

  // Drag and hover events share a single frame request. Only the explicit
  // rotation control requests another frame when the pointer is stationary.
  useEffect(() => {
    const el = canvas.current!
    const context = el.getContext('2d')!
    const style = getComputedStyle(el)
    const readPalette = () => ({
      paper: style.getPropertyValue('--bg').trim(),
      ink: style.getPropertyValue('--text').trim(),
      accent: style.getPropertyValue('--accent').trim(),
      muted: style.getPropertyValue('--muted').trim(),
    })
    let palette = readPalette()
    let frame = 0,
      last = 0,
      width = 0,
      height = 0
    function schedule() {
      if (!frame) frame = requestAnimationFrame(render)
    }
    function render(now: number) {
      frame = 0
      const turn = spin && hover.current < 0 && focus < 0 && !flat && !pointer.current
      if (turn && last) camera.current.azimuth += Math.min(48, now - last) * 0.00017
      last = turn ? now : 0
      points.current = draw(
        context,
        scene,
        { ...camera.current, zoom },
        width,
        height,
        appearance,
        focus,
        hover.current,
        palette,
      )
      if (turn) schedule()
    }
    function measure() {
      const rect = el.getBoundingClientRect()
      if (!el.isConnected || rect.width <= 0 || rect.height <= 0) return
      width = rect.width
      height = rect.height
      const ratio = Math.min(2, window.devicePixelRatio)
      if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
        el.width = Math.round(width * ratio)
        el.height = Math.round(height * ratio)
      }
      context.setTransform(el.width / width, 0, 0, el.height / height, 0, 0)
      clearHint()
      schedule()
    }
    redraw.current = schedule
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    // A display change can alter the backing resolution without changing
    // the element's CSS size, which ResizeObserver alone would miss.
    let resolution: MediaQueryList
    function watchResolution() {
      resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
      resolution.addEventListener('change', watchResolution, { once: true })
      measure()
    }
    const theme = new MutationObserver(() => {
      palette = readPalette()
      schedule()
    })
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    watchResolution()
    const wheel = (e: WheelEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        !e.deltaY ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      )
        return
      if ((e.deltaY > 0 && zoom <= 0.5) || (e.deltaY < 0 && zoom >= 2.5)) return
      e.preventDefault()
      onZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resolution.removeEventListener('change', watchResolution)
      theme.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [scene, zoom, spin, focus, appearance, flat, onZoom, reset, clearHint])

  function hit(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return hitTest(
      points.current,
      e.clientX - rect.left,
      e.clientY - rect.top,
      e.pointerType === 'touch',
    )
  }

  function cancelGesture() {
    if (!pointer.current) return
    pointer.current = null
    redraw.current()
  }

  function preview(e: React.PointerEvent<HTMLCanvasElement>) {
    const i = hit(e)
    if (i === hover.current) return
    const node = scene.nodes[i]
    if (!node) return clearHint()
    const { x, y } = points.current[i]
    const text = '(' + node.tuple.join(', ') + ')'
    const width = e.currentTarget.clientWidth
    const inset = Math.min(width / 2, 24 + text.length * 4)
    hover.current = i
    setHint({
      left: Math.max(inset, Math.min(width - inset, x)),
      top: y,
      text,
      selected: node.selected,
    })
    redraw.current()
  }

  return (
    <>
      <canvas
        tabIndex={0}
        aria-label={`${viewName} graph. ${flat ? '' : 'Use arrow keys to rotate. '}Press plus or minus to zoom, Enter to inspect a vertex and bracket keys to step through ${appearance.others ? 'vertices' : 'the independent set'}.`}
        className={'scene' + (hint ? ' over' : '') + (flat ? ' flat' : '')}
        ref={canvas}
        onPointerDown={(e) => {
          if (!e.isPrimary) return cancelGesture()
          if (e.button !== 0) return
          pointer.current = { x: e.clientX, y: e.clientY, dragging: false, id: e.pointerId }
          clearHint()
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const p = pointer.current
          if (!p) {
            if (e.pointerType !== 'touch') preview(e)
            return
          }
          if (e.pointerId !== p.id) return
          const delta = dragStep(p, e.clientX, e.clientY)
          if (flat || !delta) return
          onStop()
          const step = scene.view === 'Lattice' ? -0.008 : 0.008
          camera.current.azimuth += delta.dx * step
          camera.current.tilt += delta.dy * step
          redraw.current()
        }}
        onPointerUp={(e) => {
          const p = pointer.current
          if (p?.id !== e.pointerId) return
          if (!dragStep(p, e.clientX, e.clientY)) onPick(hit(e))
          cancelGesture()
        }}
        onPointerLeave={clearHint}
        onPointerCancel={cancelGesture}
        onLostPointerCapture={(e) => {
          if (pointer.current?.id === e.pointerId) cancelGesture()
        }}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return
          if (['Enter', ' ', '[', ']'].includes(e.key)) {
            e.preventDefault()
            clearHint()
            onPick(keyboardPick(scene, appearance.others, focus, e.key))
          }
          if (e.key === '+' || e.key === '=') onZoom(zoom + 0.1)
          if (e.key === '-') onZoom(zoom - 0.1)
          if (!flat && e.key.startsWith('Arrow')) {
            e.preventDefault()
            clearHint()
            onStop()
            const step = scene.view === 'Lattice' ? -0.2 : 0.2
            camera.current.azimuth +=
              e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
            camera.current.tilt += e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
            redraw.current()
          }
        }}
      />
      {hint && (
        <div
          className="graph-tip"
          style={{
            left: hint.left,
            top: hint.top,
            transform: hint.top < 60 ? 'translate(-50%, 14px)' : undefined,
            maxWidth: 'calc(100% - 10px)',
            whiteSpace: 'normal',
            width: 'max-content',
          }}
        >
          <i className={hint.selected ? 'dot' : 'dot other'} />
          {hint.text}
        </div>
      )}
    </>
  )
}
