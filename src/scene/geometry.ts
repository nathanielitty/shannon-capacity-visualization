import type { Vertex } from '../math/cycles'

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
