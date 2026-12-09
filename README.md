# ui-lab

Small interface components with their states and motion done properly. React and plain CSS, no dependencies: copy a folder and use it.

| Component | What it does |
|---|---|
| [Hold to delete](components/hold-to-delete) | A delete button you hold instead of confirming. A fill sweeps across while it's pressed, drains back if you let go early, and a tap gets a hint. |
| [Dropzone](components/dropzone) | A file dropzone that pulls its edge in when a file is over it, refuses the wrong files with a shake, and uploads into a list with a progress line. |

## Use one

Copy its folder from `components/` into your project and import it:

```tsx
import { HoldToDelete } from './hold-to-delete/HoldToDelete'

<HoldToDelete onConfirm={() => remove(file)} />
```

Each needs React 18 or later and nothing else. Colours, radius and easing are CSS custom properties at the top of its stylesheet. Each works with a keyboard, and drops its shakes and pops with Reduce Motion on.

## Run the demo

```sh
npm install
npm run dev
```

## Film one

Each component has a film: a script for a cursor and a camera, played over the real component. Nothing is redrawn for it. The page runs on a clock of its own, so a recorder can take it one frame at a time and get the same clip every time.

```sh
npm run film
```

writes one self-contained HTML file per film to `films/`, with `films.json` listing them. A recorder opens a file, waits for `window.frame`, and calls `await window.frame(seconds)` before each picture, 60 times a second for `window.film.seconds`. To work on a film, run `npm run dev` and open `/film/?film=dropzone&play`.

A film lives in `film/films/` and reads like stage directions:

```tsx
film.zoom(2.4, row, 1.1).move(button, 1.1).wait(0.5)
film.hold(1.35).wait(0.35)
film.wide(1)
```

## License

MIT
