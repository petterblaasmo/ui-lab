import { useState, type ReactNode } from 'react'
import { Dropzone, type DropzoneUpload } from '../components/dropzone/Dropzone'
import { HoldToDelete } from '../components/hold-to-delete/HoldToDelete'

const code = 'https://github.com/petterblaasmo/ui-lab/tree/main/components'

export function App() {
  return (
    <main className="page">
      <header className="intro">
        <h1>ui-lab</h1>
        <p>
          Small interface components with their states and motion done properly. React and plain CSS, no dependencies:
          copy a folder and use it.
        </p>
      </header>
      <Section name="Hold to delete" folder="hold-to-delete" note="Tap it, then hold it. Let go halfway to see it drain back.">
        <FileList />
      </Section>
      <Section name="Dropzone" folder="dropzone" note="Drop a PDF, PNG or JPG. Anything else is refused.">
        <Dropzone upload={pretendUpload} accept={['.pdf', '.png', '.jpg', '.jpeg']} maxSize={25 * 1024 ** 2} hint="PDF, PNG or JPG, up to 25 MB" />
      </Section>
    </main>
  )
}

function Section({ name, folder, note, children }: { name: string; folder: string; note: string; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{name}</h2>
        <a href={`${code}/${folder}`}>Code</a>
      </div>
      <div className="stage">{children}</div>
      <p className="note">{note}</p>
    </section>
  )
}

const files = [
  { name: 'brand-guidelines.pdf', meta: '4.2 MB · Ingrid' },
  { name: 'q3-review.key', meta: '18.6 MB · Jonas' },
  { name: 'onboarding-call.m4a', meta: '32.1 MB · Maja' },
]

function FileList() {
  const [gone, setGone] = useState<string[]>([])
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
                <HoldToDelete resetAfter={null} onConfirm={() => setTimeout(() => setGone((list) => [...list, file.name]), 500)} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="restore" data-shown={gone.length > 0 || undefined} onClick={() => setGone([])}>
        Bring them back
      </button>
    </div>
  )
}

/** Uploads nothing: progress at an uneven, believable pace. */
const pretendUpload: DropzoneUpload = (_file, onProgress) =>
  new Promise((resolve) => {
    let value = 0
    const tick = () => {
      value = Math.min(1, value + 0.04 + Math.random() * 0.16)
      onProgress(value)
      if (value >= 1) resolve()
      else setTimeout(tick, 120 + Math.random() * 260)
    }
    tick()
  })
