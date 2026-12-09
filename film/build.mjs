// Builds every film into one HTML file that needs nothing else, under
// films/, with a catalogue of them in films.json. A recorder opens a file,
// waits for window.frame, and calls it once per frame.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'films')

const result = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  base: './',
  plugins: [react()],
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rollupOptions: { input: path.join(root, 'film/index.html') },
  },
})
const output = (Array.isArray(result) ? result[0] : result).output
const page = output.find((file) => file.fileName.endsWith('.html'))
const scripts = output.filter((file) => file.type === 'chunk')
const styles = output.filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
if (!page || scripts.length !== 1) throw new Error(`Expected one page and one script, got ${output.map((file) => file.fileName).join(', ')}`)

// Nothing is fetched: a film is opened from disk, where a page may not load
// scripts or styles from beside it, and it is shut off from the network.
const code = scripts[0].code.replaceAll('</script', '<\\/script')
const css = styles.map((file) => String(file.source)).join('\n')
const sealed = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:" />`
let html = String(page.source)
  .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/, () => '')
  .replace(/<link[^>]*rel="stylesheet"[^>]*>/g, () => '')
  .replace('<meta charset="UTF-8" />', () => `<meta charset="UTF-8" />\n    ${sealed}`)
  .replace('</head>', () => `<style>${css}</style>\n  </head>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n  </body>`)
if (!html.includes(sealed) || /<script[^>]*\ssrc=/.test(html)) throw new Error("The film page isn't in the shape the build expects")

// What the films are and how long they run, from the films themselves.
const server = await createServer({ root, configFile: false, logLevel: 'error', plugins: [react()], appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
const { catalogue } = await server.ssrLoadModule('/film/films.ts')
const films = catalogue()
await server.close()

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })
for (const film of films) {
  await writeFile(path.join(out, `${film.name}.html`), html.replace('<meta name="film" content="" />', () => `<meta name="film" content="${film.name}" />`))
}
const listed = films.map((film) => ({ ...film, file: `${film.name}.html`, width: 1080, height: 1080, fps: 60 }))
await writeFile(path.join(out, 'films.json'), `${JSON.stringify({ films: listed }, null, 2)}\n`)
console.log(listed.map((film) => `films/${film.file}  ${film.seconds}s`).join('\n'))
