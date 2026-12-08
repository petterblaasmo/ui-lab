# Hold to delete

A delete button you hold instead of confirming in a dialog.

- A fill sweeps across while it's pressed, and the label turns white exactly where the fill has reached.
- Let go early and it drains back, three times faster than it filled.
- A tap gets a small shake and a "Hold to delete" hint beside the button.
- A full hold pops a check, says "Deleted" and calls `onConfirm` once.

```tsx
import { HoldToDelete } from './hold-to-delete/HoldToDelete'

<HoldToDelete onConfirm={() => remove(file)} />
```

| Prop | Default | |
|---|---|---|
| `onConfirm` | | Called once, when the hold completes. |
| `duration` | `1200` | How long it must be held, in ms. |
| `label` | `"Delete"` | |
| `doneLabel` | `"Deleted"` | |
| `resetAfter` | `2000` | Back to rest this long after completing, in ms. `null` stays done. |
| `disabled` | `false` | |
| `className` | | On the wrapper. |

Holding Space or Return works like holding the mouse. With Reduce Motion on, it doesn't shake or pop. Colours, radius and easing are the custom properties at the top of `hold-to-delete.css`.
