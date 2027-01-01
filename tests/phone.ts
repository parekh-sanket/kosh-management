import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => p && existsSync(p))
const wait = (ms: number) => new Promise(ok => setTimeout(ok, ms))

const shift = process.env.CLOCK ? new Date(process.env.CLOCK).getTime() - Date.now() : 0
if (shift) { const real = Date; globalThis.Date = class extends real { constructor(...a: any[]) { super(...(a.length ? a : [real.now() + shift]) as [number]) } static override now() { return real.now() + shift } } as DateConstructor }

/** Chrome without a window, pretending to be a phone the size of an iPhone 15 Pro, with real touches. It never shows up on the screen.
    Otherwise it is an Android. `iPhone` also makes the app take it for an iPhone. */
export async function openPhone(url: string, { width = 393, height = 852, touch = true, top = 59, bottom = 34, scale = 2, iPhone = false } = {}) {
  if (!browser) throw new Error('Chrome was not found. Set CHROME to where it is.')
  const home = mkdtempSync(join(tmpdir(), 'phone-'))
  const chrome = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const address = await new Promise<string>(ok => { let text = ''; chrome.stderr.on('data', d => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) ok(m[0]) }) })
  const pages = await (await fetch(`http://${new URL(address).host}/json`)).json() as { type: string; webSocketDebuggerUrl: string }[]
  const socket = new WebSocket(pages.find(p => p.type === 'page')!.webSocketDebuggerUrl), asked = new Map<number, (v: any) => void>(), problems: string[] = []
  await new Promise(ok => { socket.onopen = ok })
  let id = 0
  socket.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) { asked.get(m.id)?.(m); asked.delete(m.id) }
    if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push(m.params.args.map((a: any) => a.value ?? a.description).join(' '))
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(m.params.entry.text + ' ' + (m.params.entry.url ?? ''))
  }
  const send = (method: string, params = {}) => new Promise<any>((ok, no) => { asked.set(++id, m => m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result)); socket.send(JSON.stringify({ id, method, params })) })
  for (const part of ['Page', 'Runtime', 'Log', 'Network']) await send(`${part}.enable`)
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: touch })
  if (touch) { await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } }) }
  // CLOCK=2026-12-31T12:00 does as if it were that day, in the page and in the test itself. Some tests need a month with more than a day in it.
  if (shift) await send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,by=${shift};globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+by]))}static now(){return real.now()+by}}}` })
  // Chrome's own window for installing would stop the page for good.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "addEventListener('beforeinstallprompt',e=>{if(e.isTrusted){e.stopImmediatePropagation();e.preventDefault()}},true)" })
  if (iPhone) await send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true})" })
  const run = async <T = any>(code: string): Promise<T> => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }
  const ready = async () => { for (let i = 0; i < 100; i++) { if (await run('!!document.querySelector("#app button")')) return; await wait(50) } throw new Error('The app did not open: ' + problems.join('\n')) }
  /** The middle of what has this name: exactly, else as part. The top-most, visible one. */
  const find = async (name: string) => {
    for (let i = 0; i < 20; i++) {
      const at = await run<{ x: number; y: number } | undefined>(`(() => { const want = ${JSON.stringify(name)}, app = document.getElementById('app'), all = want.startsWith('css:') ? [...app.querySelectorAll(want.slice(4))] : [...app.querySelectorAll('button, input, [role=button]')]
        const named = e => (e.getAttribute('aria-label') || e.placeholder || e.innerText || '').replace(/\\s+/g, ' ').trim(), seen = e => { const b = e.getBoundingClientRect(), x = Math.min(Math.max(b.x + b.width / 2, 2), innerWidth - 2), y = b.y + b.height / 2, hit = document.elementFromPoint(x, y); return b.width && hit && (e.contains(hit) || hit.contains(e) || e.parentElement.contains(hit) && hit.closest('.tap')) ? { x, y } : undefined }
        for (const test of want.startsWith('css:') ? [() => true] : [e => named(e) === want, e => named(e).includes(want)]) for (const e of all.reverse()) if (test(e)) { const at = seen(e); if (at) return at } })()`)
      if (at) return at
      await wait(50)
    }
    throw new Error(`Cannot see "${name}"`)
  }
  const finger = (type: string, x?: number, y?: number) => touch ? send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] })
    : send('Input.dispatchMouseEvent', { type: { touchStart: 'mousePressed', touchMove: 'mouseMoved', touchEnd: 'mouseReleased' }[type], x: x ?? spot.x, y: y ?? spot.y, button: 'left', buttons: type === 'touchEnd' ? 0 : 1, clickCount: 1 })
  let spot = { x: 0, y: 0 }
  const down = (x: number, y: number) => { spot = { x, y }; return finger('touchStart', x, y) }, moveTo = (x: number, y: number) => { spot = { x, y }; return finger('touchMove', x, y) }, up = () => finger('touchEnd')
  const at = async (what: string | { x: number; y: number }) => typeof what === 'string' ? find(what) : what
  const phone = {
    send, run, wait, problems, find, down, moveTo, up,
    async go(to: string) { await send('Page.navigate', { url: to }); await wait(150); await ready(); await wait(200) },
    async reload() { await send('Page.reload'); await wait(150); await ready(); await wait(200) },
    async tap(what: string | { x: number; y: number }, then = 420) { const p = await at(what); await down(p.x, p.y); await up(); await wait(then) },
    async hold(what: string | { x: number; y: number }, ms = 700) { const p = await at(what); await down(p.x, p.y); await wait(ms); await up(); await wait(350) },
    /** Presses, waits, moves in steps and lets go. */
    async drag(what: string | { x: number; y: number }, dx: number, dy: number, { first = 0, steps = 12, last = 350 } = {}) { const p = await at(what); await down(p.x, p.y); await wait(first); for (let i = 1; i <= steps; i++) { await moveTo(p.x + dx * i / steps, p.y + dy * i / steps); await wait(16) } await up(); await wait(last) },
    async type(text: string) { await send('Input.insertText', { text }); await wait(120) },
    async key(key: string) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, ...(key === 'Enter' ? { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' } : {}) }); await wait(250) },
    text: () => run<string>('document.getElementById("app").innerText'),
    async snap(file: string) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')) },
    async close() { try { socket.close() } catch { /* Gone. */ } chrome.kill(); await wait(300); rmSync(home, { recursive: true, force: true, maxRetries: 5 }) },
  }
  await phone.go(url)
  return phone
}
export type Phone = Awaited<ReturnType<typeof openPhone>>
