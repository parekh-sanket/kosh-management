// Runs beside the app and answers instead of the internet. The build puts these in front: NAME of this version, all its FILES, START (the
// script everything begins with), CORE (that one and what it cannot do without), PAGE (index.html itself) and its HEADERS.

const store = () => caches.open(NAME), get = f => fetch(new Request(f, { cache: 'reload' }))
self.addEventListener('install', e => { e.waitUntil(store().then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())) })
// The version before stays too: a page that is still open may need one of its files.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('app-') && n !== NAME).slice(0, -1).map(n => caches.delete(n)))).then(() => self.clients.claim())) })

const how = { ignoreSearch: true, ignoreVary: true }, address = f => new URL(f, self.registration.scope).href, mine = new Set(FILES.map(address))
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return
  // The page is in here itself. Whatever a phone cleans up, it opens at once.
  if (request.mode === 'navigate') { e.respondWith(new Response(PAGE, { headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' } })); return }
  e.respondWith(find(request, url, e))
})
const kept = request => store().then(c => c.match(request, how)).catch(() => undefined)
async function find(request, url, e) {
  if (url.href === address(START)) return begin(e)
  return await kept(request) ?? await caches.match(request, how).catch(() => undefined) ?? online(request, url.origin + url.pathname, e)
}
/** From the internet, and kept again, so it is only fetched once. */
async function online(request, name, e) {
  const answer = await fetch(request)
  if (answer.ok && mine.has(name)) { const copy = answer.clone(); e.waitUntil(store().then(c => c.put(name, copy)).catch(() => {})) }
  return answer
}
const script = code => new Response(code, { headers: { 'content-type': 'text/javascript' } })
/** The first script only starts when everything it needs is there. Until then the page tries again by itself. */
async function begin(e) {
  const parts = await Promise.all(CORE.map(async f => await kept(address(f)) ?? await online(new Request(address(f), { cache: 'reload' }), address(f), e).catch(() => undefined)))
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
  for (const f of FILES) if (f !== './' && !have.has(address(f))) { const answer = await get(f); if (answer.ok) await c.put(address(f), answer) }
}
