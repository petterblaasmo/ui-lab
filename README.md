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

## License

MIT
