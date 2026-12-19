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
  it('preserves lengths while rotating the lattice', () => {
    const turn = rotation('Lattice', initialCamera('Lattice'), 3)
    expect(Math.hypot(...turn([1, 2, 3]))).toBeCloseTo(Math.sqrt(14))
  })
})
