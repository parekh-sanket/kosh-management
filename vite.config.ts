import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** The same protection in the preview, and in the page the phone keeps, as on the real site. */
const headers = Object.fromEntries(readFileSync('public/_headers', 'utf8').split('\n').slice(1).flatMap(l => { const at = l.indexOf(':'); return at > 0 && !l.trim().startsWith('#') ? [[l.slice(0, at).trim(), l.slice(at + 1).trim()]] : [] }))

/** Writes sw.js, which keeps every file of the app on the phone, so opening never waits for the internet. A new version is fetched while
    the old one is being used, and shows the next time the app opens. See src/ui/sw.js. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    // The opening pictures of other iPhones are not in it: an iPhone fetches its own when the app is put on the Home Screen.
    const page = bundle['index.html'] as { source: string }, look = /\s*<link rel="stylesheet"[^>]*>/.exec(page.source)![0]
    // After what is shown while it opens, or that would wait for the styles too.
    page.source = page.source.replace(look, '').replace('<div id="app"></div>', `<div id="app"></div>${look}`)
    const files = ['./', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => './' + f), ...readdirSync('public').filter(f => !/^([._]|opening-)/.test(f)).map(f => './' + f)]
    const mark = createHash('sha256'), code = readFileSync('src/ui/sw.js', 'utf8')
    mark.update(code)
    for (const [name, file] of Object.entries(bundle).sort(([a], [b]) => a < b ? -1 : 1)) mark.update(name).update('code' in file ? file.code : file.source)
    // Also a new picture is a new version.
    for (const f of readdirSync('public').sort()) if (!/^[._]/.test(f)) mark.update(f).update(readFileSync(`public/${f}`))
    const start = files.find(f => /assets\/index-.*\.js$/.test(f)), first = bundle[start!.slice(2)] as { imports: string[] }
    // What has to be there before the first script can do anything.
    const core = [start, ...first.imports.map(f => './' + f), ...files.filter(f => f.endsWith('.css'))]
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const NAME = 'app-${mark.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(files)}, START = ${JSON.stringify(start)}, CORE = ${JSON.stringify(core)}, PAGE = ${JSON.stringify(page.source)}, HEADERS = ${JSON.stringify(headers)}\n${code}` })
  },
})

export default defineConfig({ preview: { headers }, base: './', build: { target: 'safari17.5', assetsInlineLimit: 0, modulePreload: { polyfill: false } }, plugins: [offline()] })
