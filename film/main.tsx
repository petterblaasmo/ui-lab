import { clock } from './setup'
import '../site/site.css'
import './film.css'
import { films } from './films'
import { mount } from './player'

// Which film: named by the page when it is built for recording, or in the
// address while working on one (/film/?film=dropzone&play).
const query = new URLSearchParams(location.search)
const wanted = document.querySelector('meta[name="film"]')?.getAttribute('content') || query.get('film')
const film = films.find((entry) => entry.name === wanted) ?? films[0]
const { seconds } = mount(film, clock)

// With ?play the film runs at its real speed, over and over, to work on it.
if (query.has('play')) {
  let began: number | null = null
  const tick = async (real: number) => {
    began ??= real
    const at = (real - began) / 1000
    if (at > seconds + 0.6) {
      location.reload()
      return
    }
    await window.frame?.(Math.min(at, seconds))
    clock.realFrame(tick)
  }
  clock.realFrame(tick)
}
