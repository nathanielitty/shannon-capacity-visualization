import { useEffect, useId, useRef, useState } from 'react'
import { AlertCircle, ChevronDown, FileText, FolderOpen, X } from 'lucide-react'
import type { Vertex } from '../math/cycles'
import type { ImportRequest, ImportResult } from '../sat/import.worker'
import '../import.css'

interface ImportSetProps {
  n: number
  d: number
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
}

const cycles = [5, 7, 9, 11, 13, 15]
const powers = Array.from({ length: 10 }, (_, index) => index + 1)

function example(d: number) {
  if (d === 1) return '0\n2'
  return [0, 1, 2].map((x) => [x, 2 * x, ...Array(d - 2).fill(0)].join(' ')).join('\n')
}

export default function ImportSet({ n, d, onOpen }: ImportSetProps) {
  const [cycle, setCycle] = useState(n)
  const [power, setPower] = useState(d)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const worker = useRef<Worker | null>(null)
  const hintId = useId()

  useEffect(() => () => worker.current?.terminate(), [])

  function submit() {
    if (busy) return
    setError('')
    setBusy(true)
    function finish() {
      worker.current?.terminate()
      worker.current = null
      setBusy(false)
    }
    function failed() {
      finish()
      setError('Could not start the checker. Reload the page and try again.')
    }
    try {
      const checker = new Worker(new URL('../sat/import.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.current = checker
      checker.onerror = failed
      checker.onmessage = ({ data }: MessageEvent<ImportResult>) => {
        finish()
        if ('error' in data) setError(data.error)
        else onOpen(cycle, power, data.vertices)
      }
      checker.postMessage({ n: cycle, d: power, source: file ?? text } satisfies ImportRequest)
    } catch {
      failed()
    }
  }

  return (
    <form
      className="import-set"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      onChange={() => setError('')}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault()
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        if (busy) return
        setFile(event.dataTransfer.files[0])
        setError('')
      }}
    >
      <div className="import-selectors">
        {[
          { label: 'Cycle length', options: cycles, value: cycle, select: setCycle },
          { label: 'Power', options: powers, value: power, select: setPower },
        ].map(({ label, options, value, select }) => (
          <label key={label}>
            {label}
            <select
              className="field"
              value={value}
              disabled={busy}
              onChange={(event) => select(Number(event.target.value))}
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        ))}
      </div>

      <p id={hintId} className="import-hint">
        Enter one vertex per line with {power === 1 ? 'one coordinate' : `${power} coordinates`}{' '}
        from 0 to {cycle - 1}. For SAT solver output, use the <code>v</code> lines from a model of
        the exported CNF.
      </p>

      <div className="import-source">
        <div className="import-row">
          <span>{file ? 'Selected file' : 'Paste text'}</span>
          <input
            ref={picker}
            hidden
            type="file"
            onChange={(event) => {
              const next = event.target.files?.[0]
              if (next) setFile(next)
              event.target.value = ''
            }}
          />
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <FolderOpen size={15} aria-hidden="true" />
            {file ? 'Change file' : 'Choose file'}
          </button>
        </div>
        {file ? (
          <div className="import-file">
            <FileText size={20} aria-hidden="true" />
            <span>{file.name}</span>
            <button
              type="button"
              className="icon-btn"
              disabled={busy}
              aria-label="Remove file"
              onClick={() => {
                setFile(null)
                setError('')
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <textarea
            className="field"
            aria-label="Vertices or SAT model"
            aria-describedby={hintId}
            aria-invalid={Boolean(error)}
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            placeholder={example(power)}
            disabled={busy}
            required
          />
        )}
      </div>
      {error && (
        <div role="alert" className="import-error">
          <AlertCircle aria-hidden="true" size={16} />
          <span>{error}</span>
        </div>
      )}
      <div className="import-row import-footer">
        <span>Checked locally · 8 MiB limit</span>
        <button className="btn primary" disabled={busy || (!file && !text.trim())} type="submit">
          {busy ? 'Checking…' : 'Verify and open'}
        </button>
      </div>
    </form>
  )
}
