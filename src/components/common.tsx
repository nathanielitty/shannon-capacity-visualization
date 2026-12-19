import { Minus, Plus, X } from 'lucide-react'
import { Dialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'

export const cycles = [5, 7, 9, 11, 13, 15]
export const powers = Array.from({ length: 10 }, (_, i) => i + 1)

export const count = (x: number | bigint) => x.toLocaleString('en-US')
export const decimal = (x: number) => x.toFixed(6)

export function Power({ n, d }: { n: number; d: number }) {
  return (
    <span className="power" aria-label={`C ${n} to the power ${d}`}>
      <span>C</span>
      <sub>{n}</sub>
      <sup>{d}</sup>
    </span>
  )
}

export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  set,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  set: (v: number) => void
}) {
  return (
    <div className="stepper">
      <button
        aria-label={'Decrease ' + label}
        disabled={value <= min}
        onClick={() => set(value - step)}
      >
        <Minus />
      </button>
      <output aria-label={label}>{value}</output>
      <button
        aria-label={'Increase ' + label}
        disabled={value >= max}
        onClick={() => set(value + step)}
      >
        <Plus />
      </button>
    </div>
  )
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="modal-backdrop" />
        <Dialog.Popup className="modal">
          <div className="modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
