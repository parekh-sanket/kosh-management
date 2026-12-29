// Runs beside the app and answers instead of the internet. The build puts these in front: NAME of this version, all its FILES, START (the
// script everything begins with), CORE (that one and what it cannot do without), PAGE (index.html itself) and its HEADERS.

const store = () => caches.open(NAME), get = f => fetch(new Request(f, { cache: 'reload' }))
self.addEventListener('install', e => { e.waitUntil(store().then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())) })
// The version before stays too: a page that is still open may need one of its files.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('app-') && n !== NAME).slice(0, -1).map(n => caches.delete(n)))).then(() => self.clients.claim())) })

const how = { ignoreSearch: true, ignoreVary: true }, address = f => new URL(f, self.registration.scope).href, mine = new Set(FILES.map(address))
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  // Google comes back here after signing in, with its answer behind the #. The app takes it itself, so the site is not needed for it.
  if (/^\/__\/auth\/handler\/?$/.test(url.pathname) && request.mode === 'navigate') { e.respondWith(new Response(`<!doctype html><meta name="color-scheme" content="dark light"><script>location.replace(${JSON.stringify(self.registration.scope)} + location.hash)</script>`, { headers: { ...HEADERS, 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'", 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })); return }
  if (url.pathname.startsWith('/__/')) return
  // The page is in here itself. Whatever a phone cleans up, it opens at once.
  if (request.mode === 'navigate') { e.respondWith(new Response(PAGE, { headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' } })); return }
  e.respondWith(find(request, url, e))
})
const kept = request => store().then(c => c.match(request, how)).catch(() => undefined)
/** What the app cannot do without is kept a second time, in another place. So it also opens when the phone cleaned up the files while
    the site is not there, for example because its host stopped it for the rest of the month. */
const spares = (mode, work) => Promise.race([new Promise((ok, no) => {
  const open = indexedDB.open('app-files', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('files'); open.onerror = () => no(open.error)
  open.onsuccess = () => { const db = open.result, tx = db.transaction('files', mode), asked = work(tx.objectStore('files')); tx.oncomplete = () => { db.close(); ok(asked?.result) }; tx.onabort = () => { db.close(); no(tx.error) } }
}), new Promise((_, no) => setTimeout(no, 1500))])
const spare = async url => { const f = await spares('readonly', s => s.get(url)).catch(() => undefined); return f && new Response(f.text, { headers: { 'content-type': f.type } }) }
async function keepSpares() {
  if (await spares('readonly', s => s.get(address(START)))) return
  const files = await Promise.all(CORE.map(async f => { const a = await kept(address(f)); return a && { url: address(f), text: await a.text(), type: a.headers.get('content-type') } }))
  // Only a complete set, and only of this version.
  if (files.every(Boolean)) await spares('readwrite', s => { s.clear(); for (const { url, ...f } of files) s.put(f, url) })
}
async function find(request, url, e) {
  if (url.href === address(START)) return begin(e)
  return await kept(request) ?? await caches.match(request, how).catch(() => undefined) ?? await spare(url.origin + url.pathname) ?? online(request, url.origin + url.pathname, e)
}
/** A stopped site can answer everything with a page of its own, for example about paying. That is never kept as a file of the app. */
const real = (answer, name) => answer.ok && !answer.redirected && !(/\.\w+$/.test(name) && /html/.test(answer.headers.get('content-type') ?? ''))
/** From the internet, and kept again, so it is only fetched once. */
async function online(request, name, e) {
  const answer = await fetch(request)
  if (answer.ok && mine.has(name) && !real(answer, name)) throw new Error('Not a file of the app')
  if (answer.ok && mine.has(name)) { const copy = answer.clone(); e.waitUntil(store().then(c => c.put(name, copy)).catch(() => {})) }
  return answer
}
const script = code => new Response(code, { headers: { 'content-type': 'text/javascript' } })
/** The first script only starts when everything it needs is there. Until then the page tries again by itself. */
async function begin(e) {
  const parts = await Promise.all(CORE.map(async f => await kept(address(f)) ?? await spare(address(f)) ?? await online(new Request(address(f), { cache: 'reload' }), address(f), e).catch(() => undefined)))
  if (parts.every(p => p?.ok)) return parts[0]
  // No internet: as soon as there is some.
  if (parts.some(p => !p)) return script("addEventListener('online', () => location.reload()); setTimeout(() => location.reload(), 5000)")
  // This version is not online any more. The new one is fetched, and then the page starts again with it.
  e.waitUntil(self.registration.update().catch(() => {}))
  return script('setTimeout(() => location.reload(), 1500)')
}

// The app asks after opening whether everything is still there. What a phone cleaned up is fetched again in the background.
self.addEventListener('message', e => { if (e.data === 'check') e.waitUntil(check().catch(() => {})) })
async function check() {
  const c = await store(), have = new Set((await c.keys()).map(r => r.url))
  for (const f of FILES) if (f !== './' && !have.has(address(f))) { const answer = await get(f).catch(() => undefined), good = answer && real(answer, address(f)) ? answer : await spare(address(f)); if (good) await c.put(address(f), good) }
  await keepSpares()
}
