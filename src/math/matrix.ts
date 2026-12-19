import { adjacent } from './cycles'
import { digits } from '../scene/geometry'

// A headerless dense CSV uses exactly two bytes per entry, including separators.
export const MATRIX_LIMIT = 2_500

export function adjacencyCSV(n: number, d: number) {
  const order = n ** d
  if (order > MATRIX_LIMIT) throw new RangeError('Use the Python generator for this graph.')
  const vertices = Array.from({ length: order }, (_, i) => digits(i, n, d))
  return vertices.map((a) => vertices.map((b) => +adjacent(a, b, n)).join(',')).join('\n') + '\n'
}
