import { follow } from '../core/filter.ts'
import { sameDay } from '../core/dates.ts'
import { closeLayer, closePanel, demo, entry, filter, firstPerson, layers, panel, question, root, settings, space, store } from './app.ts'
import { safeTop } from './overlays.tsx'
import { isDark } from './theme.ts'

// Everything between the app and the phone it runs on: its size, its keyboard, light or dark, and coming and going.

export function startPhone() {
  const page = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)'), bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
  const look = () => {
    const chosen = settings.appearance.value, on = chosen === 'Auto' ? dark.matches : chosen === 'Dark'
    isDark.value = on; page.style.colorScheme = on ? 'dark' : 'light'; page.dataset.look = on ? 'dark' : 'light'; bar.content = on ? '#060607' : '#f1f1f3'
  }
  settings.appearance.subscribe(look)
  dark.addEventListener('change', look)

  // MARK: Size and keyboard
  const probe = document.createElement('div'), view = visualViewport
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--top)'
  root().after(probe)
  // On a computer it is a phone in the middle of the window.
  const fit = () => {
    const desk = innerWidth > 500 && innerHeight > 440, need = 880
    page.classList.toggle('desk', desk); page.classList.toggle('short', desk && innerHeight < need)
    page.style.setProperty('--zoom', String(Math.min(1, innerHeight / need)))
    safeTop.value = desk ? 59 : probe.offsetHeight
    // The keyboard of a phone covers the page instead of making it smaller, so the page ends above it.
    // Only while something is being typed: after Google's page, an iPhone can say that nothing of the app is visible, and it would shrink to nothing.
    const typing = !!document.activeElement?.matches('input'), app = root(), keys = desk || !view || !typing ? 0 : Math.round(innerHeight - view.height), open = keys > 80 && keys < innerHeight * .7 && view!.scale < 1.05
    app.style.bottom = open ? `${keys}px` : ''
    if (open) { app.style.setProperty('--bottom', '0px'); scrollTo(0, 0); requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' })) } else app.style.removeProperty('--bottom')
  }
  fit()
  // An iPhone does not always tell when the size is right again.
  const again = () => { fit(); for (const ms of [100, 400, 1200]) setTimeout(fit, ms) }
  for (const kind of ['pageshow', 'focus']) addEventListener(kind, again)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again() })
  addEventListener('resize', fit); view?.addEventListener('resize', fit); view?.addEventListener('scroll', () => { if (scrollY) scrollTo(0, 0) })
  // After the keyboard, an iPhone can leave the page moved up a little.
  addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input')) { scrollTo(0, 0); fit() } }, 350))
  setTimeout(() => { if ((navigator as { standalone?: boolean }).standalone && screen.height - innerHeight > 20) store.log('problem', `Black strip: ${innerHeight} of ${screen.height}, top ${probe.offsetHeight}`) }, 3000)
  // Without this, an iPhone does not show that something is being pressed.
  document.addEventListener('touchstart', () => {}, { passive: true })
  for (const kind of ['gesturestart', 'dblclick']) document.addEventListener(kind, e => e.preventDefault())

  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return
    if (question.value) question.value = undefined; else if (panel.value) closePanel(); else { const top = layers.value.filter(l => !l.closing).at(-1); if (!top) return; closeLayer(top.id) }
    e.stopImmediatePropagation(); e.preventDefault()
  }, true)

  // MARK: Coming and going
  let day = Date.now()
  /** After midnight, everything moves on to the new day. */
  const checkDay = () => { const now = Date.now(); if (sameDay(now, day)) return; filter.value = follow(filter.value, day, now); day = now; store.refresh() }
  setInterval(checkDay, 20_000)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { void store.backUp(); firstPerson() } else checkDay() })
  // Another window of the app shows a change at once.
  const others = new BroadcastChannel(space)
  store.changed = () => others.postMessage('changed')
  others.onmessage = () => { void store.reload() }

  // Asks the phone to never clean this up by itself.
  void navigator.storage?.persist?.().catch(() => false)
  // Keeps the app itself on the phone, so it opens without internet.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void keepNew().catch(e => store.log('problem', `Offline copy: ${e}`))
  if (demo !== null) document.title = 'Kosh Management (demo)'
}

/** Looks for a new version when the app opens and when you come back to it. It is fetched in the background, and
    takes over when you leave the app, never while you are doing something. Your expenses are not part of it. */
async function keepNew() {
  const worker = navigator.serviceWorker, had = !!worker.controller, app = await worker.register('./sw.js')
  let asked = Date.now(), ready = false
  const change = async () => {
    if (!ready || !document.hidden || entry.value || layers.value.length || question.value) return
    await store.settled(); await store.backUp()
    if (document.hidden) { store.log('update', 'A new version of the app'); location.reload() }
  }
  worker.addEventListener('controllerchange', () => { ready = had; void change() })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void change(); else if (Date.now() - asked > 60_000) { asked = Date.now(); app.update().catch(() => { /* No internet. */ }) }
  })
}
