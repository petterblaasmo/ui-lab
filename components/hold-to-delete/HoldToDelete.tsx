import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import './hold-to-delete.css'

type Phase = 'idle' | 'holding' | 'draining' | 'done'

export type HoldToDeleteProps = {
  /** Called once, when the hold completes. */
  onConfirm: () => void
  /** How long it must be held, in milliseconds. */
  duration?: number
  label?: string
  doneLabel?: string
  /** Back to its resting state this long after completing, in milliseconds. `null` stays done. */
  resetAfter?: number | null
  disabled?: boolean
  className?: string
}

/** A press shorter than this is a tap: it gets a hint instead of a hold. */
const TAP = 180
/** Letting go early drains the fill this many times faster than it filled. */
const DRAIN = 3

/**
 * A delete button you hold instead of confirming. A fill sweeps across while
 * it's pressed; let go early and it drains back, faster than it filled; a tap
 * gets a small shake and a hint; a full hold pops a check.
 */
export function HoldToDelete({
  onConfirm,
  duration = 1200,
  label = 'Delete',
  doneLabel = 'Deleted',
  resetAfter = 2000,
  disabled = false,
  className,
}: HoldToDeleteProps) {
  const button = useRef<HTMLButtonElement>(null)
  const progress = useRef(0)
  const frame = useRef(0)
  const pressedAt = useRef(0)
  const holding = useRef(false)
  const confirm = useRef(onConfirm)
  const [phase, setPhase] = useState<Phase>('idle')
  const [hint, setHint] = useState(0)
  const hintID = useId()

  useEffect(() => {
    confirm.current = onConfirm
  }, [onConfirm])

  // The fill is drawn from a CSS variable, so a frame never re-renders React.
  const paint = (value: number) => {
    progress.current = value
    button.current?.style.setProperty('--progress', value.toFixed(4))
  }

  const run = (direction: 1 | -1) => {
    cancelAnimationFrame(frame.current)
    let last = performance.now()
    const step = (now: number) => {
      const elapsed = now - last
      last = now
      const speed = direction > 0 ? 1 : DRAIN
      const next = Math.min(1, Math.max(0, progress.current + (direction * speed * elapsed) / duration))
      paint(next)
      if (direction > 0 && next >= 1) {
        holding.current = false
        setPhase('done')
        confirm.current()
        return
      }
      if (direction < 0 && next <= 0) {
        setPhase('idle')
        return
      }
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const start = () => {
    if (disabled || holding.current || phase === 'done') return
    holding.current = true
    pressedAt.current = performance.now()
    setHint(0)
    setPhase('holding')
    run(1)
  }

  const release = () => {
    if (!holding.current) return
    holding.current = false
    if (performance.now() - pressedAt.current < TAP) setHint((count) => count + 1)
    setPhase('draining')
    run(-1)
  }

  useEffect(() => {
    if (phase !== 'done' || resetAfter === null) return
    const timer = setTimeout(() => {
      setPhase('draining')
      run(-1)
    }, resetAfter)
    return () => clearTimeout(timer)
    // Not on `run`: it's new every render, and reads only refs and `duration`.
  }, [phase, resetAfter])

  useEffect(() => {
    if (!hint) return
    const timer = setTimeout(() => setHint(0), 1600)
    return () => clearTimeout(timer)
  }, [hint])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    if (!event.repeat) start()
  }

  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    release()
  }

  const done = phase === 'done'
  const content = (
    <>
      {done ? <Check /> : <Trash />}
      <span>{done ? doneLabel : label}</span>
    </>
  )

  return (
    <span className={['htd-wrap', className].filter(Boolean).join(' ')}>
      <button
        ref={button}
        type="button"
        className="htd"
        data-phase={phase}
        // Restarts the shake on every tap.
        data-hint={hint ? (hint % 2 ? 'a' : 'b') : undefined}
        disabled={disabled}
        aria-describedby={hintID}
        onPointerDown={onPointerDown}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={release}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span className="htd-fill" aria-hidden="true" />
        <span className="htd-label" aria-hidden={done ? undefined : 'true'}>
          {content}
        </span>
        <span className="htd-label htd-label-over" aria-hidden="true">
          {content}
        </span>
        {!done && <span className="htd-sr">{label}</span>}
      </button>
      <span id={hintID} className="htd-hint" role="status" data-shown={hint ? 'true' : undefined}>
        Hold to {label.toLowerCase()}
      </span>
    </span>
  )
}

function Trash() {
  return (
    <svg className="htd-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4 4.25l.6 8.4a1 1 0 0 0 1 .93h4.8a1 1 0 0 0 1-.93l.6-8.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Check() {
  return (
    <svg className="htd-icon htd-check" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
