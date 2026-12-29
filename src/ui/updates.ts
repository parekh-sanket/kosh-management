import { signal } from '@preact/signals'
import { within } from '../core/disk.ts'
import { store } from './app.ts'

// The app works without the site it came from. That is only asked for a new version, and when it does not answer nothing happens.

/** Whether the site the app came from answers. Undefined until it is known. */
export const site = signal<boolean | undefined>(undefined)
/** Whether there is internet at all. A Wi-Fi without internet does not count. */
export const internet = signal<boolean | undefined>(undefined)
/** A new version is being fetched, or is on the phone and shows after starting again. */
export const fresh = signal<'fetching' | 'ready' | undefined>(undefined)

let asking: Promise<void> | undefined, asked = 0
const reached = (work: Promise<unknown>) => within(10_000, work).then(() => true, () => false)
/** Asks for a new version, and finds out what is connected. */
export const look = () => asking ??= ask().finally(() => { asking = undefined })
async function ask() {
  asked = Date.now()
  if (!navigator.onLine) { site.value = internet.value = false; return }
  const app = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  site.value = await reached(app ? app.update() : fetch('./manifest.webmanifest', { cache: 'no-store' }).then(a => { if (!a.ok) throw new Error(a.statusText) }))
  // The site can be stopped while the internet is fine. Nothing about you is sent.
  internet.value = site.value || await reached(fetch('https://firestore.googleapis.com/', { mode: 'no-cors', cache: 'no-store', credentials: 'omit' }))
}
/** Starts again with the new version. Everything is stored first. */
export const update = () => { store.log('update', 'A new version of the app'); void store.settled().catch(() => {}).then(() => location.reload()) }

/** Keeps the app on the phone, and looks for a new version when it opens and when you come back. That is fetched in the background. It
    shows when you tap Update, or the next time the app opens. It never starts again by itself while you use it. */
export async function keepNew() {
  addEventListener('offline', () => { site.value = internet.value = false })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const worker = navigator.serviceWorker
  let had = !!worker.controller
  worker.addEventListener('controllerchange', () => { if (had) fresh.value = 'ready'; had = true })
  setTimeout(() => { void worker.ready.then(w => w.active?.postMessage('check')) }, 3_000)
  const app = await worker.register('./sw.js').catch(async e => { const old = await worker.getRegistration(); if (old) return old; throw e })
  app.addEventListener('updatefound', () => {
    const next = app.installing
    if (!next || !had) return
    if (fresh.value !== 'ready') fresh.value = 'fetching'
    next.addEventListener('statechange', () => { if (next.state === 'redundant' && fresh.value === 'fetching') fresh.value = undefined })
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 60_000) void look() })
}
