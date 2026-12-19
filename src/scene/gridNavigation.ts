import type { KeyboardEvent } from 'react'

// The graph orders its buttons from the bottom row up. Packing and the
// frequency matrix use top-down DOM order. Arrow keys follow the picture.
export function moveOnGrid(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  n: number,
  order: 'bottom-up' | 'top-down',
) {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
  const up = order === 'bottom-up' ? 1 : -1
  let col = index % n
  let row = Math.floor(index / n)
  switch (event.key) {
    case 'ArrowUp':
      row += up
      break
    case 'ArrowDown':
      row -= up
      break
    case 'ArrowRight':
      col++
      break
    case 'ArrowLeft':
      col--
      break
    case 'Home':
      col = 0
      break
    case 'End':
      col = n - 1
      break
    default:
      return
  }
  const group = event.currentTarget.closest('[role="group"]')
  const next = ((row + n) % n) * n + ((col + n) % n)
  const button = group?.querySelectorAll('button')[next]
  if (button) {
    event.preventDefault()
    button.focus()
  }
}
