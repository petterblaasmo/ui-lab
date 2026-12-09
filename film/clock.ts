// The page's time while it is filmed. A film is recorded one frame at a
// time, far slower than it plays, so nothing may run on the real clock:
// timers, animation frames, performance.now and CSS animations all follow
// this one, which only moves when the recorder asks for the next frame.

type Timer = { at: number; every: number | null; run: () => void }

export type Clock = {
  /** Milliseconds since the film began. */
  now: () => number
  /** Moves time forward, running the timers and animation frames that fall due. */
  advance: (to: number) => void
  /** Lets React finish the renders the last step asked for. */
  flush: () => Promise<void>
  /** Puts every CSS animation and transition where it is at this time. */
  seek: () => void
  /** The browser's own animation frames, for playing a film live. */
  realFrame: (callback: FrameRequestCallback) => number
}

export function installClock(): Clock {
  const realFrame = window.requestAnimationFrame.bind(window)
  // A fixed day, so anything that prints the date films the same every time.
  const epoch = Date.UTC(2026, 0, 12, 9, 0, 0)
  let now = 0
  let ids = 0
  const timers = new Map<number, Timer>()
  let frames = new Map<number, FrameRequestCallback>()

  const attempt = (run: () => void) => {
    try {
      run()
    } catch (error) {
      console.error(error)
    }
  }

  const schedule = (every: boolean) =>
    ((handler: TimerHandler, delay?: number, ...rest: unknown[]) => {
      if (typeof handler !== 'function') return 0
      const wait = Math.max(0, Number(delay) || 0)
      ids += 1
      timers.set(ids, { at: now + wait, every: every ? Math.max(1, wait) : null, run: () => handler(...rest) })
      return ids
    }) as typeof window.setTimeout
  const cancel = (id?: number) => {
    if (id !== undefined) timers.delete(id)
  }

  performance.now = () => now
  Date.now = () => epoch + now
  window.setTimeout = schedule(false)
  window.setInterval = schedule(true) as typeof window.setInterval
  window.clearTimeout = cancel as typeof window.clearTimeout
  window.clearInterval = cancel as typeof window.clearInterval
  window.requestAnimationFrame = (callback) => {
    ids += 1
    frames.set(ids, callback)
    return ids
  }
  window.cancelAnimationFrame = (id) => {
    frames.delete(id)
  }

  const advance = (to: number) => {
    for (;;) {
      let due: [number, Timer] | null = null
      for (const entry of timers) {
        if (entry[1].at <= to && (!due || entry[1].at < due[1].at)) due = entry
      }
      if (!due) break
      const [id, timer] = due
      now = Math.max(now, timer.at)
      if (timer.every === null) timers.delete(id)
      else timer.at += timer.every
      attempt(timer.run)
    }
    now = to
    // Frames asked for while these run belong to the next step.
    const asked = frames
    frames = new Map()
    for (const callback of asked.values()) attempt(() => callback(now))
  }

  // React renders in a message-channel task. A message of our own, posted
  // after its, comes back once it is done: three rounds cover the update,
  // the render and the effects that follow it.
  const channel = new MessageChannel()
  const waiting: (() => void)[] = []
  channel.port1.onmessage = () => waiting.shift()?.()
  const round = () =>
    new Promise<void>((done) => {
      waiting.push(done)
      channel.port2.postMessage(null)
    })
  const flush = async () => {
    for (let index = 0; index < 3; index += 1) await round()
  }

  // CSS animations and transitions are paused the frame they start and
  // moved by hand from then on.
  const born = new Map<Animation, number>()
  const seek = () => {
    for (const animation of document.getAnimations()) {
      if (born.has(animation)) continue
      born.set(animation, now)
      animation.pause()
    }
    for (const [animation, start] of born) {
      if (animation.playState === 'idle') {
        born.delete(animation)
        continue
      }
      const at = now - start
      const end = Number(animation.effect?.getComputedTiming().endTime ?? Infinity)
      if (at >= end) {
        animation.finish()
        born.delete(animation)
      } else {
        animation.currentTime = at
      }
    }
  }

  return { now: () => now, advance, flush, seek, realFrame }
}
