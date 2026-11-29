import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(root, 'data')

/** Serve repo data/ at /data so the UI can fetch data/tracker.json in dev (and preview). */
function serveDataDir(): Plugin {
  const handler = (req: { url?: string }, res: import('node:http').ServerResponse, next: () => void) => {
    const url = req.url || ''
    // Match /data/... and also /<base>/data/... during preview
    const idx = url.indexOf('/data/')
    if (idx < 0) return next()
    const rel = decodeURIComponent(url.slice(idx + '/data/'.length).split('?')[0] || '')
    const file = path.normalize(path.join(dataDir, rel))
    if (!file.startsWith(dataDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    fs.createReadStream(file).pipe(res)
  }
  return {
    name: 'serve-data-dir',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
    // Bake tracker.json into dist so GitHub Pages can serve it next to the SPA.
    closeBundle() {
      const src = path.join(dataDir, 'tracker.json')
      if (!fs.existsSync(src)) return
      const destDir = path.join(root, 'dist', 'data')
      fs.mkdirSync(destDir, { recursive: true })
      fs.copyFileSync(src, path.join(destDir, 'tracker.json'))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serveDataDir()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  base: './',
})
