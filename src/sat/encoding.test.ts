import { describe, expect, it } from 'vitest'
import {
  encode,
  estimate,
  formatVertices,
  MAX_IMPORT_BYTES,
  maxImportVertices,
  parseWitness,
  parsePins,
  vertexFromId,
  vertexId,
} from './encoding'

function readClauses(cnf: string) {
  return cnf
    .trim()
    .split('\n')
    .filter((line) => !/^[cp]/.test(line))
    .map((line) => {
      const literals = line.split(' ').map(Number)
      if (literals.pop() !== 0) throw new Error('Unterminated clause')
      return literals
    })
}

describe('DIMACS encoding', () => {
  it('accepts adjacent pins across layers while rejecting malformed and repeated tuples', () => {
    expect(parsePins('  \r\n', 7, 4)).toEqual([])
    expect(parsePins('(0, 0, 0, 0)\n0 0 0 1\n', 7, 4)).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 1],
    ])
    expect(parsePins('10\n1', 11, 1)).toEqual([[10], [1]])
    expect(() => parsePins('0 1\n\n0 1', 7, 2)).toThrow(/Row 3.*already pinned/)
    expect(() => parsePins('0 3\n7 2', 7, 2)).toThrow(/Row 2.*0 through 6/)
    expect(() => parsePins('1 0', 5, 3)).toThrow(/3 integer coordinates/)
  })

  it('numbers the vertices lexicographically starting at 1', () => {
    expect(vertexId([0, 0], 7)).toBe(1)
    expect(vertexId([1, 2], 7)).toBe(10)
    expect(vertexFromId(49, 7, 2)).toEqual([6, 6])
    for (let id = 1; id <= 343; id++) {
      expect(vertexId(vertexFromId(id, 7, 3), 7)).toBe(id)
    }
  })

  it('matches the estimates for a three-dimensional instance', () => {
    const result = encode(7, 3, 33, [[0, 0, 0]])
    const { variables, clauses, edges } = estimate(7, 3, 33, [[0, 0, 0]])
    expect(result.variables).toBe(variables)
    expect(result.clauses).toBe(clauses)
    expect(result.cnf).toContain(`p cnf ${variables} ${clauses}\n`)
    const rows = readClauses(result.cnf)
    expect(rows).toHaveLength(clauses)
    expect(rows.flat().every((x) => x !== 0 && Math.abs(x) <= variables)).toBe(true)
    expect(edges).toBe(343 * 13)
    expect(rows[edges]).toEqual([1])
    expect(rows.at(-1)).toEqual([variables])
  })

  it('emits exactly the strong-product edges, including diagonal wraparound', () => {
    const { cnf } = encode(5, 2, 0)
    const clauses = readClauses(cnf)
    const edges = new Set(clauses.map(([a, b]) => `${-a},${-b}`))
    expect(clauses.length).toBe(100)
    expect(edges.size).toBe(100)
    for (let a = 1; a <= 25; a++) {
      const u = vertexFromId(a, 5, 2)
      for (let b = a + 1; b <= 25; b++) {
        const v = vertexFromId(b, 5, 2)
        const adjacent = u.every((x, i) => [0, 1, 4].includes(Math.abs(x - v[i])))
        expect(edges.has(`${a},${b}`)).toBe(adjacent)
      }
    }
  })

  it('admits exactly the feasible selections for every C5 target and several pin sets', () => {
    // Quantify over all auxiliary assignments to check the actual emitted CNF.
    for (const pins of [[], [[1]], [[0], [4]]]) {
      for (let k = 0; k <= 6; k++) {
        const { cnf, variables } = encode(5, 1, k, pins)
        const rows = readClauses(cnf)
        const feasible = new Set<number>()
        for (let bits = 0; bits < 2 ** variables; bits++) {
          const holds = (x: number) => Boolean(bits & (1 << (Math.abs(x) - 1))) === x > 0
          if (rows.every((row) => row.some(holds))) feasible.add(bits & 31)
        }
        for (let bits = 0; bits < 32; bits++) {
          const subset = [0, 1, 2, 3, 4].filter((x) => bits & (1 << x))
          const independent = subset.every((x) => !subset.includes((x + 1) % 5))
          const pinned = pins.every(([x]) => subset.includes(x))
          expect(feasible.has(bits)).toBe(independent && pinned && subset.length >= k)
        }
      }
    }
  })

  it('guards against impractical exports before enumerating edges', () => {
    expect(estimate(7, 4, 109).allowed).toBe(true)
    expect(estimate(7, 10, 134753).allowed).toBe(false)
    expect(() => encode(7, 10, 134753)).toThrow(/limit/)
    expect(() => estimate(5, 3, 2, [[1, 1]])).toThrow(/coordinates/)
    expect(() => estimate(5, 1, 2, [[0], [0]])).toThrow(/twice/)
    expect(() => encode(4, 2, 5)).toThrow(/odd cycle/)
    expect(() => estimate(7, 2, 0.5)).toThrow(/integer/)
    expect(() => vertexFromId(26, 5, 2)).toThrow(/25/)
    expect(() => vertexId([1, -1], 5)).toThrow(/coordinate/)
  })
})

describe('witness import', () => {
  it('round-trips independent sets and accepts tuple notation', () => {
    const code = [
      [0, 0],
      [1, 2],
      [2, 4],
      [3, 1],
      [4, 3],
    ]
    expect(parseWitness(formatVertices(code), 5, 2)).toEqual(code)
    expect(parseWitness('# test\r\n(0, 0)\r\n[1,2]\n2 4\n3,1\n4\t3', 5, 2, 5)).toEqual(code)
  })

  it('projects wrapped DIMACS and MiniSat models onto graph variables', () => {
    const model = 'c example\ns SATISFIABLE\nv 1 -2 3\nv -4 -5 -6 7 0'
    expect(parseWitness(model, 5, 1, 2, [[2]])).toEqual([[0], [2]])
    expect(parseWitness('SAT\n1 -2 3 -4 -5 6 0', 5, 1)).toEqual([[0], [2]])
    expect(parseWitness('v 1 -2 0\nv 3 -4 -5 0', 5, 1)).toEqual([[0], [2]])
    expect(parseWitness('SAT\n1 -2\n3 -4 -5 0', 5, 1)).toEqual([[0], [2]])
    expect(parseWitness('v -1 -2 -3 0', 3, 1, 0)).toEqual([])
  })

  it('never merges trailing literals or multiple solver results into one witness', () => {
    expect(() => parseWitness('v 1 0 3 0', 5, 1)).toThrow(/terminator/)
    expect(() => parseWitness('SAT\n1 0\n3 0', 5, 1)).toThrow(/terminator/)
    expect(() => parseWitness('s SATISFIABLE\nv 1 0\ns SATISFIABLE\nv 3 0', 5, 1)).toThrow(
      /one SAT result/,
    )
  })

  it('applies byte and row limits to imported text', () => {
    expect(maxImportVertices(7, 10)).toBe(150_000)
    expect(maxImportVertices(9, 10)).toBe(10_000)
    const comment = '#' + 'λ'.repeat(MAX_IMPORT_BYTES / 2)
    expect(() => parseWitness(comment + '\n0 0', 5, 2)).toThrow(/8 MiB/)
    const oversized = Array.from({ length: 10_001 }, (_, i) => vertexFromId(i + 1, 9, 10))
    expect(() => parseWitness(formatVertices(oversized), 9, 10)).toThrow(/10,000/)
  })

  it('rejects invalid witnesses even if a solver claims SAT', () => {
    expect(() => parseWitness('s SATISFIABLE\nv 1 25 0', 5, 2)).toThrow()
    expect(() => parseWitness('s UNSATISFIABLE', 5, 2)).toThrow(/no SAT witness/)
    expect(() => parseWitness('v 1 99 0', 5, 1, 1)).toThrow(/literal/)
    expect(() => parseWitness('v 1 15 0', 5, 1)).toThrow(/literal/)
    expect(() => parseWitness('v 1 -1 0', 5, 1)).toThrow(/twice/)
    expect(() => parseWitness('v 1 3 0', 5, 1, 2, [[4]])).toThrow(/pinned/)
    expect(() => parseWitness('0 1\n0 1', 5, 2)).toThrow(/twice/)
    expect(() => parseWitness('5 0', 5, 2)).toThrow(/coordinate/)
    expect(() => parseWitness('0\n2', 5, 1, 3)).toThrow(/target/)
    expect(() => parseWitness('0 0 0', 5, 2)).toThrow(/coordinates/)
    expect(() => parseWitness('1\nv 2 0', 5, 1)).toThrow(/either/)
    expect(() => parseWitness('   ', 5, 1)).toThrow(/Enter/)
  })
})
