import { useState } from 'react'
import { boundFor } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { downloadText, formatVertices } from '../sat/encoding'
import { count, Modal, Power } from './common'
import ImportSet from './ImportSet'

type Submission = { n: number; d: number; vertices: Vertex[] }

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
  const [checking, setChecking] = useState(!update)
  return (
    <Modal title={update || checked ? 'Send an update' : 'Independent set checker'} close={close}>
      {(update || checked) && (
        <div className="submission">
          <p>
            Email <strong>nathanielitty [at] gmail [dot] com</strong> with the source and how you’d
            like to be credited.
          </p>
          <p>
            I only list a higher bound after checking a complete independent set of that size.
            Attach the codewords or link to the full file.
          </p>
        </div>
      )}
      {checked ? (
        <div className="usage">
          <p>
            Your {count(checked.vertices.length)} codewords in <Power {...checked} /> form an
            independent set. The listed set has {count(boundFor(checked.n, checked.d).size)}.
          </p>
          <button
            className="btn"
            onClick={() =>
              downloadText(
                `C${checked.n}-${checked.d}-${checked.vertices.length}.txt`,
                formatVertices(checked.vertices),
              )
            }
          >
            Download checked set
          </button>
        </div>
      ) : checking ? (
        <>
          <p className="dialog-note">
            The checker runs in your browser. Your file stays on this device.
          </p>
          <ImportSet
            n={n}
            d={d}
            onOpen={onOpen}
            suggest={(n, d, vertices) => setChecked({ n, d, vertices })}
          />
        </>
      ) : (
        <div className="usage">
          <button className="btn" onClick={() => setChecking(true)}>
            Check a set
          </button>
        </div>
      )}
    </Modal>
  )
}
