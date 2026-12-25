import { useState } from 'react'
import { boundFor } from '../data/bounds'
import type { Vertex } from '../math/cycles'
import { downloadText, formatVertices } from '../sat/encoding'
import { ContactEmail, count, Modal, Power } from './common'
import ImportSet from './ImportSet'

type Submission = { n: number; d: number; vertices: Vertex[] }

export default function SetChecker({
  n,
  d,
  onOpen,
  close,
}: {
  n: number
  d: number
  onOpen: (n: number, d: number, vertices: Vertex[]) => void
  close: () => void
}) {
  const [checked, setChecked] = useState<Submission>()
  return (
    <Modal title="Independent set checker" close={close}>
      {checked ? (
        <div className="usage">
          <p>
            Your {count(checked.vertices.length)} codewords in <Power {...checked} /> form an
            independent set. The listed set has {count(boundFor(checked.n, checked.d).size)}.
          </p>
          <ContactEmail />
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
      ) : (
        <ImportSet
          n={n}
          d={d}
          onOpen={onOpen}
          suggest={(n, d, vertices) => setChecked({ n, d, vertices })}
        />
      )}
    </Modal>
  )
}
