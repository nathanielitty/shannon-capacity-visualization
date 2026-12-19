import { useEffect, useRef, useState } from 'react'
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
  const [hover, setHover] = useState(-1)
  const [revision, redraw] = useState(0)
  const start = useRef<number | null>(null)
  const flat = scene.view === 'Grid' || scene.dim === 1

  useEffect(() => {
    camera.current = initialCamera(scene.view)
    start.current = reset ? -Infinity : null
  }, [reset, scene.view])

  // Only the canvas updates during rotation. Stop requesting frames when stationary.
  useEffect(() => {
    const el = canvas.current!
    const context = el.getContext('2d')!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0,
      last = 0,
      width = 0,
      height = 0
    let dirty = true
    function render(now: number) {
      start.current ??= now
      const time = reduced || flat ? 1 : Math.min(Math.max(0, now - start.current) / 850, 1)
      const intro = 1 - (1 - time) ** 4
      const turn = spin && hover < 0 && focus < 0 && !flat
      if (turn && !dirty && now - last < 1000 / 50) {
        frame = requestAnimationFrame(render)
        return
      }
      if (turn && last) camera.current.azimuth += Math.min(48, now - last) * 0.00012
      last = now
      const cam = {
        ...camera.current,
        azimuth: camera.current.azimuth - 0.33 * (1 - intro),
        zoom: zoom * (0.94 + intro * 0.06),
      }
      if (dirty || turn || time < 1) {
        points.current = draw(context, scene, cam, width, height, appearance, focus, intro)
        dirty = time < 1
      }
      if (time < 1 || turn) frame = requestAnimationFrame(render)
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
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
      }
      dirty = true
      cancelAnimationFrame(frame)
      render(performance.now())
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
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
      el.removeEventListener('wheel', wheel)
    }
  }, [scene, zoom, spin, hover, focus, appearance, revision, flat, onZoom, reset])

  function hit(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    let index = -1,
      best = Infinity
    points.current.forEach(({ x, y, r, depth }, i) => {
      if (!appearance.others && !scene.nodes[i]?.selected) return
      const dist = Math.hypot(x - e.clientX + rect.left, y - e.clientY + rect.top)
      if (dist > Math.max(r + 4, e.pointerType === 'touch' ? 14 : 8)) return
      const score = dist - 2 * depth
      if (score < best) {
        best = score
        index = i
      }
    })
    return index
  }
  const point = points.current[hover]
  const node = scene.nodes[hover]
  return (
    <>
      <canvas
        tabIndex={0}
        aria-label="Graph. Use arrow keys to rotate, plus or minus to zoom, Enter to inspect the first point and bracket keys to step through points."
        className={'scene' + (hover >= 0 ? ' over' : '') + (flat ? ' flat' : '')}
        ref={canvas}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          pointer.current = { x: e.clientX, y: e.clientY, distance: 0, id: e.pointerId }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const p = pointer.current
          if (!p) {
            if (e.pointerType !== 'touch') setHover(hit(e))
            return
          }
          if (e.pointerId !== p.id) return
          const dx = e.clientX - p.x,
            dy = e.clientY - p.y
          p.distance += Math.abs(dx) + Math.abs(dy)
          p.x = e.clientX
          p.y = e.clientY
          if (flat || p.distance < 4) return
          setHover(-1)
          onStop()
          camera.current.azimuth += dx * 0.008
          camera.current.tilt += dy * 0.008
          redraw((x) => x + 1)
        }}
        onPointerUp={(e) => {
          const p = pointer.current
          if (p?.id !== e.pointerId) return
          if (p.distance < 5) {
            setHover(-1)
            onPick(hit(e))
          }
          pointer.current = null
        }}
        onPointerLeave={() => setHover(-1)}
        onPointerCancel={() => {
          pointer.current = null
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
            onStop()
            camera.current.azimuth +=
              e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0
            camera.current.tilt += e.key === 'ArrowDown' ? 0.2 : e.key === 'ArrowUp' ? -0.2 : 0
            redraw((x) => x + 1)
          }
        }}
      />
      {point && node && (
        <div className="graph-tip" style={{ left: point.x, top: point.y }}>
          <i className={node.selected ? 'dot amber' : 'dot'} />({node.tuple.join(', ')})
        </div>
      )}
    </>
  )
}
