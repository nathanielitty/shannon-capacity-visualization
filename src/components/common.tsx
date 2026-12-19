import { Minus, Plus, X } from 'lucide-react'
import { Dialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'

export const count = (x: number | bigint) => x.toLocaleString('en-US')
export const decimal = (x: number) => x.toFixed(4)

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
        <Dialog.Popup className="panel modal">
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

export function Github() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12a12 12 0 008.2 11.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.38-1.34-1.75-1.34-1.75-1.09-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.48.99.1-.78.41-1.3.76-1.61-2.67-.31-5.47-1.34-5.47-5.94 0-1.31.47-2.39 1.24-3.23-.12-.3-.54-1.53.12-3.19 0 0 1.01-.32 3.3 1.23a11.46 11.46 0 016 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.89.12 3.19.77.84 1.23 1.92 1.23 3.23 0 4.61-2.81 5.62-5.48 5.93.43.37.81 1.11.81 2.24v3.28c0 .32.22.7.83.58A12 12 0 0024 12C24 5.37 18.63 0 12 0z" />
    </svg>
  )
}
