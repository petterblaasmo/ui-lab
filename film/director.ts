import type { ReactNode } from 'react'

// A film is a component on an empty stage and a script for the cursor and
// the camera. Nothing in it is drawn for the film: the component is the
// real one, and it answers the cursor as it would a person's.

/**
 * A place: an element by its selector (its middle, or a point across it
 * given as fractions of its box), or a point in the frame as it is when the
 * camera is all the way out, 0 to 1 each way. Past 0 or 1 is out of shot.
 */
export type Target = string | { on: string; x?: number; y?: number } | { x: number; y: number }

export type FilmFile = { name: string; type: string; size: number }

export type Action =
  | { at: number; kind: 'move'; over: number; to: Target }
  | { at: number; kind: 'press' }
  | { at: number; kind: 'release' }
  | { at: number; kind: 'carry'; file: FilmFile }
  | { at: number; kind: 'drop' }
  | { at: number; kind: 'camera'; over: number; scale: number | 'wide'; on: Target | null }

export type Film = {
  /** Its file name and what the app knows it by: "dropzone". */
  name: string
  /** As a caption would say it: "Dropzone". */
  title: string
  /** What the clip shows, for alt text and for choosing where it fits. */
  about: string
  /** The component it films, as a folder under components/. */
  component: string
  /** How large the stage is drawn when the camera is all the way out. */
  wide: number
  scene: () => ReactNode
  play: (director: Director) => void
}

/** Writes a film's script down, one step after another. */
export class Director {
  readonly actions: Action[] = []
  /** Where the script has got to, in seconds. */
  at = 0

  /** Nothing happens for a while: a state is held so it can be read. */
  wait(seconds: number) {
    this.at += seconds
    return this
  }

  /** The cursor glides to a place, arriving after `over` seconds. */
  move(to: Target, over = 0.8) {
    this.actions.push({ at: this.at, kind: 'move', over, to })
    this.at += over
    return this
  }

  press() {
    this.actions.push({ at: this.at, kind: 'press' })
    return this
  }

  release() {
    this.actions.push({ at: this.at, kind: 'release' })
    return this
  }

  /** A press held for `seconds`, then let go. */
  hold(seconds: number) {
    return this.press().wait(seconds).release()
  }

  click() {
    return this.hold(0.09)
  }

  /** From here the cursor carries a file, as when one is dragged in from Finder. */
  carry(file: FilmFile) {
    this.actions.push({ at: this.at, kind: 'carry', file })
    return this
  }

  /** Lets go of the file it carries, over whatever is under the cursor. */
  drop() {
    this.actions.push({ at: this.at, kind: 'drop' })
    return this
  }

  /** The camera eases in on a place, to `scale` times the component's real size. It runs alongside what the cursor does next. */
  zoom(scale: number, on: Target, over = 0.8) {
    this.actions.push({ at: this.at, kind: 'camera', over, scale, on })
    return this
  }

  /** The camera eases back out to the whole stage. */
  wide(over = 0.9) {
    this.actions.push({ at: this.at, kind: 'camera', over, scale: 'wide', on: null })
    return this
  }
}

/** A film's script and how long it runs. */
export function script(film: Film) {
  const director = new Director()
  film.play(director)
  return { actions: director.actions, seconds: Math.round(director.at * 100) / 100 }
}
