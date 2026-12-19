type Edge = { a: number; b: number; path: string; wrap: boolean }
type Point = [number, number]

function coords([x, y]: Point): string {
  return `${+x.toFixed(3)} ${+y.toFixed(3)}`
}

/** C_n squared, with id y*n+x and the origin at the bottom left. */
export function paperEdges(n: number): Edge[] {
  const m = n - 1
  const edges: Edge[] = []
  const id = ([x, y]: Point) => (m - y) * n + x
  const add = (p: Point, q: Point, via = '') => {
    edges.push({
      a: id(p),
      b: id(q),
      path: `M${coords(p)} ${via || 'L'}${coords(q)}`,
      wrap: Boolean(via),
    })
  }

  // Four ordinary king moves per square, with the outer row and column
  // contributing the remaining horizontal and vertical edges.
  for (let y = 0; y <= m; y++) {
    for (let x = 0; x <= m; x++) {
      if (x < m) add([x, y], [x + 1, y])
      if (y < m) add([x, y], [x, y + 1])
      if (x < m && y < m) {
        add([x, y], [x + 1, y + 1])
        add([x, y + 1], [x + 1, y])
      }
    }
  }

  // Use a broad bow for each row or column. Join the three quadratics
  // at matching tangents. A fixed shoulder height clears the first label
  // even when the distance between the endpoints grows to 30 units.
  const shoulder = Math.min(1, m / 4)
  const bend = 0.45 - (0.3 * 0.66 * shoulder) / (m / 2 - shoulder)
  const arch = (p: (u: number, v: number) => string) =>
    `Q${p(0.34 * shoulder, bend)} ${p(shoulder, 0.45)} ` +
    `Q${p(m / 2, 0.75)} ${p(m - shoulder, 0.45)} ` +
    `Q${p(m - 0.34 * shoulder, bend)} `

  for (const vertical of [false, true]) {
    for (let i = 0; i <= m; i++) {
      const point = (u: number, v: number): Point => (vertical ? [i + v, u] : [u, i + v])
      // Sweep both outermost arcs away from the grid.
      const bow = i === 0 ? -0.81 : 1
      add(
        point(0, 0),
        point(m, 0),
        arch((u, v) => coords(point(u, bow * v))),
      )
      if (i === m) continue

      // Mirror one diagonal across the board. Longer spans need a steeper
      // departure to keep both ends clear of the neighboring vertices.
      for (const reverse of [false, true]) {
        const at = (u: number, v: number) => point(reverse ? m - u : u, v)
        const p = (u: number, v: number) => coords(at(u, v))
        const curve =
          n <= 5
            ? `C${p(0.46, 0.285)} ${p(m - 1.4, 0.54)} `
            : `Q${p(0.35, 0.2)} ${p(1, 0.28)} C${p(1.65, 0.36)} ${p(m - 1.65, 0.57)} ` +
              `${p(m - 1, 0.71)} Q${p(m - 0.35, 0.85)} `
        add(at(0, 0), at(m, 1), curve)
      }
    }
  }

  // The two opposite-corner edges cross both seams. Rotate the bow
  // into the gap between neighboring diagonals of the square lattice.
  add(
    [0, 0],
    [m, m],
    arch((u, v) => coords([u + v / 2, u - v / 2])),
  )
  add(
    [0, m],
    [m, 0],
    arch((u, v) => coords([u - v / 2, m - u - v / 2])),
  )
  return edges
}
