import { follow } from '../core/filter.ts'
import { sameDay } from '../core/dates.ts'
import { closeLayer, closePanel, covered, demo, entry, filter, iPhone, layers, panel, question, root, settings, space, store } from './app.ts'
import { glide } from './flow.ts'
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
  const probe = document.createElement('div'), view = visualViewport, typingIn = () => !!document.activeElement?.matches('input:not([type=checkbox])')
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--top)'
  root().after(probe)
  // On a computer it is a phone in the middle of the window.
  let full = 0, seen = 0, whole = 0
  try { [seen = 0, whole = 0] = (localStorage.getItem('keyboard') ?? '').split(' ').map(Number) } catch { /* Starts as new. */ }
  const fit = () => {
    const desk = innerWidth > 500 && innerHeight > 440, need = 880
    page.classList.toggle('desk', desk); page.classList.toggle('short', desk && innerHeight < need)
    page.style.setProperty('--zoom', String(Math.min(1, innerHeight / need)))
    safeTop.value = desk ? 59 : probe.offsetHeight
    // The keyboard of a phone slides over the page. The page stays as it is, so nothing blinks: only what has to be seen while typing
    // moves up, by as much as is needed. Where the page is taller, it can scroll further.
    // Only while something is being typed: after Google's page, an iPhone can say that nothing of the app is visible, and it would shrink to nothing.
    const app = root(), typing = typingIn(), put = (top: number, height: number) => {
      const move = top ? `${top}px` : ''
      if (app.style.top === move && covered.value === height) return
      glide(() => {
        Object.assign(app.style, { top: move, bottom: top ? `${-top}px` : '' }); page.classList.toggle('keys', !!height)
        app.style.setProperty('--keyboard', `${height}px`); covered.value = height
      })
      // Something further down a long page comes into sight.
      if (height) requestAnimationFrame(() => {
        const at = document.activeElement, list = at?.closest('.scroll'), box = at?.getBoundingClientRect()
        if (list && box && (box.top < top + safeTop.value + 60 || box.bottom > top + full - height - 8)) at!.scrollIntoView({ block: 'center' })
      })
    }
    if (desk || !view || !typing) { put(0, 0); full = app.offsetHeight; if (full !== whole) seen = 0; return }
    if (scrollY) scrollTo(0, 0)
    // Exactly the part of the screen that can be seen: an iPhone also moves it down, not only makes it smaller.
    if (view.height < full - 80 && view.height > full * .3 && view.scale < 1.05) { if (Math.abs(seen - view.height) > 1) { seen = Math.round(view.height); whole = full; try { localStorage.setItem('keyboard', `${seen} ${full}`) } catch { /* Next time again. */ } } put(Math.round(view.offsetTop), full - Math.round(view.height)) }
    // Until an iPhone says how high its keyboard is: as high as last time, or a bit more than the highest one. So the page is in place before the keyboard is.
    else if (iPhone) put(0, full - (seen || Math.round(full * .54)))
    else put(0, 0)
  }
  fit()
  // An iPhone does not always tell when the size is right again.
  const again = () => { fit(); for (const ms of [100, 400, 1200]) setTimeout(fit, ms) }
  for (const kind of ['pageshow', 'focus']) addEventListener(kind, again)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again() })
  addEventListener('resize', fit); view?.addEventListener('resize', fit); view?.addEventListener('scroll', () => { if (scrollY) scrollTo(0, 0); fit() })
  // While something is typed, look again and again: the keyboard slides, changes its height for emoji, and not every step is told.
  let looking = 0
  addEventListener('focusin', () => { clearInterval(looking); if (!typingIn()) return; fit(); looking = window.setInterval(fit, 150) })
  addEventListener('focusout', () => {
    // From one field to the next the keyboard stays.
    setTimeout(() => { if (typingIn()) return; clearInterval(looking); fit() })
    // After the keyboard, an iPhone can leave the page moved up a little.
    setTimeout(() => { if (!typingIn()) { scrollTo(0, 0); fit() } }, 350)
  })
  // To show the field, a phone also moves parts that are not meant to scroll, and never moves them back.
  document.addEventListener('scroll', e => {
    const el = e.target
    if (!(el instanceof HTMLElement) || el.matches('input') || !root().contains(el)) return
    const { overflowX, overflowY } = getComputedStyle(el)
    if (overflowY === 'hidden' && el.scrollTop) el.scrollTop = 0
    if (overflowX === 'hidden' && el.scrollLeft) el.scrollLeft = 0
  }, true)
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) { void store.backUp() } else checkDay() })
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

/** How long you have to be away before a new version takes over when you come back, in milliseconds. */
const away = 5 * 60_000
/** Looks for a new version when the app opens and when you come back to it. It is fetched in the background, and shows the next time
    the app opens, or when you come back after a while and nothing is open. Never while the app goes away: an iPhone stops
    everything then, also halfway, and you would come back to an empty screen. Your expenses are not part of it. */
async function keepNew() {
  const worker = navigator.serviceWorker, had = !!worker.controller, app = await worker.register('./sw.js')
  let asked = Date.now(), ready = false, left = 0
  worker.addEventListener('controllerchange', () => { ready = had })
  setTimeout(() => { void worker.ready.then(w => w.active?.postMessage('check')) }, 3_000)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { left = Date.now(); return }
    if (ready && Date.now() - left > away && !entry.value && !layers.value.length && !question.value) { store.log('update', 'A new version of the app'); void store.settled().then(() => location.reload()); return }
    if (Date.now() - asked > 60_000) { asked = Date.now(); app.update().catch(() => { /* No internet. */ }) }
  })
}
