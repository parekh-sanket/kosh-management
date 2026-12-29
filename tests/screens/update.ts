import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { ok, openPhone, S, scroll, step } from './lib.ts'
// A new version: fetched in the background, there the next time the app opens, or at once with Update now. And what happens when the site is gone.
// Needs `npm run build` first. DIST=folder tests another build.
const one = process.env.DIST ?? new URL('../../dist', import.meta.url).pathname, two = mkdtempSync(join(tmpdir(), 'kosh-'))
// The next version: the same app under another name.
cpSync(one, two, { recursive: true })
const begin = readdirSync(join(two, 'assets')).find(f => /^index-.*\.js$/.test(f))!, styles = readdirSync(join(two, 'assets')).find(f => f.endsWith('.css'))!
for (const f of [begin, styles]) renameSync(join(two, 'assets', f), join(two, 'assets', f.replace('index-', 'index-2')))
for (const f of ['index.html', 'sw.js', ...readdirSync(join(two, 'assets')).map(f => 'assets/' + f)]) if (/\.(html|js|css)$/.test(f)) writeFileSync(join(two, f), readFileSync(join(two, f), 'utf8').replaceAll(begin, begin.replace('index-', 'index-2')).replaceAll(styles, styles.replace('index-', 'index-2')).replace(/'app-/, "'app-2"))
const kinds: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const net = { from: one, slow: 0, off: false, paused: 0, half: false, asked: [] as string[] }
const server = createServer((q, r) => { void (async () => {
  const path = new URL(q.url!, 'http://x').pathname, file = join(net.from, path === '/' ? 'index.html' : path), { slow, off } = net
  net.asked.push(path); await new Promise(o => setTimeout(o, slow))
  if (off || net.half && /assets/.test(path) && net.asked.filter(a => /assets/.test(a)).length > 3) { r.destroy(); return }
  if (net.paused) { r.writeHead(net.paused, { 'content-type': 'text/html' }); r.end('<h1>Site not available</h1>'); return }
  if (!existsSync(file)) { r.writeHead(404); r.end(); return }
  r.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache' }); r.end(readFileSync(file))
})() }).listen(0, '127.0.0.1')
await new Promise(o => server.on('listening', o))
const p = await openPhone(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)

const spent = () => p.run<boolean>("/₹\\s*250/.test(document.body.innerText)"), version = () => p.run<string>("document.querySelector('script[type=module]').src.includes('index-2')?'new':'old'")
/** Swiped away, and opened again from the Home Screen. */
const again = async () => { await p.send('Page.navigate', { url: 'about:blank' }); await p.wait(500); const t = Date.now(); await p.go(url); return Date.now() - t }
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, page = async () => { await p.tap('Settings', 700); if (await p.run("/A new version is ready/.test(document.body.innerText)")) await p.tap('A new version is ready', 1500); else { await scroll(p, 3000); await p.wait(250); await p.tap('Connection and updates', 1500) } return p.text() }
await p.wait(4500); await p.tap('Food', 700); for (const k of ['2', '5', '0']) await p.tap(k, 60); await p.tap('Done', 1500)
await step(p, 'the site is gone', async () => {
  net.from = two; net.off = true; const ms = await again(); await p.wait(2500); ok('a new version that cannot be reached: opens as usual', await spent() && await version() === 'old', ms)
  const t = await page(); ok('Settings says so, without a button', /App website[\s\S]*Not connected/.test(t) && /Kosh works as usual/.test(t) && !/Update now/.test(t), t.slice(-400)); await p.tap('Close', 600)
})
await step(p, 'it stops halfway', async () => {
  net.off = false; net.half = true; net.asked = []; await again(); await p.wait(3500); ok('it was asked for', net.asked.some(a => /assets/.test(a)), net.asked); await again(); ok('half a version is never used', await spent() && await version() === 'old'); net.half = false
})
await step(p, 'by itself', async () => {
  await again(); ok('it opens with the version it has', await version() === 'old'); await p.run('window.same=true'); await p.wait(5000); ok('and does not start again while you use it', await p.run('window.same===true'))
  net.off = true; const ms = await again(); ok('swiped away and opened: the new version, though the site is gone by now', await version() === 'new', ms); ok('at once', ms < 1500, ms); ok('with the expense', await spent())
})
await step(p, 'at once', async () => {
  // The first one again, as if that were the newest.
  net.off = false; net.from = one; await again(); await p.wait(5000); const t = await page(); ok('Settings has the button', /A new version is ready/.test(t) && /Update now/.test(t), t.slice(-400)); await p.snap(`${S}update-now.png`)
  net.off = true; await p.run('window.same=true'); const from = Date.now(); await p.tap('Update now', 0); let ms = -1
  for (let i = 0; i < 200 && ms < 0; i++) { if (await p.run<boolean>("window.same!==true&&!!document.querySelector('#app button')").catch(() => false)) ms = Date.now() - from; else await p.wait(20) }
  ok(`Update now starts again with it, in ${ms} ms, also without the site`, ms > 0 && ms < 2000 && await version() === 'old', ms); await p.wait(500); ok('with the expense', await spent()); net.off = false; await p.wait(1500); const u = await page(); ok('and the button is gone', !/Update now/.test(u) && /You have the newest version|Kosh works as usual/.test(u), u.slice(-300))
})
console.log('U problems:', p.problems.filter(x => !/Failed to load|ERR_|404/.test(x))); await p.close(); server.close(); rmSync(two, { recursive: true }); process.exit()
