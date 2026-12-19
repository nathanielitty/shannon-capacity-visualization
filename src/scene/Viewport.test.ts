import { describe, expect, it } from 'vitest'
import { dragStep, keyboardPick } from './Viewport'
import { makeScene } from './geometry'

describe('canvas input', () => {
  it('ignores tap jitter and never reinterprets a completed drag as a tap', () => {
    const gesture = { id: 1, x: 10, y: 10, dragging: false }
    expect(dragStep(gesture, 13, 11)).toBeUndefined()
    expect(dragStep(gesture, 7, 9)).toBeUndefined()
    expect(dragStep(gesture, 10, 10)).toBeUndefined()
    expect(dragStep(gesture, 13, 14)).toEqual({ dx: 3, dy: 4 })
    expect(dragStep(gesture, 10, 10)).toEqual({ dx: -3, dy: -4 })
    expect(gesture.dragging).toBe(true)
  })

  it('uses the visible set for keyboard inspection and wraps both ways', () => {
    const scene = makeScene(5, 1, [], [[1], [4]], 'Grid')
    expect(keyboardPick(scene, true, -1, 'Enter')).toBe(0)
    expect(keyboardPick(scene, false, -1, 'Enter')).toBe(1)
    expect(keyboardPick(scene, false, 1, ']')).toBe(4)
    expect(keyboardPick(scene, false, 4, ']')).toBe(1)
    expect(keyboardPick(scene, false, 1, '[')).toBe(4)
    expect(keyboardPick(scene, false, 4, ' ')).toBe(4)
  })

  it('does not select an invisible point on an empty slice', () => {
    const scene = makeScene(5, 2, [1], [[1, 1, 2]], 'Lattice')
    expect(keyboardPick(scene, false, -1, ']')).toBe(-1)
  })
})
