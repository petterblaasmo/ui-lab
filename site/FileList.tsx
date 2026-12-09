import { useState } from 'react'
import { HoldToDelete } from '../components/hold-to-delete/HoldToDelete'

const files = [
  { name: 'brand-guidelines.pdf', meta: '4.2 MB · Ingrid' },
  { name: 'q3-review.key', meta: '18.6 MB · Jonas' },
  { name: 'onboarding-call.m4a', meta: '32.1 MB · Maja' },
]

/** A list of files, each with its own hold-to-delete: what the button is for. */
export function FileList() {
  const [gone, setGone] = useState<string[]>([])
  // Brought back, each row gets a new button: the old one stays on "Deleted".
  const [round, setRound] = useState(0)
  return (
    <div className="files">
      <ul>
        {files.map((file) => (
          <li key={file.name} className="file" data-gone={gone.includes(file.name) || undefined}>
            <div className="file-clip">
              <div className="file-inner">
                <div>
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">{file.meta}</div>
                </div>
                <HoldToDelete key={round} resetAfter={null} onConfirm={() => setTimeout(() => setGone((list) => [...list, file.name]), 500)} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="restore" data-shown={gone.length > 0 || undefined} onClick={() => {
          setGone([])
          setRound((count) => count + 1)
        }}>
        Bring them back
      </button>
    </div>
  )
}
