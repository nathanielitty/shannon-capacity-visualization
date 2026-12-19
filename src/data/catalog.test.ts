import { readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { theta, verify } from '../math/cycles'
import { catalog, loadVertices } from './catalog'

afterEach(() => vi.unstubAllGlobals())

describe('construction catalog', () => {
  it('uses unique shareable IDs and embeds the starting construction', () => {
    expect(new Set(catalog.map((c) => c.id)).size).toBe(catalog.length)
    expect(catalog.find((c) => c.id === '7-3')?.vertices).toHaveLength(33)
  })

  it('only marks proven independence numbers as exact', () => {
    // Mathew and Östergård, Table 1, columns d=1..4 (arXiv:1504.01472).
    const proved = new Map([
      [5, [2, 5, 10, 25]],
      [7, [3, 10, 33]],
      [9, [4, 18, 81]],
      [11, [5, 27, 148]],
      [13, [6, 39, 247]],
      [15, [7, 52]],
    ])
    for (const c of catalog) {
      const maximum = proved.get(c.n)?.[c.d - 1]
      expect(Boolean(c.exact)).toBe(c.size === maximum)
    }
  })

  it.each(catalog)(
    'checks all $size vertices in $id for independence',
    async (c) => {
      vi.stubGlobal('fetch', async (url: string) => {
        const path = url.replace(import.meta.env.BASE_URL, 'public/')
        return new Response(await readFile(path, 'utf8'))
      })
      const vertices = await loadVertices(c)
      expect(c.id).toBe(`${c.n}-${c.d}`)
      expect(vertices).toHaveLength(c.size)
      expect(verify(vertices, c.n, c.d)).toEqual({ valid: true })
      expect(c.size ** (1 / c.d)).toBeLessThanOrEqual(theta(c.n) + 1e-12)
    },
    15_000,
  )

  it('rejects bad HTTP responses, truncated files and invalid coordinates', async () => {
    const c = { ...catalog[0], vertices: undefined, id: 'broken-witness', n: 7, d: 2, size: 1 }
    for (const response of [
      new Response(null, { status: 404 }),
      new Response('0 1\n2 3'),
      new Response('7 1'),
      new Response('0x3 1'),
      new Response('1.00000000000000000001 2'),
      new Response('1 2 3'),
    ]) {
      vi.stubGlobal('fetch', async () => response)
      await expect(loadVertices(c)).rejects.toThrow()
    }
  })
})
