import { describe, expect, it } from 'vitest'
import { adjacent } from '../math/cycles'
import { paperEdges } from './paperEdges'

const sizes = Array.from({ length: 15 }, (_, i) => 2 * i + 3)
const numbers = (s: string) => s.match(/-?[\d.]+/g)!.map(Number)

describe('square cycle graph in paper coordinates', () => {
  it.each(sizes)('matches every undirected adjacency exactly once for n=%i', (n) => {
    const edges = paperEdges(n)
    const vertices = Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)])
    const pairs = new Set(
      edges.map(({ a, b }) => Math.min(a, b) * vertices.length + Math.max(a, b)),
    )
    expect(edges).toHaveLength(4 * n * n)
    expect(pairs.size).toBe(edges.length)
    for (const [a, u] of vertices.entries()) {
      for (let b = a + 1; b < vertices.length; b++) {
        if (adjacent(u, vertices[b], n)) pairs.delete(a * vertices.length + b)
      }
    }
    expect(pairs.size).toBe(0)
  })

  it.each([3, 5, 7, 15, 31])('places both endpoints and stays inside the margin for n=%i', (n) => {
    const point = (id: number) => [id % n, n - 1 - Math.floor(id / n)]
    for (const { a, b, path, wrap } of paperEdges(n)) {
      const values = numbers(path)
      const start = point(a)
      const end = point(b)
      expect(values.slice(0, 2)).toEqual(start)
      expect(values.slice(-2)).toEqual(end)
      expect(values.every((x) => x >= -0.82 && x <= n - 1 + 0.82)).toBe(true)
      expect(wrap).toBe(start.some((x, i) => Math.abs(x - end[i]) > 1))
      expect(/[QC]/.test(path)).toBe(wrap)
      if (wrap) expect(path).not.toContain('L')
      if (!wrap) expect(path).toMatch(/^M\d+ \d+ L\d+ \d+$/)
    }
  })
})
