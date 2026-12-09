import { installClock } from './clock'

// Loaded before React and the components, so they keep time by the film's
// clock from their first line.
export const clock = installClock()

// The same "random" numbers every time, so a film records the same twice.
let seed = 0x2f6e2b1
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
}

// Only there on pages the browser counts as secure, which a file on disk may not be.
if (typeof crypto.randomUUID !== 'function') {
  let made = 0
  Object.defineProperty(crypto, 'randomUUID', { value: () => `film-${(made += 1)}` })
}
