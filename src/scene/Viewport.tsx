import { useCallback, useEffect, useRef, useState } from 'react'
import { initialCamera, type Camera, type Scene } from './geometry'
import { draw, type Appearance, type ScreenPoint } from './render'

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
  const pointer = useRef<{ x: number; y: number; distance: number; id: number } | null>(null)
  const hover = useRef(-1)
  const [hint, setHint] = useState<Hint | null>(null)
  const redraw = useRef<() => void>(() => {})
  const flat = scene.view === 'Grid' || scene.dim === 1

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
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      clearHint()
      schedule()
    }
    redraw.current = schedule
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    const theme = new MutationObserver(() => {
      palette = readPalette()
      schedule()
    })
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    measure()
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      onZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      theme.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [scene, zoom, spin, focus, appearance, flat, onZoom, reset, clearHint])

  function hit(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    let index = -1,
      best = Infinity
    points.current.forEach(({ x, y, r, depth, visible }, i) => {
      if (!visible) return
      const dist = Math.hypot(x - e.clientX + rect.left, y - e.clientY + rect.top)
      if (dist > Math.max(r + 4, e.pointerType === 'touch' ? 14 : 8)) return
      // Match the paint order when a selected point covers another vertex.
      const selected = scene.nodes[i]?.selected && appearance.highlight
      const score = dist - depth * 0.5 - (selected && dist <= r ? r : 0)
      if (score < best) {
        best = score
        index = i
      }
    })
    return index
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
        aria-label="Graph. Use arrow keys to rotate, plus or minus to zoom, Enter to inspect the first point and bracket keys to step through points."
        className={'scene' + (hint ? ' over' : '') + (flat ? ' flat' : '')}
        ref={canvas}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          pointer.current = { x: e.clientX, y: e.clientY, distance: 0, id: e.pointerId }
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
          const dx = e.clientX - p.x,
            dy = e.clientY - p.y
          p.distance += Math.abs(dx) + Math.abs(dy)
          p.x = e.clientX
          p.y = e.clientY
          if (flat || p.distance < 4) return
          onStop()
          const step = scene.view === 'Lattice' ? -0.008 : 0.008
          camera.current.azimuth += dx * step
          camera.current.tilt += dy * step
          redraw.current()
        }}
        onPointerUp={(e) => {
          const p = pointer.current
          if (p?.id !== e.pointerId) return
          if (p.distance < 5) onPick(hit(e))
          pointer.current = null
          redraw.current()
        }}
        onPointerLeave={clearHint}
        onPointerCancel={() => {
          pointer.current = null
          redraw.current()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onPick(focus < 0 ? 0 : focus)
          }
          if (e.key === '[' || e.key === ']') {
            const len = scene.nodes.length
            onPick((Math.max(0, focus) + (e.key === ']' ? 1 : -1) + len) % len)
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
