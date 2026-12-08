# Dropzone

A file dropzone with every state drawn.

- A file over it pulls the dashed edge in and lifts the icon.
- A file it can't take is refused with a shake, and it says why ("TXT files aren't supported", "Over 25 MB").
- Files it takes upload as rows with a progress line, then settle into a list with a check.
- Clicking it, or pressing Return or Space on it, opens the file picker.

```tsx
import { Dropzone } from './dropzone/Dropzone'

<Dropzone
  accept={['.pdf', 'image/png', 'image/jpeg']}
  maxSize={25 * 1024 ** 2}
  hint="PDF, PNG or JPG, up to 25 MB"
  upload={(file, onProgress) => uploadWithProgress(file, onProgress)}
/>
```

| Prop | Default | |
|---|---|---|
| `upload` | | Uploads one file and resolves when done, calling `onProgress` with 0 to 1 as it goes. A rejected promise marks the row as failed. |
| `accept` | `[]` | Extensions (`.pdf`), MIME types (`image/png`) or groups (`image/*`). Empty takes anything. |
| `maxSize` | | The largest file, in bytes. |
| `multiple` | `true` | |
| `title` | `"Drop files here"` | |
| `hint` | | Under the title. |
| `className` | | On the wrapper. |

With Reduce Motion on, nothing shakes or slides. Colours, radius and easing are the custom properties at the top of `dropzone.css`.
