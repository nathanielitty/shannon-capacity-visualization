import { describe, expect, it } from 'vitest'
import { adjacent } from '../math/cycles'
import cube from '../data/cube.json'
import { digits, indexOf, makeScene, rotation, initialCamera } from './geometry'

describe('cycle embeddings', () => {
  it('keeps a distinct point for each word and draws each graph edge once', () => {
    const scene = makeScene(7, 3, [], cube, 'Torus')
    expect(scene.nodes).toHaveLength(343)
    expect(new Set(scene.nodes.map((v) => v.point.join())).size).toBe(343)
    expect(scene.nodes.filter((v) => v.selected)).toHaveLength(33)
    expect(scene.edges).toHaveLength(4459)
    expect(new Set(scene.edges.map((e) => e.join())).size).toBe(4459)
    expect(
      scene.edges.every(
        ([i, j]) => i < j && adjacent(scene.nodes[i].tuple, scene.nodes[j].tuple, 7),
      ),
    ).toBe(true)
  })
  it('splits the same set into seven disjoint grids', () => {
    const layers = Array.from({ length: 7 }, (_, z) => makeScene(7, 2, [z], cube, 'Grid'))
    const collected = layers.flatMap((s) =>
      s.nodes.filter((v) => v.selected).map((v) => v.tuple.join()),
    )
    expect(collected.sort()).toEqual(cube.map((v) => v.join()).sort())
    expect(layers.every((s) => s.edges.length === 196)).toBe(true)
  })
  it('round trips the last address in a ten-dimensional graph', () => {
    const last = 15 ** 10 - 1
    expect(indexOf(digits(last, 15, 10), 15)).toBe(last)
  })
  it('distinguishes identical prefixes in neighboring high-dimensional slices', () => {
    const slice = [0, 6, 0, 6, 0, 6, 0]
    const set = [
      [0, 0, 0, ...slice],
      [2, 2, 2, ...slice],
      [4, 4, 4, ...slice.slice(0, -1), 1],
    ]
    const scene = makeScene(7, 3, slice, set, 'Lattice')
    expect(scene.nodes.filter((v) => v.selected).map((v) => v.tuple)).toEqual(set.slice(0, 2))
    expect(scene.nodes[0].tuple).toEqual(set[0])
  })
  it.each([2, 3])('matches the graph axes in a front-facing %dD lattice', (dim) => {
    const scene = makeScene(7, dim, [], [], 'Lattice')
    const project = rotation('Lattice', { ...initialCamera('Lattice'), azimuth: 0, tilt: 0 }, dim)
    const [x, y] = project(scene.nodes[0].point)
    expect(project(scene.nodes[7 ** (dim - 1)].point)[0]).toBeGreaterThan(x)
    expect(project(scene.nodes[7 ** (dim - 2)].point)[1]).toBeLessThan(y)
  })
  it('preserves lengths while rotating the lattice', () => {
    const turn = rotation('Lattice', initialCamera('Lattice'), 3)
    expect(Math.hypot(...turn([1, 2, 3]))).toBeCloseTo(Math.sqrt(14))
  })
})
