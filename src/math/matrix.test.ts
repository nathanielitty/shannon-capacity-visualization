import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { adjacencyCSV } from './matrix'

function python(...args: string[]) {
  return execFileSync('python3', ['scripts/odd_cycle.py', ...args], { encoding: 'utf8' })
}

describe('adjacency downloads', () => {
  it.each([
    [5, 1],
    [7, 2],
    [7, 3],
  ])('matches the Python matrix for C%i power %i', (n, d) => {
    const csv = adjacencyCSV(n, d)
    expect(python(String(n), String(d), '--matrix')).toEqual(csv)
    expect(csv).toHaveLength(2 * (n ** d) ** 2)
    const rows = csv
      .trim()
      .split('\n')
      .map((line) => line.split(',').map(Number))
    expect(rows).toHaveLength(n ** d)
    expect(rows.every((row, i) => row[i] === 0 && row.reduce((a, b) => a + b) === 3 ** d - 1)).toBe(
      true,
    )
    expect(rows[0].at(-1)).toBe(1)
    expect(rows.every((row, i) => row.every((value, j) => rows[j][i] === value))).toBe(true)
  })

  it('numbers vertices lexicographically and emits each undirected edge once', () => {
    const vertices = python('5', '2', '--vertices').trim().split('\n')
    expect(vertices).toHaveLength(25)
    expect(vertices[7]).toBe('1,2')
    const edges = python('5', '2').trim().split('\n')
    expect(new Set(edges).size).toBe(100)
    expect(edges).toHaveLength(100)
    expect(edges).toContain('0,24')
    expect(
      edges.every((edge) => {
        const [a, b] = edge.split(',').map(Number)
        return a < b
      }),
    ).toBe(true)
  })

  it('excludes the query vertex when Python receives a list or iterator', () => {
    const result = execFileSync(
      'python3',
      [
        '-B',
        '-c',
        `from scripts.odd_cycle import neighbors
for word in ([1, 2], iter([1, 2])):
    print(*sorted(neighbors(5, word)))`,
      ],
      { encoding: 'utf8' },
    )
    expect(result.trim().split('\n')).toEqual(['1 2 3 6 8 11 12 13', '1 2 3 6 8 11 12 13'])
  })

  it.each([
    [1, 2],
    [4, 2],
    [7, 0],
    [7, 1.5],
  ])('rejects invalid dimensions C%i power %s', (n, d) => {
    expect(() => adjacencyCSV(n, d)).toThrow(RangeError)
  })

  it('rejects oversized dense downloads before enumerating vertices', () => {
    expect(() => adjacencyCSV(15, 10)).toThrow(/Python/)
  })
})
