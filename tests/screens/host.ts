import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { ok, openPhone, S, scroll, step } from './lib.ts'
// The site the app came from is stopped for good, in every way a host can do it. Needs `npm run build` first. DIST=folder tests another build.
const dist = process.env.DIST ?? new URL('../../dist', import.meta.url).pathname
const kinds: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const net = { code: 0 }, server = createServer((q, r) => {
  const path = new URL(q.url!, 'http://x').pathname, file = join(dist, path.endsWith('/') ? path + 'index.html' : path)
  if (net.code === 301) { r.writeHead(301, { location: 'https://example.invalid/pay' }); r.end(); return }
  if (net.code) { r.writeHead(net.code, { 'content-type': 'text/html' }); r.end('<h1>Please upgrade your plan</h1>'); return }
  // As a plain host does it, without a rule for anything.
  if (existsSync(file) && statSync(file).isDirectory()) { r.writeHead(301, { location: path + '/' }); r.end(); return }
  if (!existsSync(file)) { r.writeHead(404); r.end(); return }
  r.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache' }); r.end(readFileSync(file))
}).listen(0, '127.0.0.1')
await new Promise(o => server.on('listening', o))
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, p = await openPhone(url)
const spent = () => p.run<boolean>("/₹\\s*250/.test(document.body.innerText)"), asks = () => p.run<boolean>("!!document.querySelector('[role=alertdialog],[role=dialog][aria-modal=true]')||/Could not|Please upgrade|No internet/.test(document.body.innerText)")
const connection = async () => { await p.tap('Settings', 700); await scroll(p, 3000); await p.wait(250); await p.tap('Connection and updates', 1600) }
await step(p, 'first visit', async () => {
  // Without the service worker, so only the host answers.
  await p.send('Network.setBypassServiceWorker', { bypass: true }); await p.send('Page.navigate', { url: `${url}__/auth/handler#state=none&id_token=none` }); await p.wait(2500)
  ok('a plain host brings Google\'s answer to the app', await p.run<string>('location.pathname') === '/' && await p.run('!!document.querySelector("#app button")'), await p.run('location.href')); ok('and the app read it', await p.run('/Could not sign in|not-asked/.test(document.body.innerText)')); await p.send('Network.setBypassServiceWorker', { bypass: false }); await p.go(url)
})
await p.wait(5000)
await step(p, 'connected', async () => { await p.tap('Food', 700); for (const k of ['2', '5', '0']) await p.tap(k, 60); await p.tap('Done', 5000); await connection(); const t = await p.text(); ok('internet and website are connected', (t.match(/\bConnected/g) ?? []).length === 2 && /Not signed in/.test(t), t.slice(-500)); ok('newest version, no button', /You have the newest version/.test(t) && !/Update now/.test(t)); await p.snap(`${S}connection.png`); await p.tap('Close', 600) })
for (const code of [503, 402, 404, 200, 301]) await step(p, `stopped ${code}`, async () => {
  net.code = code; await p.reload(); await p.wait(600); ok(`${code}: opens, with the expense`, await spent()); ok(`${code}: no error`, !await asks())
  await connection(); const t = await p.text(); ok(`${code}: only the website is not connected`, /App website[\s\S]*Not connected[\s\S]*Online copy/.test(t) && /Kosh works as usual/.test(t), t.slice(-500)); if (code === 402) await p.snap(`${S}connection-stopped.png`); await p.tap('Close', 600)
  await p.run("(async()=>{for(const k of await caches.keys())await caches.delete(k)})()"); await p.reload(); ok(`${code}: also after the phone cleaned up`, await spent()); await p.wait(3800); await p.reload(); ok(`${code}: and once more`, await spent())
})
await step(p, 'nothing answers', async () => {
  server.closeAllConnections(); await new Promise(o => server.close(o)); await p.reload(); await p.wait(600); ok('no server at all: opens', await spent()); ok('no error', !await asks())
  // Google comes back with its answer behind the #, which has to arrive in the app.
  await p.run("sessionStorage.setItem('t','1')"); await p.send('Page.navigate', { url: `${url}__/auth/handler#state=none&id_token=none` }); await p.wait(2500); ok('coming back from Google reaches the app without the site', await p.run<string>('location.pathname') === '/' && await p.run('!!document.querySelector("#app button")'), await p.run('location.href'))
  await p.wait(500); await p.reload()
})
await step(p, 'no internet', async () => { await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await connection(); const t = await p.text(); ok('says not connected twice', (t.match(/Not connected/g) ?? []).length === 2, t.slice(-400)); await p.snap(`${S}connection-off.png`); await p.tap('Close', 600); ok('and no error', !await asks()) })
ok('nothing broke', !p.problems.filter(x => !/Failed to load|ERR_|404|402|503|MIME|ServiceWorker|service worker|script resource|CORS|not-asked|Refused|redirect|Content Security/i.test(x)).length, p.problems); await p.close(); process.exit()
