import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent } from 'react'
import './dropzone.css'

export type DropzoneUpload = (file: File, onProgress: (value: number) => void) => Promise<void>

export type DropzoneProps = {
  /** Uploads one file, reporting progress from 0 to 1 as it goes. */
  upload: DropzoneUpload
  /** MIME types or extensions it takes: `['image/png', 'image/*', '.pdf']`. Empty takes anything. */
  accept?: string[]
  /** The largest file it takes, in bytes. */
  maxSize?: number
  multiple?: boolean
  title?: string
  /** Under the title, e.g. "PDF, PNG or JPG, up to 25 MB". */
  hint?: string
  className?: string
}

type Row = {
  id: string
  name: string
  size: number
  progress: number
  status: 'uploading' | 'done' | 'failed'
}

type State = 'idle' | 'over' | 'rejected'

/** How long a refusal stays before the zone is ready again. */
const REFUSAL = 2400

/**
 * A file dropzone. Dragging a file over pulls the border in and lifts the
 * icon; a file it can't take is refused with a small shake and says why;
 * files it takes upload as rows with a progress line, and settle into a list.
 */
export function Dropzone({
  upload,
  accept = [],
  maxSize,
  multiple = true,
  title = 'Drop files here',
  hint,
  className,
}: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null)
  // dragenter and dragleave fire for every child crossed; only the outermost pair counts.
  const depth = useRef(0)
  const [state, setState] = useState<State>('idle')
  const [refusal, setRefusal] = useState({ reason: '', count: 0 })
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (state !== 'rejected') return
    const timer = setTimeout(() => setState('idle'), REFUSAL)
    return () => clearTimeout(timer)
  }, [state, refusal.count])

  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []).slice(0, multiple ? undefined : 1)
    if (files.length === 0) return
    const reason = files.map((file) => refuse(file, accept, maxSize)).find(Boolean)
    if (reason) {
      setRefusal((current) => ({ reason, count: current.count + 1 }))
      setState('rejected')
      return
    }
    setState('idle')
    const added = files.map((file) => ({ file, row: { id: crypto.randomUUID(), name: file.name, size: file.size, progress: 0, status: 'uploading' as const } }))
    setRows((current) => [...added.map((entry) => entry.row), ...current])
    for (const { file, row } of added) {
      const set = (change: Partial<Row>) => setRows((current) => current.map((item) => (item.id === row.id ? { ...item, ...change } : item)))
      upload(file, (value) => set({ progress: Math.min(1, Math.max(0, value)) })).then(
        () => set({ progress: 1, status: 'done' }),
        () => set({ status: 'failed' }),
      )
    }
  }

  const onDragEnter = (event: DragEvent) => {
    event.preventDefault()
    depth.current += 1
    if (hasFiles(event)) setState('over')
  }

  const onDragLeave = (event: DragEvent) => {
    event.preventDefault()
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setState((current) => (current === 'over' ? 'idle' : current))
  }

  const onDragOver = (event: DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    depth.current = 0
    take(event.dataTransfer.files)
  }

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    take(event.target.files)
    // The same file picked again still counts as a change.
    event.target.value = ''
  }

  const rejected = state === 'rejected'

  return (
    <div className={['ddz-wrap', className].filter(Boolean).join(' ')}>
      <button
        type="button"
        className="ddz"
        data-state={state}
        data-refusal={rejected ? (refusal.count % 2 ? 'a' : 'b') : undefined}
        onClick={() => input.current?.click()}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        <span className="ddz-edge" aria-hidden="true" />
        <span className="ddz-icon" aria-hidden="true">
          {rejected ? <Cross /> : <Arrow />}
        </span>
        <span className="ddz-title">{rejected ? refusal.reason : state === 'over' ? 'Release to upload' : title}</span>
        <span className="ddz-hint">
          {rejected ? 'Try another file' : (
            <>
              or <span className="ddz-browse">browse</span>
              {hint ? ` · ${hint}` : ''}
            </>
          )}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        className="ddz-input"
        accept={accept.join(',') || undefined}
        multiple={multiple}
        onChange={onChange}
        tabIndex={-1}
        aria-hidden="true"
      />
      <span className="ddz-sr" role="status">
        {rejected ? refusal.reason : ''}
      </span>
      {rows.length > 0 && (
        <ul className="ddz-list">
          {rows.map((row) => (
            <li key={row.id} className="ddz-row" data-status={row.status}>
              <div className="ddz-row-clip">
                <div className="ddz-row-inner">
                  <span className="ddz-ext" aria-hidden="true">
                    {extension(row.name) || 'FILE'}
                  </span>
                  <span className="ddz-name">{row.name}</span>
                  <span className="ddz-meta">
                    {row.status === 'uploading'
                      ? `${formatSize(row.size * row.progress)} of ${formatSize(row.size)}`
                      : row.status === 'failed'
                        ? 'Upload failed'
                        : formatSize(row.size)}
                  </span>
                  <span className="ddz-status" aria-hidden="true">
                    {row.status === 'done' && <Check />}
                  </span>
                  <span className="ddz-line" style={{ '--progress': row.progress } as CSSProperties} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Why a file can't be taken, or nothing when it can. */
function refuse(file: File, accept: string[], maxSize?: number): string {
  if (accept.length > 0 && !accept.some((entry) => matches(file, entry))) {
    const ext = extension(file.name)
    return ext ? `${ext} files aren't supported` : "That file isn't supported"
  }
  if (maxSize !== undefined && file.size > maxSize) return `Over ${formatSize(maxSize)}`
  return ''
}

function matches(file: File, entry: string) {
  const rule = entry.trim().toLowerCase()
  if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule)
  if (rule.endsWith('/*')) return file.type.toLowerCase().startsWith(rule.slice(0, -1))
  return file.type.toLowerCase() === rule
}

function hasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer.types).includes('Files')
}

function extension(name: string) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toUpperCase().slice(0, 4) : ''
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M9 12.5V3.5M5.25 7.25 9 3.5l3.75 3.75M3.5 14.5h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Cross() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M5.5 5.5l7 7M12.5 5.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
