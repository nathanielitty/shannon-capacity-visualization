import { rotation, type Scene, type Camera } from './geometry'

export type ScreenPoint = { x: number; y: number; depth: number; light: number; r: number }

function makeSprite(warm: boolean) {
  const image = document.createElement('canvas')
  image.width = image.height = 128
  const ctx = image.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  const colors = warm
    ? ['#fffce4', '#ffdd9b', '#ffab4b', '#ff772b', '#ff781a75', '#ff610023', '#ff550000']
    : ['#f2f7ff', '#c4dcff', '#a0c6ff', '#74a3ed', '#558dff5c', '#416fff1f', '#407cff00']
  ;[0, 0.082, 0.17, 0.196, 0.212, 0.46, 1].forEach((stop, i) => g.addColorStop(stop, colors[i]))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return image
}

let blue: HTMLCanvasElement, amber: HTMLCanvasElement
export interface Appearance {
  edges: boolean
  highlight: boolean
  others: boolean
}

export function draw(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  camera: Camera,
  width: number,
  height: number,
  options: Appearance,
  focus: number,
  intro = 1,
): ScreenPoint[] {
  blue ??= makeSprite(false)
  amber ??= makeSprite(true)
  const { nodes, edges, view, dim, n } = scene
  const flat = view === 'Grid' || dim === 1
  const torus = view === 'Torus' && !flat
  const turn = rotation(view, camera, dim)
  const wide = width > 630
  const sliced = nodes[0].tuple.length > dim
  const top = sliced ? (width <= 805 ? 182 : 148) : 100
  const bottom = wide ? 120 : 98
  const available = Math.max(height - top - bottom, 110)
  const size =
    Math.max(
      1,
      torus
        ? Math.min(width * 0.434, (height - (wide ? 160 : 145) - (sliced ? 55 : 0)) * 0.52)
        : Math.min(width * 0.41, available * (dim === 1 ? 0.398 : flat ? 0.46 : 0.481)),
    ) * camera.zoom
  const base =
    Math.min(1.35, Math.max(0.65, size / 330)) * (dim === 3 ? 7 / n : dim === 2 ? 12 / n : 2)
  const cx = width / 2,
    cy = torus ? height / 2 - size * 0.056 + (sliced ? 22 : wide ? -3 : 0) : top + available / 2
  ctx.clearRect(0, 0, width, height)
  const points = nodes.map(({ point, normal, selected }) => {
    const [x, y, z] = turn(point)
    const scale = flat ? 1 : 4.8 / (4.8 - z)
    const front = normal ? turn(normal)[2] : 1
    const light = flat ? 1 : Math.max(0.12, Math.min(1, 0.6 + z * 0.37 + front * 0.32))
    const r =
      (flat
        ? Math.min((size * 0.46) / (n - 1), 15)
        : (selected && options.highlight ? 7.6 : 3.25) * base) * scale
    return { x: cx + x * size * scale, y: cy + y * size * scale, depth: z, light, r }
  })
  const near = new Set<number>()
  const lineGroups: number[][] = Array.from({ length: 16 }, () => [])
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i]
    const p = points[a],
      q = points[b]
    if (focus === a || focus === b) {
      near.add(focus === a ? b : a)
      lineGroups[15].push(i)
      continue
    }
    if (!options.edges || !options.others) continue
    const len = (Math.hypot(p.x - q.x, p.y - q.y) / size) * n
    const light = (p.light + q.light) / 2
    let value = light ** 1.85 * (dim === 3 ? 0.68 : 1)
    if (torus) value *= dim === 3 ? 0.14 + 1.42 / (1 + Math.pow(len / 2.5, 3.5)) : 1
    else if (len > 4) value *= 0.19
    lineGroups[Math.min(14, Math.floor(value * 14))].push(i)
  }
  ctx.lineWidth = flat ? 1.1 : dim === 3 ? 0.83 : 1.25
  for (let k = 0; k < lineGroups.length; k++) {
    const group = lineGroups[k]
    if (!group.length) continue
    ctx.beginPath()
    ctx.strokeStyle = k === 15 ? '#ffaf68' : '#80afff'
    ctx.globalAlpha = (k === 15 ? 0.72 : (0.019 + k * 0.052) * (focus < 0 ? 1 : 0.38)) * intro
    for (const i of group) {
      const [a, b] = edges[i]
      const p = points[a],
        q = points[b]
      if (
        k !== 15 &&
        view === 'Grid' &&
        dim === 2 &&
        (Math.abs(p.x - q.x) > size * 1.1 || Math.abs(p.y - q.y) > size * 1.1)
      )
        continue
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      // Stroke individually for depth accumulation in the dense inner mesh.
      if (dim === 3 && n <= 7 && k <= 5) {
        ctx.stroke()
        ctx.beginPath()
      }
    }
    ctx.stroke()
  }
  const order = points.map((_, i) => i).sort((a, b) => points[a].depth - points[b].depth)
  for (const i of order) {
    const { x, y, r, light } = points[i]
    const selected = nodes[i].selected && options.highlight
    if (!options.others && !selected && i !== focus && !near.has(i)) continue
    const opacity = selected ? 0.75 + 0.25 * light : 0.13 + 0.87 * light
    ctx.globalAlpha =
      (focus < 0 ? opacity : i === focus || near.has(i) ? 1 : opacity * 0.35) * intro
    const s = r * (i === focus ? 6.4 : 5)
    ctx.drawImage(selected ? amber : blue, x - s, y - s, s * 2, s * 2)
    if (flat || i === focus) {
      ctx.beginPath()
      ctx.arc(x, y, i === focus ? r * 1.3 + 5 : r, 0, Math.PI * 2)
      ctx.lineWidth = 1.5
      ctx.strokeStyle = i === focus ? '#fffcf3' : selected ? '#ffb171' : '#a5caff'
      ctx.stroke()
    }
    if (dim === 1) {
      ctx.textAlign = 'center'
      ctx.font = '14px Inter Variable, sans-serif'
      ctx.fillStyle = '#c4d4f2'
      ctx.fillText(String(i), cx + (x - cx) * 1.16, cy + (y - cy) * 1.16 + 5)
    }
  }
  ctx.globalAlpha = 1
  if (view === 'Grid' && dim === 2) {
    ctx.textAlign = 'center'
    ctx.fillStyle = '#a9b9d3'
    ctx.font = '12px IBM Plex Mono, monospace'
    const offset = points[0].r + 14
    for (let i = 0; i < n; i++) {
      ctx.fillText(String(i), points[i * n].x, points[0].y - offset)
      ctx.fillText(String(i), points[0].x - offset, points[i].y + 4)
    }
  }
  return points
}
