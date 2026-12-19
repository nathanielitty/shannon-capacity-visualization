import { useId, useRef, useState } from 'react'
import { AlertCircle, CircleCheck, FileText, FolderOpen, X } from 'lucide-react'
import { useWorkerTask } from './useWorkerTask'
import { count, cycles, powers } from './common'
import { boundFor } from '../data/bounds'
import { maxImportVertices } from '../sat/encoding'
import type { Vertex } from '../math/cycles'
import type { ImportRequest, ImportResult } from '../sat/import.worker'
import '../import.css'

interface ImportSetProps {
  suggest?: (n: number, d: number, vertices: Vertex[]) => void
  n: number
  d: number
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
}

function example(d: number) {
  if (d === 1) return '0\n2'
  return [0, 1, 2].map((x) => [x, 2 * x, ...Array(d - 2).fill(0)].join(' ')).join('\n')
}

export default function ImportSet({ n, d, suggest, onOpen }: ImportSetProps) {
  const [cycle, setCycle] = useState(n)
  const [power, setPower] = useState(d)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [checked, setChecked] = useState<Vertex[]>()
  const current = boundFor(cycle, power).size
  function reset() {
    setError('')
    setChecked(undefined)
  }
  const { task, run, cancel } = useWorkerTask()
  const busy = task !== null
  const picker = useRef<HTMLInputElement>(null)
  const hintId = useId()

  function submit() {
    if (busy) return
    reset()
    run<ImportRequest, ImportResult>({
      name: 'import',
      start: () =>
        new Worker(new URL('../sat/import.worker.ts', import.meta.url), { type: 'module' }),
      request: { n: cycle, d: power, source: file ?? text },
      complete(data) {
        if ('error' in data) setError(data.error)
        else if (suggest) setChecked(data.vertices)
        else onOpen(cycle, power, data.vertices)
      },
      failed: () => setError('Could not check this construction. Try again.'),
    })
  }

  return (
    <form
      className="import-set"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      onChange={reset}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault()
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        if (busy) return
        setFile(event.dataTransfer.files[0])
        reset()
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
          </label>
        ))}
      </div>

      <p id={hintId} className="import-hint">
        One vertex per line with {power === 1 ? 'one coordinate' : `${power} coordinates`} from 0 to{' '}
        {cycle - 1}.{' '}
        {!suggest && (
          <>
            For a SAT model, paste the solver’s <code>v</code> lines.
          </>
        )}
      </p>

      <div className="import-source">
        <div className="import-row">
          <span>{file ? 'Selected file' : 'Paste text or drop a file'}</span>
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
            <FolderOpen aria-hidden="true" />
            {file ? 'Change file' : 'Choose file'}
          </button>
        </div>
        {file ? (
          <div className="import-file">
            <FileText aria-hidden="true" />
            <span>{file.name}</span>
            <button
              type="button"
              className="icon-btn"
              disabled={busy}
              aria-label="Remove file"
              onClick={() => {
                setFile(null)
                reset()
              }}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        ) : (
          <textarea
            className="field"
            aria-label={suggest ? 'Codewords' : 'Vertices or SAT model'}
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
          <AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {checked ? (
        <div className="check-result" role="status">
          <CircleCheck />
          <div>
            <strong>
              Independent set · {count(checked.length)}{' '}
              {checked.length === 1 ? 'codeword' : 'codewords'}
            </strong>
            <p>No duplicates or adjacent pairs. The listed bound is {count(current)}.</p>
            <div className="check-actions">
              <button
                type="button"
                className="link-btn"
                onClick={() => onOpen(cycle, power, checked)}
              >
                Open in Explorer
              </button>
              {suggest && checked.length > current && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => suggest(cycle, power, checked)}
                >
                  Suggest this bound
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="import-row import-footer">
          {busy ? (
            <button type="button" className="link-btn" onClick={cancel}>
              Cancel
            </button>
          ) : (
            <span>8 MiB · {count(maxImportVertices(cycle, power))} words max.</span>
          )}
          <button className="btn primary" disabled={busy || (!file && !text.trim())} type="submit">
            {busy ? 'Checking…' : suggest ? 'Check independent set' : 'Verify and open'}
          </button>
        </div>
      )}
    </form>
  )
}
