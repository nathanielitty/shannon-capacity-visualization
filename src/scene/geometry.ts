import type { Vertex } from '../math/cycles'

export type View = 'Torus' | 'Lattice' | 'Grid'
export type Point = [number, number, number]
export type Node = { tuple: Vertex; point: Point; normal?: Point; selected: boolean }
export type Scene = { nodes: Node[]; edges: [number, number][]; view: View; n: number; dim: number }

export function digits(value: number, n: number, count: number): Vertex {
  const tuple = new Array<number>(count)
  for (let i = count - 1; i >= 0; i--) {
    tuple[i] = value % n
    value = Math.floor(value / n)
  }
  return tuple
}

export function indexOf(tuple: Vertex, n: number) {
  return tuple.reduce((id, x) => id * n + x, 0)
}

const tau = 2 * Math.PI
export const torusRadii = { ring: 0.7, tube: 0.3 }

// The third coordinate offsets both angles, interleaving n distinct torus grids.
// The projection only places vertices. Edges come from the graph itself.
function position(tuple: Vertex, n: number, view: View): Pick<Node, 'point' | 'normal'> {
  const [a, b = 0, c = 0] = tuple
  if (tuple.length === 1) {
    const t = (tau * a) / n
    return { point: [Math.sin(t), -Math.cos(t), 0] }
  }
  if (view === 'Torus') {
    const u = (tau * (a + c / n)) / n
    const v = (tau * (b + (2 * c) / n)) / n
    const cos = Math.cos(u),
      sin = Math.sin(u),
      cv = Math.cos(v),
      sv = Math.sin(v)
    const { ring, tube } = torusRadii
    const r = ring + tube * cv
    return { point: [r * cos, r * sin, tube * sv], normal: [cv * cos, cv * sin, sv] }
  }
  const scale = (x: number) => (2 * x) / (n - 1) - 1
  const side = view === 'Grid' ? 1 : tuple.length === 2 ? 0.77 : 0.61
  return { point: [scale(a) * side, -scale(b) * side, tuple.length > 2 ? scale(c) * side : 0] }
}

export function makeScene(n: number, dim: number, slice: Vertex, set: Vertex[], view: View): Scene {
  // Only the leading coordinates vary in this view. A tenth-power witness
  // can contain over 100,000 words, but a displayed cube has just n³ cells.
  const chosen = new Uint8Array(n ** dim)
  for (const word of set) {
    if (word.length !== dim + slice.length || !slice.every((x, i) => word[dim + i] === x)) continue
    let id = 0
    for (let axis = 0; axis < dim; axis++) id = id * n + word[axis]
    chosen[id] = 1
  }
  const nodes: Node[] = []
  const edges: Scene['edges'] = []
  const offsets = Array.from({ length: 3 ** dim }, (_, i) => digits(i, 3, dim))
  for (let i = 0; i < chosen.length; i++) {
    const coords = digits(i, n, dim)
    const tuple = coords.concat(slice)
    nodes.push({ tuple, ...position(coords, n, view), selected: chosen[i] === 1 })
    for (const offset of offsets) {
      let j = 0
      for (let k = 0; k < dim; k++) j = n * j + ((coords[k] + offset[k] + n - 1) % n)
      if (j < i) edges.push([j, i])
    }
  }
  return { nodes, edges, view, n, dim }
}

export type Camera = { azimuth: number; tilt: number; zoom: number }
export const initialCamera = (view: View): Camera => ({
  azimuth: view === 'Torus' ? 0.25 : -0.62,
  tilt: view === 'Torus' ? 0.87 : -0.49,
  zoom: 1,
})

// Return a rotation closure so trigonometry is paid once per frame.
export function rotation(view: View, cam: Camera, dim: number) {
  if (view === 'Grid' || dim === 1) return (p: Point) => p
  const ca = Math.cos(cam.azimuth),
    sa = Math.sin(cam.azimuth)
  const ct = Math.cos(cam.tilt),
    st = Math.sin(cam.tilt)
  const cr = Math.cos(-0.38),
    sr = Math.sin(-0.38)
  if (view === 'Torus') {
    return ([x, y, z]: Point): Point => {
      const u = ca * x - sa * y,
        v = sa * x + ca * y
      const w = ct * v - st * z
      return [cr * u - sr * w, sr * u + cr * w, st * v + ct * z]
    }
  }
  return ([x, y, z]: Point): Point => {
    const u = ca * x - sa * z,
      v = sa * x + ca * z
    return [u, ct * y - st * v, st * y + ct * v]
  }
}
