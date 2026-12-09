import { script, type Film } from './director'
import { dropzone } from './films/dropzone'
import { holdToDelete } from './films/hold-to-delete'

export const films: Film[] = [holdToDelete, dropzone]

/** What the films are, for whoever records and posts them. */
export function catalogue() {
  return films.map((film) => ({
    name: film.name,
    title: film.title,
    about: film.about,
    component: film.component,
    seconds: script(film).seconds,
  }))
}
