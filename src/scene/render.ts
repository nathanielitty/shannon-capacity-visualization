import { rotation, torusRadii, type Point, type Scene, type Camera } from './geometry'

const defaultPalette = { paper: '#faf9f5', ink: '#24211d', accent: '#bc3b21', muted: '#68635b' }

export type ScreenPoint = {
  x: number
  y: number
  depth: number
  light: number
  r: number
  visible: boolean
  paintOrder: number
}

export interface Appearance {
  edges: boolean
  highlight: boolean
  others: boolean
}

/** Resolve overlapping markers in drawing order, then allow a small miss. */
export function hitTest(points: ScreenPoint[], x: number, y: number, touch: boolean) {
  let index = -1
  let best = Infinity
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (!p.visible) continue
    const distance = Math.hypot(p.x - x, p.y - y)
    if (distance > Math.max(p.r + 4, touch ? 14 : 8)) continue
    const gap = Math.max(0, distance - p.r)
    if (gap < best || (gap === best && p.paintOrder > points[index].paintOrder)) {
      index = i
      best = gap
    }
  }
  return index
}

/** The lattice uses parallel projection so each step on an axis has the same length. */
function cubeScale(scene: Scene, width: number, height: number) {
  const side = 2 * Math.abs(scene.nodes[0].point[0])
  // Horizontal rotation involves only two dimensions. Leave room for the scales.
  return Math.min(
    (width - 92) / (side * Math.sqrt(2)),
    (height - 46) / (side * Math.sqrt(scene.dim)),
  )
}

const focal = 4.8
const torusLift = 0.056

// Fit the continuous surface, so spinning a sparse grid never changes its scale.
function torusScale(normal: Point, cx: number, cy: number, markerScale: (size: number) => number) {
  const { ring, tube } = torusRadii
  function fits(size: number, axis: number, room: number) {
    // A screen edge at distance 'room' gives a plane in camera space:
    // size * coordinate + (room / focal) * depth <= room - marker.
    // The ring contributes its radius in the ring plane, the tube in all directions.
    const slope = room / focal
    const length = Math.hypot(size, slope)
    const axial = axis * size + normal[2] * slope
    const radial = Math.sqrt(Math.max(0, length ** 2 - axial ** 2))
    const marker = 8 * markerScale(size) * 1.15
    return ring * radial + tube * length + marker <= room
  }
  let low = 0
  let high = Math.min(cx * 0.88, cy * 1.02)
  for (let i = 0; i < 12; i++) {
    const size = i === 0 ? high : (low + high) / 2
    const lift = torusLift * size
    if (
      fits(size, normal[0], cx - 4) &&
      fits(size, -normal[0], cx - 4) &&
      fits(size, normal[1], cy - 4 + lift) &&
      fits(size, -normal[1], cy - 4 - lift)
    ) {
      if (i === 0) return high
      low = size
    } else high = size
  }
  return low
}

function scales(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  points: ScreenPoint[],
  width: number,
  height: number,
  { ink, muted }: typeof defaultPalette,
) {
  const { n, dim } = scene
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const small = Math.min(width, height) < 440
  const labels: { x: number; y: number }[] = []
  const label = (x: number, y: number, text: string) => {
    if (x < 11 || x > width - 11 || y < 10 || y > height - 10) return
    if (labels.some((p) => Math.hypot(p.x - x, p.y - y) < 15)) return
    ctx.fillText(text, x, y)
    labels.push({ x, y })
  }

  // For each coordinate choose an outermost parallel edge of the projected cube.
  // This keeps numbers on the silhouette while dragging, even after a half turn.
  for (let axis = 0; axis < dim; axis++) {
    const stride = n ** (dim - axis - 1)
    const dx = points[stride].x - points[0].x
    const dy = points[stride].y - points[0].y
    const step = Math.hypot(dx, dy)
    if (step * (n - 1) < 40) continue
    const sign = axis === 2 ? -1 : 1
    const nx = (sign * dy) / step
    const ny = (-sign * dx) / step
    let first = 0
    for (let d = 0; d < dim; d++) {
      if (d === axis) continue
      const vertex = (n - 1) * n ** (dim - d - 1)
      if ((points[vertex].x - points[0].x) * nx + (points[vertex].y - points[0].y) * ny > 0) {
        first += vertex
      }
    }
    const origin = points[first]
    const mid = (n - 1) / 2
    const ticks = step > (n > 9 ? 21 : 17)
    let gap = 15
    for (let i = 0; i < n; i++) {
      gap = Math.max(gap, points[first + stride * i].r + 8)
    }
    const offset = ticks ? gap + (small ? 17 : 21) : gap
    ctx.fillStyle = ink
    ctx.font = small
      ? 'italic 17px "Source Serif 4 Variable", serif'
      : 'italic 20px "Source Serif 4 Variable", serif'
    label(
      origin.x + mid * dx + nx * offset,
      origin.y + mid * dy + ny * offset,
      ['x₁', 'x₂', 'x₃'][axis],
    )
    ctx.fillStyle = muted
    ctx.font = small ? '11px "IBM Plex Mono", monospace' : '12px "IBM Plex Mono", monospace'
    for (let i = 0; i < n; i++) {
      if (!ticks && i && i < n - 1) continue
      const { x, y } = points[first + stride * i]
      label(x + nx * gap, y + ny * gap, String(i))
    }
  }
  ctx.restore()
}

function edges(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  points: ScreenPoint[],
  size: number,
  options: Appearance,
  focus: number,
  ink: string,
) {
  const { nodes, view, dim, n } = scene
  const cube = view === 'Lattice' && dim > 1
  const torus = view === 'Torus' && dim > 1
  const near = new Set<number>()
  if (focus < 0 && (!options.edges || !options.others)) return near
  const bands: number[][] = Array.from({ length: 16 }, () => [])
  const direct: number[] = [],
    wrapped: number[] = []

  for (let i = 0; i < scene.edges.length; i++) {
    const [a, b] = scene.edges[i]
    const p = points[a],
      q = points[b]
    const incident = a === focus || b === focus
    if (!incident && (!options.edges || !options.others)) continue

    // Opposite faces touch in the graph. Drawing every wrap through the
    // interior would obscure the lattice. Reveal these on inspection instead.
    let changed = 0,
      boundaries = 0,
      wrap = false
    if (!torus && dim > 1) {
      for (let axis = 0; axis < dim; axis++) {
        const u = nodes[a].tuple[axis],
          v = nodes[b].tuple[axis]
        if (Math.abs(u - v) === n - 1) wrap = true
        if (u !== v) changed++
        else if (u === 0 || u === n - 1) boundaries++
      }
    }
    if (incident) {
      near.add(focus === a ? b : a)
      if (wrap) wrapped.push(i)
      else direct.push(i)
    } else if (!wrap) {
      let band: number
      if (cube) {
        // Emphasize the frame and axis-parallel grid. Diagonals stay light.
        const depth = 0.5 + (p.depth + q.depth) * 0.22
        if (changed > 1) band = dim === 3 ? (changed === 3 ? 0 : 1) : 4
        else if (boundaries === dim - 1) band = 9 + Math.floor(depth * 6)
        else if (boundaries || dim === 2) band = 3 + Math.floor(depth * 5)
        else band = 1 + Math.floor(depth * 3)
      } else {
        let weight = ((p.light + q.light) / 2) ** 1.85
        if (torus && dim === 3) {
          const length = (Math.hypot(p.x - q.x, p.y - q.y) * n) / size
          weight *= 0.68 * (0.14 + 1.42 / (1 + Math.pow(length / 2.5, 3.5)))
        }
        band = Math.min(14, Math.floor(weight * 14))
      }
      bands[band].push(i)
    }
  }

  const stroke = (indices: number[], alpha: number, width: number) => {
    if (!indices.length) return
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.beginPath()
    for (const i of indices) {
      const [a, b] = scene.edges[i]
      ctx.moveTo(points[a].x, points[a].y)
      ctx.lineTo(points[b].x, points[b].y)
    }
    ctx.stroke()
  }
  ctx.strokeStyle = ink
  bands.forEach((group, k) => {
    const width = cube ? (k >= 9 ? 1.1 : k < 2 ? 0.65 : 0.85) : dim === 3 ? 0.83 : 1.1
    const alpha = cube ? 0.04 + k * 0.042 : 0.026 + k * 0.032
    stroke(group, alpha * (focus < 0 ? 1 : 0.34), width)
  })
  if (wrapped.length) {
    ctx.setLineDash([4, 4])
    stroke(wrapped, 0.58, 1.05)
    ctx.setLineDash([])
  }
  stroke(direct, 0.84, 1.25)
  ctx.globalAlpha = 1
  return near
}

export function draw(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  camera: Camera,
  width: number,
  height: number,
  options: Appearance,
  focus: number,
  hover = -1,
  palette = defaultPalette,
): ScreenPoint[] {
  const { paper, ink, accent, muted } = palette
  const { nodes, view, dim, n } = scene
  const flat = view === 'Grid' || dim === 1
  const torus = view === 'Torus' && !flat
  const cube = view === 'Lattice' && !flat
  const turn = rotation(view, camera, dim)
  const markerScale = (size: number) =>
    Math.min(1.4, Math.max(0.69, size / (cube ? 252 : 295))) * (dim === 3 ? 7 / n : 12 / n)
  const cx = width / 2
  const cy = height / 2
  const fit = cube
    ? cubeScale(scene, width, height)
    : torus
      ? torusScale(turn([0, 0, 1]), cx, cy, markerScale)
      : Math.min(width, height) * 0.388
  const size = Math.max(1, fit) * camera.zoom
  const base = markerScale(size)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  const points = nodes.map(({ point, normal, selected }) => {
    const [x, y, z] = turn(point)
    const scale = torus ? focal / (focal - z) : 1
    const light = normal
      ? Math.max(0.12, Math.min(1, 0.6 + z * 0.37 + turn(normal)[2] * 0.32))
      : flat
        ? 1
        : 0.5 + z * 0.45
    const r = flat
      ? Math.min((size * 0.46) / (n - 1), 15)
      : (selected && options.highlight ? 8 : 3) * base * (cube ? 1 + z * 0.18 : scale)
    return {
      x: cx + size * x * scale,
      y: cy + size * (y * scale - (torus ? torusLift : 0)),
      depth: z,
      light,
      r,
      visible: true,
      paintOrder: 0,
    }
  })
  const near = edges(ctx, scene, points, size, options, focus, ink)
  const order = points.map((_, i) => i)
  // Draw the independent set above unselected points, then the inspected vertex.
  const layer = (i: number) =>
    i === focus ? 3 : i === hover ? 2 : nodes[i].selected && options.highlight ? 1 : 0
  order.sort((a, b) => layer(a) - layer(b) || points[a].depth - points[b].depth)
  for (const [position, i] of order.entries()) {
    points[i].paintOrder = position
    const { x, y, r, light } = points[i]
    const selected = nodes[i].selected && options.highlight
    if (!options.others && !selected && i !== focus && !near.has(i)) {
      points[i].visible = false
      continue
    }
    const active = i === focus || i === hover
    const opacity = selected ? 1 : 0.35 + 0.65 * light
    ctx.globalAlpha = active || near.has(i) ? 1 : opacity * (focus < 0 ? 1 : 0.25)
    const radius = active ? Math.max(4, r * 1.15) : r
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = selected ? accent : active || near.has(i) ? ink : muted
    ctx.fill()
    if (selected || flat || active || near.has(i)) {
      ctx.strokeStyle = paper
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    if (active) {
      ctx.beginPath()
      ctx.arc(x, y, radius + 3, 0, 2 * Math.PI)
      ctx.strokeStyle = ink
      ctx.lineWidth = i === focus ? 2 : 1.2
      ctx.stroke()
    }
    if (dim === 1) {
      ctx.textAlign = 'center'
      ctx.font = '14px "IBM Plex Sans", sans-serif'
      ctx.fillStyle = ink
      const offset = 1 + Math.max(size * 0.16, r + 12) / size
      ctx.fillText(String(i), cx + (x - cx) * offset, cy + (y - cy) * offset + 5)
    }
  }
  ctx.globalAlpha = 1
  if (cube) scales(ctx, scene, points, width, height, palette)
  if (view === 'Grid' && dim === 2) {
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.font = '12px "IBM Plex Mono", monospace'
    const offset = points[0].r + 14
    for (let i = 0; i < n; i++) {
      ctx.fillText(String(i), points[i * n].x, points[0].y - offset)
      ctx.fillText(String(i), points[0].x - offset, points[i].y + 4)
    }
  }
  return points
}
