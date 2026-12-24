import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Writes sw.js, which keeps every file of the app on the phone. A new version is fetched while the old one is being used, and shows the next time the app opens. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const files = ['./', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => './' + f), ...readdirSync('public').filter(f => !/^[._]/.test(f)).map(f => './' + f)]
    const mark = createHash('sha256')
    for (const [name, file] of Object.entries(bundle).sort(([a], [b]) => a < b ? -1 : 1)) mark.update(name).update('code' in file ? file.code : file.source)
    // Also a new picture is a new version.
    for (const f of readdirSync('public').sort()) if (!/^[._]/.test(f)) mark.update(f).update(readFileSync(`public/${f}`))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const NAME = 'app-${mark.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(files)}
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('app-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return
  e.respondWith(caches.open(NAME).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true, ignoreVary: true })).then(found => found || fetch(e.request)))
})
` })
  },
})

/** The same protection in the preview as on the real site. */
const headers = Object.fromEntries(readFileSync('public/_headers', 'utf8').split('\n').slice(1).flatMap(l => { const at = l.indexOf(':'); return at > 0 && !l.trim().startsWith('#') ? [[l.slice(0, at).trim(), l.slice(at + 1).trim()]] : [] }))

export default defineConfig({ preview: { headers }, base: './', build: { target: 'safari17.5', assetsInlineLimit: 0, modulePreload: { polyfill: false } }, plugins: [offline()] })
