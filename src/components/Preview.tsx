import { memo } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { WordSet } from '../data/bounds'
import { digits, indexOf, rotation, type Point } from '../scene/geometry'

// Project only the coordinate grid. The remaining strong-product edges are
// available in Explorer. Above power three, fix a suffix from an actual word.
export default memo(function Preview({ n, d, words }: { n: number; d: number; words: WordSet }) {
  const dim = Math.min(d, 3)
  const suffix = words.at(0).slice(dim)
  const selected = new Set<number>()
  // For a product only blocks that overlap the first three axes can vary.
  for (const blocks of words.products) {
    let prefixes: number[][] = [[]]
    let start = 0
    for (const block of blocks) {
      const matching = block.filter((v) =>
        v.every((x, i) => start + i < dim || suffix[start + i - dim] === x),
      )
      if (start < dim)
        prefixes = prefixes.flatMap((prefix) => matching.map((v) => [...prefix, ...v]))
      else if (!matching.length) prefixes = []
      if (!prefixes.length) break
      start += block[0].length
    }
    for (const v of prefixes) selected.add(indexOf(v.slice(0, dim), n))
  }
  const turn = rotation('Lattice', { azimuth: -0.675, tilt: -0.464, zoom: 1 }, dim)
  const points = Array.from({ length: n ** dim }, (_, id) => {
    const tuple = digits(id, n, dim)
    const [a, b, c] = tuple.map((x) => (2 * x) / (n - 1) - 1)
    const angle = (2 * Math.PI * id) / n
    const p: Point =
      dim === 1 ? [Math.sin(angle), -Math.cos(angle), 0] : dim === 2 ? [a, -b, 0] : turn([a, -b, c])
    return { id, tuple, x: p[0], y: p[1], z: p[2] }
  })
  const scale = 112 / Math.max(...points.map(({ y }) => Math.abs(y)))
  let frame = '',
    grid = ''
  for (const p of points) {
    p.tuple.forEach((x, i) => {
      if (dim > 1 && x !== 0) return
      const q = points[dim === 1 ? (p.id + 1) % n : p.id + (n - 1) * n ** (dim - 1 - i)]
      const line = `M${p.x * scale} ${p.y * scale}L${q.x * scale} ${q.y * scale}`
      if (dim === 1 || p.tuple.every((v) => v === 0 || v === n - 1)) frame += line
      else grid += line
    })
  }
  const radius = dim === 1 ? 8 : dim === 2 ? 7 : 5.6
  const ratio = Math.min(1, (dim === 3 ? 7 : 11) / n)
  const picture = (
    <svg
      className="preview"
      viewBox="-146 -130 292 260"
      role="img"
      aria-label={`Independent set in C${n} power ${d}${suffix.length ? ', final coordinates fixed at ' + suffix.join(', ') : ''}`}
    >
      <path d={grid} stroke="currentColor" strokeWidth=".75" opacity={0.31 * ratio} />
      <path d={frame} stroke="currentColor" strokeWidth={dim === 1 ? 2 : 1.2} opacity=".8" />
      {points.map(({ id, x, y, z }) =>
        selected.has(id) ? null : (
          <circle
            key={id}
            cx={x * scale}
            cy={y * scale}
            r={(dim === 1 ? 5 : dim === 2 ? 2.8 : 1.65) * ratio}
            fill="currentColor"
            opacity={dim < 3 ? 1 : 0.72 + z * 0.17}
          />
        ),
      )}
      {[...selected].map((id) => {
        const { x, y, tuple } = points[id]
        return (
          <circle
            key={id}
            cx={x * scale}
            cy={y * scale}
            r={radius * ratio}
            className="preview-word"
          >
            <title>({[...tuple, ...suffix].join(', ')})</title>
          </circle>
        )
      })}
    </svg>
  )
  return (
    <div className="illustration">
      {picture}
      <div className="preview-note">
        {suffix.length > 0 && (
          <span title={'Fixed coordinates ' + suffix.join(', ')}>3D slice</span>
        )}
        {words.vertices && (
          <a href={`?graph=${n}-${d}#explorer`}>
            Open in Explorer <ArrowUpRight />
          </a>
        )}
      </div>
    </div>
  )
})
