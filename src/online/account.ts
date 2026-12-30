import { effect, signal } from '@preact/signals'
import { within } from '../core/disk.ts'
import { freshLists } from '../core/model.ts'
import { newState, sync, waiting, type Cloud, type SyncState } from '../core/sync.ts'
import { demo, filter, firstPerson, prefs, space, store, tell, question } from '../ui/app.ts'
import { newFilter } from '../core/filter.ts'
import { FirestoreCloud } from './cloud.ts'
import { firebase, leftAt } from './config.ts'
import type { Person } from './google.ts'

// The account and when the copy online is made. Nothing in the app ever waits for this.

type Status = 'off' | 'working' | 'done' | 'offline' | 'full' | 'signin' | 'problem'
/** The email of who is signed in. */
export const account = signal<string | undefined>(undefined)
export const status = signal<Status>('off')
export const lastDone = signal(0)
/** There are expenses, but new ones are not being copied online, and only you can change that. */
export const unsafe = () => demo === null && store.table.size > 0 && (account.value === undefined || status.value === 'signin' || status.value === 'problem')

const flag = `${space}.account`
const signedIn = () => { try { return localStorage.getItem(flag) } catch { return null } }
const remember = (email: string | undefined) => { account.value = email; try { if (email === undefined) localStorage.removeItem(flag); else localStorage.setItem(flag, email) } catch { /* Asked again next time. */ } }

// MARK: What the phone remembers about the copy

/** Goes up when someone signs in, out or changes. A copy that was still under way then stops, so nothing of one account ever reaches another. */
let turn = 0
class Stopped extends Error {}

let place: Promise<IDBDatabase> | undefined
const open = () => place ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open(`${space}-sync`, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('state') }
  r.onsuccess = () => { r.result.onclose = () => { place = undefined }; ok(r.result) }
  r.onerror = () => { place = undefined; no(r.error) }
})
/** Once more with a new connection when the phone had closed it while the app was away. */
const twice = async <T>(work: (db: IDBDatabase) => Promise<T>) => { const go = () => within(6_000, open().then(work)); try { return await go() } catch { place = undefined; return go().catch(e => { place = undefined; throw e }) } }
const readState = () => twice(db => new Promise<SyncState | undefined>((ok, no) => { const r = db.transaction('state').objectStore('state').get('now'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }))
const writeState = (s: SyncState) => twice(db => new Promise<void>((ok, no) => { const tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(s, 'now'); tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error) }))

// MARK: Signing in

interface Google { current(): Promise<Person | undefined>; enter(): Promise<Person>; leave(): Promise<void>; inside?: boolean; goToGoogle?(): { close(): void } | null; arrived?(answer: URLSearchParams): Promise<Person> }
let google: Promise<Google> | undefined
/** Loaded before the button is tapped, because an iPhone only opens Google's page straight after a tap. */
export const prepare = () => google ??= (import.meta.env.DEV && (window as { fakeGoogle?: Google }).fakeGoogle ? Promise.resolve((window as { fakeGoogle?: Google }).fakeGoogle!) : import('./google.ts')).catch(e => { google = undefined; throw e })
let ready: Google | undefined
export const ready$ = signal(false)
export const getReady = () => { void prepare().then(g => { ready = g; ready$.value = true }).catch(() => {}) }

const count = (n: number) => n === 1 ? '1 change' : `${n} changes`
export async function signIn() {
  if (!ready) { getReady(); tell('No internet', 'You need internet to sign in the first time.'); return }
  if (!navigator.onLine) { tell('Could not sign in', 'Check your internet and try again.'); return }
  try {
    if (ready.inside) waitFor(ready.goToGoogle!()); else await arrive(await ready.enter())
  } catch (e) { refused(e) }
}
/** Google's answer, when the app was opened with one. It leaves the address at once. */
function answer() {
  const found = new URLSearchParams(location.hash.slice(1))
  if (!found.has('state')) return undefined
  history.replaceState(null, '', location.pathname + location.search)
  return found
}
async function comeBack(found: URLSearchParams) {
  try {
    const google = ready = await prepare()
    back = true
    if (!await arrive(await google.arrived!(found))) void syncNow()
  } catch (e) {
    refused(e)
    if (!backBefore()) void syncNow()
  }
}
const why = `${space}.why`, signed = `${space}.signed`, lastSigned = () => { try { return Number(localStorage.getItem(signed) ?? 0) } catch { return 0 } }
const welcome = () => tell('Signed in', store.table.size ? 'Your expenses are now copied online by themselves.' : 'Expenses you had online come back in a moment. New ones are copied by themselves.')
/** From the page before Google's when that was in the same window, as on an Android. */
function startAgain() {
  let left = 0
  try { left = Number(localStorage.getItem(leftAt)); localStorage.removeItem(leftAt) } catch { /* Starts again right here. */ }
  if (left && history.length > left) history.go(left - history.length); else location.reload()
}
/** After no, or a problem: the same, so that the back button never shows Google's page again. False when that was in another window. */
function backBefore() { try { if (!localStorage.getItem(leftAt)) return false } catch { return false } startAgain(); return true }
/** In the page Google came back to. The app below takes over when there is one; otherwise this one starts fresh, with the right size. */
let back = false
async function handOver() {
  await store.settled()
  try { localStorage.setItem(signed, String(Date.now())); if (localStorage.getItem(leftAt)) localStorage.setItem(why, ''); else sessionStorage.setItem(signed, '1') } catch { /* Only the message is missing then. */ }
  if (opener) close()
  setTimeout(startAgain, 700)
}
/** Below Google's page. Looks whether someone signed in there. */
let waiter: ReturnType<typeof setInterval> | undefined
function waitFor(page: { close(): void } | null) {
  const start = Date.now()
  clearInterval(waiter)
  waiter = setInterval(() => {
    if (Date.now() - start > 1_800_000) clearInterval(waiter)
    if (lastSigned() < start) return
    clearInterval(waiter)
    try { page?.close() } catch { /* It is closed by hand then. */ }
    turn++; account.value = signedIn() ?? undefined; status.value = 'working'
    void store.reload(); welcome(); later(1_000)
    // Should this window not know it yet, it does after starting again.
    setTimeout(() => { if (status.value === 'signin') location.reload() }, 6_000)
  }, 500)
}
/** An iPhone can show Google's page on top of the app, which is then still open below. It follows who signed in or out there. */
function follow() {
  const email = signedIn() ?? undefined
  if (email === account.peek()) return
  turn++; account.value = email; clearTimeout(timer); void store.reload()
  if (email === undefined) status.value = 'off'; else { status.value = 'working'; later(1_500) }
}
function refused(e: unknown) {
  const code = (e as { code?: string }).code ?? ''
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return
  store.log('problem', `Sign in: ${code || e}`)
  const text = code.includes('network') ? 'Check your internet and try again.' : code.includes('unauthorized-domain') ? 'This web address is not allowed in Firebase yet.' : code.includes('blocked') ? 'The Google page was blocked. Allow pop-ups and try again.' : `Please try again. (${code || (e as Error).message})`
  // The page starts again in a moment, and says it then.
  try { if (localStorage.getItem(leftAt)) { localStorage.setItem(why, text); return } } catch { /* It says it here. */ }
  tell('Could not sign in', text)
}
/** True when it goes on at once, without a question. */
async function arrive(person: Person) {
  const state = await readState()
  if (!state || state.uid === person.uid) { begin(person); return true }
  // Every account has its own expenses, so another one never mixes with what is here.
  const { items } = waiting(store, state)
  question.value = {
    title: `Change to ${person.email}?`,
    text: `This phone shows the expenses of ${state.email}. ${items.length ? `${count(items.length)} not copied online yet will be lost. Save a backup first.` : 'They are safe online, and come back when you sign in with that account.'}`,
    buttons: [{ name: 'Cancel', run: () => { void ready!.leave().catch(() => {}).then(backBefore) } }, { name: 'Change', red: items.length > 0, run: () => { void change(person) } }],
  }
  return false
}
async function change(person: Person) {
  try {
    await store.backUp()
    turn++
    // First the phone is emptied, and only then is it theirs. If it stops in between, it asks again.
    await store.restore({ lists: freshLists(), times: {}, deletions: [], rows: [] }, true)
    await writeState(newState(person.uid, person.email))
    filter.value = newFilter(); firstPerson(); begin(person)
  } catch (e) { store.log('problem', `Change account: ${e}`); await ready!.leave(); tell('Could not change the account.') }
}
function begin(person: Person) { turn++; remember(person.email); store.log('sync', 'Signed in'); if (back) void handOver(); else void syncNow() }
export async function signOut() {
  // Slow internet does not hold up the question.
  await Promise.race([syncNow(), new Promise(ok => setTimeout(ok, 2_000))])
  const state = await readState(), left = state ? waiting(store, state).items.length : 0
  question.value = {
    title: 'Sign out?', text: `Your expenses stay on this phone, but new ones are not copied online any more.${left ? ` ${count(left)} still not copied.` : ''}`,
    buttons: [{ name: 'Cancel' }, { name: 'Sign out', red: true, run: () => { turn++; remember(undefined); status.value = 'off'; clearTimeout(timer); store.log('sync', 'Signed out'); void prepare().then(g => g.leave()).catch(() => {}) } }],
  }
}

// MARK: Copying

let running: Promise<void> | undefined, again = false, timer: ReturnType<typeof setTimeout> | undefined, misses = 0
/** A copy that was due while the app was away. */
let skipped = false
function later(ms: number) { clearTimeout(timer); timer = setTimeout(() => { if (document.hidden) skipped = true; else void syncNow() }, ms) }

/** Copies what changed, both ways. Only one at a time, also when the app is open twice. */
export function syncNow(): Promise<void> {
  if (account.value === undefined || !store.isOpen) return Promise.resolve()
  if (running) { again = true; return running }
  return running = work().finally(() => { running = undefined; if (again) { again = false; later(500) } })
}
async function work() {
  if (!navigator.onLine) { status.value = 'offline'; return }
  status.value = 'working'
  const mine = turn, check = () => { if (mine !== turn) throw new Stopped() }
  try {
    const person = await (await prepare().catch(e => { throw Object.assign(new Error(String(e)), { code: 'network' }) })).current()
    check()
    if (!person) { status.value = 'signin'; return }
    const go = async () => {
      let state = await readState()
      if (state && state.uid !== person.uid) { status.value = 'signin'; return }
      state ??= newState(person.uid, person.email)
      check()
      const online = new FirestoreCloud(firebase.projectId, person.uid, person.token, import.meta.env.DEV ? (window as { fakeServer?: string }).fakeServer : undefined), now = state
      const only = async <T>(work: () => Promise<T>) => { check(); const found = await work(); check(); return found }
      const cloud: Cloud = { pull: (after, limit) => only(() => online.pull(after, limit)), push: docs => only(() => online.push(docs)), get: key => only(() => online.get(key)) }
      await sync(store, cloud, now, () => only(() => writeState(now)), prefs)
      check()
      status.value = 'done'; lastDone.value = Date.now(); misses = 0
      later(5 * 60_000)
    }
    if (navigator.locks) await navigator.locks.request(`${space}-sync`, go); else await go()
  } catch (e) {
    if (e instanceof Stopped) return
    const code = (e as { code?: string }).code ?? '', name = (e as Error).name
    const lost = !navigator.onLine || name === 'AbortError' || code.includes('network')
    status.value = lost ? 'offline' : code === 'RESOURCE_EXHAUSTED' ? 'full' : /UNAUTHENTICATED|user-token-expired|user-disabled/.test(code) ? 'signin' : 'problem'
    if (!lost) store.log('problem', `Copy online: ${code} ${(e as Error).message}`)
    // Tries again by itself, less often each time.
    later(code === 'RESOURCE_EXHAUSTED' ? 3_600_000 : Math.min(30_000 * 2 ** misses++, 900_000))
  }
}

export function startAccount() {
  const email = signedIn()
  if (email !== null) { account.value = email; status.value = 'working' }
  // Not for the made-up expenses.
  if (demo !== null && !import.meta.env.DEV) return
  const others = store.changed
  store.changed = () => { others(); if (account.value !== undefined) later(1_500) }
  let start = true
  effect(() => { prefs.read(); if (!start && account.peek() !== undefined) later(1_500); start = false })
  addEventListener('storage', follow); addEventListener('pageshow', follow)
  addEventListener('online', () => { misses = 0; void syncNow() })
  addEventListener('offline', () => { if (account.value !== undefined) status.value = 'offline' })
  document.addEventListener('visibilitychange', () => { follow(); if (document.hidden || skipped || Date.now() - lastDone.value > 30_000) { skipped = false; void syncNow() } })
  try { if (sessionStorage.getItem(signed)) { sessionStorage.removeItem(signed); welcome() } } catch { /* Only the message is missing then. */ }
  const found = answer()
  // After Google's page in the same window. An Android can bring this page back with its old session, so it is kept apart from that.
  try {
    const text = localStorage.getItem(why)
    if (!found) { localStorage.removeItem(why); localStorage.removeItem(leftAt); if (text === '') welcome(); else if (text) tell('Could not sign in', text) }
  } catch { /* Only the message is missing then. */ }
  if (found) { void comeBack(found); return }
  // The app opens first, then looks for changes.
  if (email !== null) setTimeout(() => { void syncNow() }, 1_200)
}
