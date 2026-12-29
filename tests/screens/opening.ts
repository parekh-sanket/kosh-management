import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { ok, openPhone, S, step } from './lib.ts'
// Opening never waits for the internet, whatever the phone cleaned up and whatever version is online. Needs `npm run build` first.
// DIST=folder tests another build.
const one = process.env.DIST ?? new URL('../../dist', import.meta.url).pathname, two = mkdtempSync(join(tmpdir(), 'kosh-'))
// The next version: the same app under another name.
cpSync(one, two, { recursive: true })
const begin = readdirSync(join(two, 'assets')).find(f => /^index-.*\.js$/.test(f))!, styles = readdirSync(join(two, 'assets')).find(f => f.endsWith('.css'))!
for (const f of [begin, styles]) renameSync(join(two, 'assets', f), join(two, 'assets', f.replace('index-', 'index-2')))
for (const f of ['index.html', 'sw.js', ...readdirSync(join(two, 'assets')).map(f => 'assets/' + f)]) if (/\.(html|js|css)$/.test(f)) writeFileSync(join(two, f), readFileSync(join(two, f), 'utf8').replaceAll(begin, begin.replace('index-', 'index-2')).replaceAll(styles, styles.replace('index-', 'index-2')).replace(/'app-/, "'app-2"))
const kinds: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const net = { from: one, slow: 0, off: false, paused: 0, asked: [] as string[] }
const server = createServer((q, r) => { void (async () => {
  const path = new URL(q.url!, 'http://x').pathname, file = join(net.from, path === '/' ? 'index.html' : path), { slow, off } = net
  net.asked.push(path); await new Promise(o => setTimeout(o, slow))
  if (off) { r.destroy(); return }
  if (net.paused) { r.writeHead(net.paused, { 'content-type': 'text/html' }); r.end('<h1>Site not available</h1>'); return }
  if (!existsSync(file)) { r.writeHead(404); r.end(); return }
  r.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache' }); r.end(readFileSync(file))
})() }).listen(0, '127.0.0.1')
await new Promise(o => server.on('listening', o))
const p = await openPhone(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
/** How long until the app can be used, and until there is anything to see. */
async function start(most = 9000) {
  net.asked = []; await p.send('Page.reload', {}).catch(() => {})
  const t = Date.now(); let seen = -1
  while (Date.now() - t < most) {
    const [app, wait, age] = await p.run<readonly [boolean, boolean, number]>("[!!document.querySelector('#app button'),+getComputedStyle(document.querySelector('#wait')??document.head).opacity>.5&&!!document.querySelector('#wait'),performance.now()]").catch(() => [false, false, 1e9] as const)
    if (age < Date.now() - t + 60) { if ((app || wait) && seen < 0) seen = Date.now() - t; if (app) return { ms: Date.now() - t, seen, asked: net.asked.join(' ') } }
    await p.wait(15)
  }
  return { ms: Infinity, seen, asked: net.asked.join(' ') }
}
/** What a phone cleans up. Mostly also the second copy, to try the worst. */
const wipe = (only = '', spares = true) => p.run(`(async()=>{for(const k of await caches.keys()){const c=await caches.open(k);for(const r of await c.keys())if(r.url.includes(${JSON.stringify(only)}))await c.delete(r)}${spares ? "await new Promise(o=>{const d=indexedDB.deleteDatabase('app-files');d.onsuccess=d.onerror=d.onblocked=o})" : ''}})()`)
const spent = () => p.run<boolean>("/₹\\s*250/.test(document.body.innerText)"), all = () => p.run<number>("(async()=>{let n=0;for(const k of await caches.keys())n=Math.max(n,(await(await caches.open(k)).keys()).length);return n})()")
await p.wait(2500)
await step(p, 'an expense', async () => { await p.tap('Food', 700); for (const k of ['2', '5', '0']) await p.tap(k, 60); await p.tap('Done', 1300); ok('an expense is there', await spent()) })
const files = await all()
await step(p, 'normal', async () => { net.slow = 6000; let s = await start(); ok('very slow internet: at once', s.ms < 700 && !/assets/.test(s.asked), s); net.off = true; net.slow = 0; s = await start(); ok('no internet: at once', s.ms < 700, s); net.off = false })
await step(p, 'cleaned', async () => {
  await wipe(); net.slow = 900; let s = await start(); ok('the phone cleaned up all files: something to see at once', s.seen >= 0 && s.seen < 800, s); ok('and it opens', s.ms < 6000, s); await p.snap(`${S}opening-after.png`)
  await p.wait(3000); for (let i = 0; i < 20 && await all() < files - 1; i++) await p.wait(500); net.slow = 6000; s = await start(); ok('the next time it is at once again', s.ms < 700, s); ok('every file is back', await all() >= files - 1, [await all(), files]); net.slow = 0
})
await step(p, 'one', async () => { await wipe('/assets/google'); let s = await start(); await p.wait(4500); ok('one missing file is put back by itself', await p.run("(async()=>!!await caches.match(new Request(location.origin+'/assets/'+" + JSON.stringify(readdirSync(join(one, 'assets')).find(f => f.startsWith('google'))) + ")))()")); s = await start(); ok('and it still opens at once', s.ms < 700, s) })
await step(p, 'wait', async () => { await wipe(); net.slow = 8000; void p.send('Page.reload', {}).catch(() => {}); await p.wait(6500); ok('while it has to wait it says so', await p.run("/Opening Kosh/.test(document.body.innerText)&&getComputedStyle(document.querySelector('#wait span')).opacity==='1'")); await p.snap(`${S}opening-wait.png`); net.slow = 0; await p.wait(4000); await start() })
await step(p, 'data', async () => {
  const { identifier } = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "{const open=indexedDB.open.bind(indexedDB);let n=0;indexedDB.open=(...a)=>a[0]==='expenses'&&!n++?{}:open(...a)}" }) as { identifier: string }
  const s = await start(); ok('the phone does not answer the first time: asked again', s.ms < 2500, s); ok('with the expense', await spent()); await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  // It never answers: the picture is really on top, it tries once more by itself, and then there is a button.
  const silent = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "indexedDB.open=()=>({});sessionStorage.setItem('starts',Number(sessionStorage.getItem('starts')??0)+1)" }) as { identifier: string }
  const top = (what: string) => p.run<boolean>(`!!document.elementFromPoint(196,${what === 'a' ? "document.querySelector('#wait a')?.getBoundingClientRect().top+20" : 400})?.closest('#wait${what && ' ' + what}')`)
  await p.run("sessionStorage.removeItem('starts')"); await p.send('Page.reload', {}); await p.wait(3000); ok('the picture is on top, not under an empty page', await top('')); await p.wait(15500)
  ok('it started again by itself, once', await p.run("sessionStorage.getItem('starts')") === '2', await p.run("sessionStorage.getItem('starts')")); ok('and there is a button', await top('a')); await p.snap(`${S}opening-button.png`)
  await p.send('Page.removeScriptToEvaluateOnNewDocument', silent); await p.tap('css:#wait a', 100).catch(async () => { const y = await p.run("document.querySelector('#wait a').getBoundingClientRect().top+20"); await p.tap({ x: 196, y }, 100) }); await p.wait(1500); ok('which opens the app', await spent())
})
// The host stops the site, and answers everything with a page of its own.
await step(p, 'paused', async () => {
  await start(); await p.wait(4500)
  for (const code of [503, 404, 402, 200]) {
    net.paused = code; await p.run("navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>0)"); await p.wait(500)
    let s = await start(); ok(`the site is stopped (${code}): opens at once`, s.ms < 700 && await spent(), s)
    await wipe('', false); s = await start(); ok(`and the phone cleaned up the files (${code}): still opens`, s.ms < 1500 && await spent(), s); await p.wait(4500); ok('the files are back without the site', await p.run("caches.keys().then(async k=>{for(const n of k)if((await(await caches.open(n)).keys()).some(r=>/index-.*js/.test(r.url)))return true;return false})"))
  }
  net.paused = 0
})
// Nothing is drawn yet but the page itself: what is seen then has to be the same as the picture the iPhone shows before it.
await step(p, 'never empty', async () => {
  const picture = `${S}opening-first.png`, colours = (file: string) => p.run<number[]>(`(async()=>{const i=new Image;i.src='data:image/png;base64,${readFileSync(file).toString('base64')}';await i.decode();const c=Object.assign(document.createElement('canvas'),{width:393,height:852}),x=c.getContext('2d');x.drawImage(i,0,0,393,852);return [[196,380],[196,470],[150,426],[176,426],[196,100],[100,700]].flatMap(([a,b])=>[...x.getImageData(a-3,b-3,6,6).data].filter((_,i)=>i%4<3).reduce((s,v)=>s+v,0)/108)})()`)
  await wipe(); net.slow = 5000; void p.send('Page.reload', {}).catch(() => {}); await p.wait(900); await p.run("document.getAnimations().forEach(a=>{a.pause();a.currentTime=0})"); await p.snap(picture); net.slow = 0
  const page = await colours(picture), image = await colours(join(one, 'opening.png'))
  ok('the first moment is not empty', Math.max(...page.slice(0, 4)) > 60, page); ok('and the same as the opening picture', page.every((v, i) => Math.abs(v - image[i]!) < 14), [page, image]); await start()
})
await step(p, 'offline', async () => {
  await wipe('/assets/model'); net.off = true; const s = await start(2500); ok('a file is missing without internet: something to see', s.ms === Infinity && s.seen >= 0, s); net.off = false
  await p.wait(6500); ok('it opens by itself when the internet is back', await spent())
})
for (const part of ['/assets/model', '/assets/index-']) await step(p, 'gone online ' + part, async () => {
  // Only this file is gone here, and online there is another version by now.
  const first = net.from; net.from = first === one ? two : one; await wipe(part === '/assets/index-' ? '.css' : part); net.slow = 0
  const s = await start(12000); ok(`${part === '/assets/index-' ? 'the looks are' : 'a part is'} missing and another version is online: opens by itself`, s.ms < 12000, s); await p.wait(2500); ok('with the expense and its looks', await spent() && await p.run("getComputedStyle(document.querySelector('#app')).position") === 'fixed')
})
net.from = one; await start(); await p.wait(4000)
await step(p, 'missing and new', async () => { net.from = two; await wipe('/assets/index'); const s = await start(12000); ok('a file is missing and another version is online: it still opens by itself', s.ms < 12000, s); await p.wait(3500); ok('with the expense', await spent()) })
await step(p, 'update', async () => {
  // Back to the first version, as if that were the newest.
  net.from = one; net.slow = 300; const s = await start(); ok('a new version online does not hold it up', s.ms < 700, s); await p.run("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()})()"); await p.wait(6000)
  const now = () => p.run<string>("document.querySelector('script[type=module]').src.split('/').pop()"), before = await now()
  const hide = (on: boolean, later = 0) => p.run(`(()=>{if(${later}){const now=Date.now;Date.now=()=>now()+${later}}Object.defineProperty(document,'hidden',{configurable:true,get:()=>${on}});document.dispatchEvent(new Event('visibilitychange'))})()`)
  await p.run('window.same=true'); await hide(true); await p.wait(900); ok('going away does not start it again', await p.run('window.same===true')); await hide(false); await p.wait(500); ok('coming right back neither', await p.run('window.same===true'))
  await hide(true); await p.wait(100); await hide(false, 6 * 60_000); await p.wait(1500); ok('coming back after a while does not start it again either', await p.run('window.same===true')); await p.tap('Settings', 700); await p.tap('A new version is ready', 700); await p.snap(`${S}update.png`); await p.tap('Update now', 2500); ok('the button shows the new version', !await p.run('window.same===true') && await now() !== before, [before, await now()]); ok('with the expense', await spent())
  const log = await p.run<string>("new Promise(ok=>{const r=indexedDB.open('expenses');r.onsuccess=()=>{const q=r.result.transaction('log').objectStore('log').getAll();q.onsuccess=()=>{ok(q.result.join('\\n'));r.result.close()}}})"); ok('the activity log says how long opening took', /Shown after \d+ ms: page \d+, app \d+, data \d+/.test(log), log.slice(-200))
})
console.log('O problems:', p.problems.filter(x => !/Failed to load|ERR_|404/.test(x))); await p.close(); server.close(); rmSync(two, { recursive: true }); process.exit()
