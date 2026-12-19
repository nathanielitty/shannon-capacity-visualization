import { describe, expect, it } from 'vitest'
import cube from '../data/cube.json'
import { initialCamera, makeScene } from './geometry'
import { draw, hitTest } from './render'

const scene = makeScene(7, 3, [], cube, 'Lattice')
const camera = initialCamera('Lattice')
const appearance = { edges: true, highlight: true, others: true }

// Record geometric primitives without depending on browser font rasterization.
function recorder() {
  const labels: string[] = []
  const lines = { solid: 0, dashed: 0 }
  let dashed = false
  const ignore = () => undefined
  const ctx = {
    save: ignore,
    restore: ignore,
    beginPath: ignore,
    arc: ignore,
    fill: ignore,
    fillRect: ignore,
    moveTo: ignore,
    stroke: ignore,
    setLineDash: (dash: number[]) => {
      dashed = dash.length > 0
    },
    lineTo: () => {
      lines[dashed ? 'dashed' : 'solid']++
    },
    fillText: (text: string) => {
      labels.push(text)
    },
  } as unknown as CanvasRenderingContext2D
  return { ctx, lines, labels }
}

describe('cube projection', () => {
  it('fits all three scales and the full set in narrow and wide views', () => {
    for (const [width, height] of [
      [296, 440],
      [920, 590],
    ]) {
      const { ctx, labels } = recorder()
      const points = draw(ctx, scene, camera, width, height, appearance, -1)
      expect(labels).toEqual(expect.arrayContaining(['x₁', 'x₂', 'x₃']))
      expect(
        points.every(({ x, y, r }) => x >= r && x <= width - r && y >= r && y <= height - r),
      ).toBe(true)
      const selected = points.filter((_, i) => scene.nodes[i].selected)
      expect(selected).toHaveLength(33)
      expect(
        selected.every((p, i) =>
          selected.slice(i + 1).every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 1),
        ),
      ).toBe(true)
    }
  })

  it('marks the corner’s 19 wrap edges and 7 direct neighbors on inspection', () => {
    const { ctx, lines } = recorder()
    const points = draw(
      ctx,
      scene,
      camera,
      920,
      590,
      { ...appearance, edges: false, others: false },
      0,
    )
    expect(lines).toEqual({ solid: 7, dashed: 19 })
    // The corner itself is in the construction. All its neighbors are outside it.
    expect(points.filter((p) => p.visible)).toHaveLength(33 + 26)
  })

  it('draws no wrap edges at an interior point', () => {
    const { ctx, lines } = recorder()
    draw(
      ctx,
      scene,
      camera,
      920,
      590,
      { ...appearance, edges: false },
      Math.floor(scene.nodes.length / 2),
    )
    expect(lines).toEqual({ solid: 26, dashed: 0 })
  })

  it('picks the painted vertex when an entire column lines up with the camera', () => {
    const { ctx } = recorder()
    const aligned = { ...camera, azimuth: 0, tilt: 0 }
    const points = draw(ctx, scene, aligned, 920, 590, appearance, -1)
    const { x, y } = points[0]
    // The origin is in the set and sits above six ordinary vertices.
    expect(hitTest(points, x, y, false)).toBe(0)
    const inspected = draw(ctx, scene, aligned, 920, 590, appearance, 2)
    expect(hitTest(inspected, x, y, false)).toBe(2)
    const hidden = draw(ctx, scene, aligned, 920, 590, { ...appearance, others: false }, -1)
    const blank = hidden[7]
    expect(hitTest(hidden, blank.x, blank.y, true)).toBe(-1)
  })
})

describe('torus projection', () => {
  it('keeps scale constant while spinning a sparse torus', () => {
    const scene = makeScene(5, 2, [], [], 'Torus')
    const { ctx } = recorder()
    const widths = [0, 0.38, 0.83, 1.18].map((azimuth) => {
      const camera = { ...initialCamera('Torus'), tilt: 0, azimuth }
      const points = draw(ctx, scene, camera, 940, 500, appearance, -1)
      const a = points[0]
      const b = points[5]
      return Math.hypot(a.x - b.x, a.y - b.y)
    })
    for (const width of widths) expect(width).toBeCloseTo(widths[0])
  })

  it('fits markers inside the viewport when rotated face-on at default zoom', () => {
    for (const dim of [2, 3]) {
      const cycle = makeScene(5, dim, [], [Array(dim).fill(0)], 'Torus')
      for (const [width, height] of [
        [940, 350],
        [296, 440],
      ]) {
        const { ctx } = recorder()
        const points = draw(
          ctx,
          cycle,
          { ...initialCamera('Torus'), tilt: 0 },
          width,
          height,
          appearance,
          0,
        )
        expect(
          points.every(({ x, y, r }) => x >= r && x <= width - r && y >= r && y <= height - r),
        ).toBe(true)
      }
    }
  })
})
