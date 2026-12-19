import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { boundFor } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { formatVertices } from '../sat/encoding'
import { count, Modal, Power } from './common'
import ImportSet from './ImportSet'

const issues = 'https://github.com/nathanielitty/shannon-capacity-visualization/issues/new'
function issue(title: string, body: string) {
  return issues + '?' + new URLSearchParams({ title, body })
}

type Submission = { n: number; d: number; vertices: Vertex[] }

function Submit({ n, d, vertices }: Submission) {
  const [link, setLink] = useState('')
  const size = vertices.length
  const text = size < 500 ? formatVertices(vertices) : ''
  // Keep the issue URL short enough for a normal browser navigation.
  const inline = !!text && encodeURIComponent(text).length < 1400
  const valid =
    inline || (URL.canParse(link) && new URL(link).protocol === 'https:' && link.length < 1000)
  const body = `C${n}, strong power ${d}. I found an independent set of size ${size}.

Full independent set
${inline ? '~~~\n' + text + '~~~' : link}

Source and attribution
`
  return (
    <div className="usage">
      <p>
        Verified {count(size)} codewords in <Power n={n} d={d} />. The current set has{' '}
        {count(boundFor(n, d).size)}.
      </p>
      {!inline && (
        <label>
          Public HTTPS link to the complete coordinate file
          <input
            className="field"
            type="url"
            required
            value={link}
            onChange={(e) => setLink(e.target.value.trim())}
          />
        </label>
      )}
      <p>
        The public GitHub issue will include {inline ? 'your codewords' : 'your file link'}. Add the
        source and review the issue before posting.
      </p>
      {valid && (
        <a
          className="btn primary"
          href={issue(`C${n} power ${d} — ${size} codewords`, body)}
          target="_blank"
          rel="noreferrer"
        >
          Review on GitHub <ArrowUpRight />
        </a>
      )}
    </div>
  )
}

export default function SetChecker({
  n,
  d,
  update,
  onOpen,
  close,
}: {
  n: number
  d: number
  update: boolean
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
  close: () => void
}) {
  const [checked, setChecked] = useState<Submission>()
  return (
    <Modal title={update ? 'Suggest an update' : 'Independent set checker'} close={close}>
      {checked ? (
        <Submit {...checked} />
      ) : (
        <>
          <p className="dialog-note">
            {update
              ? 'We accept a higher bound only after verifying a complete independent set of that size. Check your set before opening a GitHub issue.'
              : 'The checker runs locally in your browser.'}
          </p>
          <ImportSet
            n={n}
            d={d}
            onOpen={onOpen}
            suggest={(n, d, vertices) => setChecked({ n, d, vertices })}
          />
        </>
      )}
      {update && (
        <p className="dialog-note">
          <a href={issues + '?template=large-set.yml'} target="_blank" rel="noreferrer">
            Link a set over the browser limit
          </a>{' '}
          or{' '}
          <a
            target="_blank"
            rel="noreferrer"
            href={issue(
              'Reference or data correction',
              'Entry and suggested correction\n\nSource\n',
            )}
          >
            report a correction on GitHub
          </a>
          .
        </p>
      )}
    </Modal>
  )
}
