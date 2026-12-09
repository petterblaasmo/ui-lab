import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Clock } from './clock'
import { script, type Action, type Film, type FilmFile, type Target } from './director'

// Plays a film: mounts its component, moves a cursor over it and sends the
// component the same events a real pointer would, and points a camera at
// what matters. The recorder calls window.frame(t) once per frame.

/** A film's frame, in pixels: square, as showcases are posted. */
export const SIZE = 1080
export const FPS = 60

type Point = { x: number; y: number }
type View = Point & { scale: number }

declare global {
  interface Window {
    frame?: (seconds: number) => Promise<void>
    film?: { name: string; seconds: number; width: number; height: number; fps: number }
  }
}

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)
const mix = (from: number, to: number, p: number) => from + (to - from) * p
const progress = (time: number, at: number, over: number) => (over <= 0 ? 1 : Math.min(1, Math.max(0, (time - at) / over)))

export function mount(film: Film, clock: Clock) {
  document.body.innerHTML = `
    <div class="film-frame">
      <div class="film-camera">
        <div class="film-scene"><div class="film-root"></div></div>
        <div class="film-carried" hidden>
          <svg width="46" height="58" viewBox="0 0 46 58" fill="none">
            <path d="M5 1h24l12 12v40a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z" fill="#f4f4f5" stroke="rgb(0 0 0 / 0.18)"/>
            <path d="M29 1v8a4 4 0 0 0 4 4h8" fill="#d9d9de" stroke="rgb(0 0 0 / 0.18)" stroke-linejoin="round"/>
          </svg>
          <span class="film-carried-name"></span>
        </div>
        <svg class="film-cursor" width="24" height="26" viewBox="0 0 24 26" fill="none">
          <path class="film-arrow" d="M1.2 1.2v17.1l4.5-4.1 3 6.9 2.9-1.3-3-6.7h5.7Z" fill="#111" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/>
          <path class="film-hand" d="M8.3 1.3c.9 0 1.6.7 1.6 1.6v6l.5-.1V7.6a1.5 1.5 0 0 1 3 0v1.5l.5.1v-.6a1.45 1.45 0 0 1 2.9 0v1.3l.4.1a1.4 1.4 0 0 1 2.5.9v4.3c0 3.7-2.6 6.6-6.2 6.6h-1.7c-2 0-3.5-.9-4.6-2.6l-3.6-5.4a1.5 1.5 0 0 1 2.4-1.8l.7.8V2.9c0-.9.7-1.6 1.6-1.6Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/>
        </svg>
      </div>
    </div>`
  const camera = document.querySelector<HTMLElement>('.film-camera')!
  const cursor = document.querySelector<SVGElement>('.film-cursor')!
  const carried = document.querySelector<HTMLElement>('.film-carried')!
  const carriedName = document.querySelector<HTMLElement>('.film-carried-name')!

  flushSync(() => createRoot(document.querySelector('.film-root')!).render(film.scene()))
  followTheCursor()

  const { actions, seconds } = script(film)

  // MARK: Places

  /** Where the camera is: the stage point in the middle of the frame, and how large it is drawn. */
  let view: View = { x: SIZE / 2, y: SIZE / 2, scale: film.wide }
  const shift = () => ({ x: SIZE / 2 - view.x * view.scale, y: SIZE / 2 - view.y * view.scale })
  /** A point on the stage as the page sees it now, through the camera. */
  const onPage = (point: Point) => ({ x: point.x * view.scale + shift().x, y: point.y * view.scale + shift().y })

  const resolve = (target: Target): Point | null => {
    if (typeof target !== 'string' && !('on' in target)) {
      return { x: SIZE / 2 + ((target.x - 0.5) * SIZE) / film.wide, y: SIZE / 2 + ((target.y - 0.5) * SIZE) / film.wide }
    }
    const selector = typeof target === 'string' ? target : target.on
    const element = document.querySelector(selector)
    if (!element) return null
    const box = element.getBoundingClientRect()
    const across = typeof target === 'string' ? 0.5 : (target.x ?? 0.5)
    const down = typeof target === 'string' ? 0.5 : (target.y ?? 0.5)
    return { x: (box.left + box.width * across - shift().x) / view.scale, y: (box.top + box.height * down - shift().y) / view.scale }
  }

  // MARK: The camera

  let shot: { at: number; over: number; from: View; scale: number; on: Target | null; last: Point } | null = null

  const filmCamera = (time: number) => {
    if (shot) {
      const p = progress(time, shot.at, shot.over)
      const eased = ease(p)
      // An element is looked for again every frame: it may be moving.
      const to = (shot.on ? resolve(shot.on) : { x: SIZE / 2, y: SIZE / 2 }) ?? shot.last
      shot.last = to
      view = {
        x: mix(shot.from.x, to.x, eased),
        y: mix(shot.from.y, to.y, eased),
        // Zoom is felt in ratios, so it is eased in them.
        scale: shot.from.scale * (shot.scale / shot.from.scale) ** eased,
      }
      if (p >= 1) shot = null
    }
    camera.style.transform = `translate(${shift().x.toFixed(3)}px, ${shift().y.toFixed(3)}px) scale(${view.scale.toFixed(5)})`
  }

  // MARK: The pointer

  let at: Point = resolve({ x: 0.72, y: 1.08 })!
  let glide: { at: number; over: number; from: Point; to: Target; last: Point } | null = null
  let over: Element | null = null
  let down = false
  let pressed: Element | null = null
  let captured: Element | null = null
  let carrying: DataTransfer | null = null

  // A made-up pointer is nobody's to capture, so the browser refuses.
  // Capture is kept here instead: the release goes to whoever asked for it.
  Element.prototype.setPointerCapture = function (this: Element) {
    captured = this
  }
  Element.prototype.releasePointerCapture = function (this: Element) {
    if (captured === this) captured = null
  }
  Element.prototype.hasPointerCapture = function (this: Element) {
    return captured === this
  }

  const send = (element: Element | null, type: string, related: Element | null = null) => {
    if (!element) return
    const page = onPage(at)
    const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: page.x, clientY: page.y, button: 0, buttons: down ? 1 : 0, relatedTarget: related }
    if (type.startsWith('drag') || type === 'drop') {
      element.dispatchEvent(new DragEvent(type, { ...init, dataTransfer: carrying }))
    } else if (type.startsWith('pointer')) {
      element.dispatchEvent(new PointerEvent(type, { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true }))
    } else {
      element.dispatchEvent(new MouseEvent(type, init))
    }
  }

  /** Marks an element and everything it is inside, the way :hover and :active match. */
  const mark = (attribute: string, element: Element | null) => {
    const chain = new Set<Element>()
    for (let node = element; node; node = node.parentElement) chain.add(node)
    for (const marked of document.querySelectorAll(`[${attribute}]`)) if (!chain.has(marked)) marked.removeAttribute(attribute)
    for (const node of chain) if (!node.hasAttribute(attribute)) node.setAttribute(attribute, '')
  }

  const movePointer = (time: number) => {
    const before = at
    if (glide) {
      const p = progress(time, glide.at, glide.over)
      const eased = ease(p)
      const to = resolve(glide.to) ?? glide.last
      glide.last = to
      // A hand doesn't move in a ruled line: the path bows a little.
      const bow = Math.sin(Math.PI * eased) * 0.05
      at = {
        x: mix(glide.from.x, to.x, eased) + (to.y - glide.from.y) * bow,
        y: mix(glide.from.y, to.y, eased) - (to.x - glide.from.x) * bow,
      }
      if (p >= 1) glide = null
    }
    const page = onPage(at)
    const under = document.elementFromPoint(page.x, page.y)
    if (under !== over) {
      if (carrying) {
        send(under, 'dragenter', over)
        send(over, 'dragleave', under)
      } else {
        send(over, 'pointerout', under)
        send(over, 'mouseout', under)
        send(under, 'pointerover', over)
        send(under, 'mouseover', over)
      }
      over = under
    }
    if (carrying) {
      send(over, 'dragover')
    } else if (before.x !== at.x || before.y !== at.y) {
      send(captured ?? over, 'pointermove')
      send(captured ?? over, 'mousemove')
    }
    mark('data-film-hover', carrying ? null : over)
    mark('data-film-active', down ? pressed : null)
  }

  const drawPointer = () => {
    const hand = !carrying && over !== null && getComputedStyle(over).cursor === 'pointer'
    cursor.dataset.shape = hand ? 'hand' : 'arrow'
    // The arrow's tip and the hand's fingertip are what point.
    const tip = hand ? { x: 8.3, y: 1.3 } : { x: 1.2, y: 1.2 }
    cursor.style.transform = `translate(${(at.x - tip.x).toFixed(2)}px, ${(at.y - tip.y).toFixed(2)}px) scale(${down ? 0.9 : 1})`
    cursor.style.transformOrigin = `${tip.x}px ${tip.y}px`
    carried.hidden = !carrying
    carried.style.transform = `translate(${(at.x + 10).toFixed(2)}px, ${(at.y + 8).toFixed(2)}px)`
  }

  const file = (wanted: FilmFile) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([new Uint8Array(wanted.size)], wanted.name, { type: wanted.type }))
    return transfer
  }

  const run = (action: Action) => {
    switch (action.kind) {
      case 'move':
        glide = { at: action.at, over: action.over, from: at, to: action.to, last: at }
        break
      case 'camera':
        shot = { at: action.at, over: action.over, from: view, scale: action.scale === 'wide' ? film.wide : action.scale, on: action.on, last: view }
        break
      case 'press':
        down = true
        pressed = over
        send(over, 'pointerdown')
        send(over, 'mousedown')
        break
      case 'release': {
        const target = captured ?? over
        down = false
        send(target, 'pointerup')
        send(target, 'mouseup')
        if (pressed && pressed === over) send(over, 'click')
        pressed = null
        captured = null
        break
      }
      case 'carry':
        // A drag ends whatever the pointer was over, as far as the page can tell.
        send(over, 'pointerout')
        send(over, 'mouseout')
        over = null
        carrying = file(action.file)
        carriedName.textContent = action.file.name
        break
      case 'drop':
        send(over, 'drop')
        carrying = null
        over = null
        break
    }
  }

  // MARK: Frames

  let next = 0
  let made = -1
  const step = async (time: number) => {
    while (next < actions.length && actions[next].at <= time + 1e-6) run(actions[next++])
    movePointer(time)
    clock.advance(time * 1000)
    await clock.flush()
    clock.seek()
    filmCamera(time)
    drawPointer()
  }

  window.film = { name: film.name, seconds, width: SIZE, height: SIZE, fps: FPS }
  // Frames are made in order, each from the one before: asked for a later
  // one, the frames between are played through first.
  window.frame = async (wanted: number) => {
    const last = Math.round(wanted * FPS)
    while (made < last) {
      made += 1
      await step(made / FPS)
    }
  }
  return { seconds }
}

/**
 * A made-up pointer never makes :hover or :active match, and Reduce Motion
 * on the Mac that films would film the component without its motion. The
 * stylesheets are changed to follow the film's cursor, and the motion kept.
 */
function followTheCursor() {
  const visit = (rules: CSSRuleList, parent: CSSStyleSheet | CSSGroupingRule) => {
    for (let index = rules.length - 1; index >= 0; index -= 1) {
      const rule = rules[index]
      if (rule instanceof CSSMediaRule && /prefers-reduced-motion:\s*reduce/.test(rule.conditionText)) {
        parent.deleteRule(index)
      } else if (rule instanceof CSSStyleRule) {
        if (/:hover|:active/.test(rule.selectorText)) {
          rule.selectorText = rule.selectorText.replaceAll(':hover', ':is(:hover, [data-film-hover])').replaceAll(':active', ':is(:active, [data-film-active])')
        }
      } else if (rule instanceof CSSGroupingRule) {
        visit(rule.cssRules, rule)
      }
    }
  }
  for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules, sheet)
}
