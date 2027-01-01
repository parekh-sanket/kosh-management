import { within } from '../core/disk.ts'
import { follow } from '../core/filter.ts'
import { sameDay } from '../core/dates.ts'
import { closeLayer, closePanel, covered, demo, filter, iPhone, layers, panel, question, room, root, settings, space, store, touch, wide } from './app.ts'
import { startBack } from './back.ts'
import { glide } from './flow.ts'
import { safeTop } from './overlays.tsx'
import { isDark } from './theme.ts'
import { keepNew } from './updates.ts'

// Everything between the app and the phone it runs on: its size, its keyboard, light or dark, and coming and going.

const left = 'kosh.left'
/** For the activity log: how long ago the app was left before this start, so it shows whether an iPhone had closed it meanwhile. */
export function awayFor() { try { const at = Number(localStorage.getItem(left)); return at ? `, left ${Math.round((Date.now() - at) / 60_000)} min ago` : '' } catch { return '' } }
/** After coming back: does the phone draw again? When it does not for 3 seconds, while the app itself works, the app starts again, and not more
    than once in 10 minutes. Counted in steps, so that time in which everything stood still does not count. */
function watchReturn() {
  // An iPhone also starts the app by itself while nobody looks. Coming back to that is the first time anything is drawn.
  let gone = document.hidden ? Date.now() : 0, turn = 0
  const look = () => {
    const mine = ++turn, now = Date.now()
    if (document.hidden) { gone = now; try { localStorage.setItem(left, String(now)) } catch { /* Only for the log. */ } return }
    const away = gone ? now - gone : 0, began = performance.now()
    let drawn = false, steps = 0
    requestAnimationFrame(() => requestAnimationFrame(() => { drawn = true; if (!away) return; const ms = Math.round(performance.now() - began); if (mine === turn && (away > 60_000 || ms > 500)) store.log('open', `Back after ${Math.round(away / 60_000)} min, drawn after ${ms} ms`) }))
    const check = () => {
      if (drawn || mine !== turn) return
      if (++steps < 6) { setTimeout(check, 500); return }
      try { if (now - Number(sessionStorage.getItem('kosh.redrawn')) < 600_000) return; sessionStorage.setItem('kosh.redrawn', String(now)) } catch { return }
      store.log('problem', `Nothing drawn for 3 seconds ${away ? `after ${Math.round(away / 60_000)} min away` : 'after opening'}: started again`)
      void within(2000, store.settled()).catch(() => {}).then(() => location.reload())
    }
    setTimeout(check, 500)
  }
  document.addEventListener('visibilitychange', look)
  if (!document.hidden) look()
}

export function startPhone() {
  watchReturn()
  const page = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)'), bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
  const look = () => {
    const chosen = settings.appearance.value, on = chosen === 'Auto' ? dark.matches : chosen === 'Dark'
    isDark.value = on; page.style.colorScheme = on ? 'dark' : 'light'; page.dataset.look = on ? 'dark' : 'light'; bar.content = on ? '#060607' : '#f1f1f3'
  }
  settings.appearance.subscribe(look)
  dark.addEventListener('change', look)

  // MARK: Size and keyboard
  const probe = document.createElement('div'), view = visualViewport, typingIn = () => !!document.activeElement?.matches('input:not([type=checkbox])')
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--top);width:var(--bottom)'
  root().after(probe)
  const android = touch && !iPhone, sight = document.querySelector<HTMLMetaElement>('meta[name=viewport]')!, usual = sight.content
  page.classList.toggle('android', android)
  /** The keyboard of an Android should slide over the page (not every browser listens, see `fit`). A screen narrower than 320, like the outside of an old folding phone, shows all of it a little smaller. */
  const see = () => { const want = `${screen.width < 320 ? usual.replace('width=device-width, initial-scale=1, maximum-scale=1', 'width=320') : usual}, interactive-widget=resizes-visual`; if (sight.content !== want) sight.content = want }
  // On a computer it is a phone in the middle of the window. A tablet, or a phone that folds open, has the app in the middle at its full height.
  let full = 0, seen = 0, whole = 0, across = 0, high = 0, away = 0
  /** Newer browsers let the keyboard slide over the page when asked, so there a page that gets lower is a smaller window. */
  const slides = Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] ?? /Firefox\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0) >= 132
  try { [seen = 0, whole = 0] = (localStorage.getItem('keyboard') ?? '').split(' ').map(Number) } catch { /* Starts as new. */ }
  const fit = () => {
    if (android) {
      see()
      // Folded open, turned, or half of the screen: what is typed stays, but the keyboard and an open list start again from the new size.
      if (across && across !== innerWidth) { if (typingIn()) (document.activeElement as HTMLElement).blur(); full = 0 }
      if (slides && innerHeight !== high) full = 0
      if (high && panel.value && !typingIn() && (across !== innerWidth || innerHeight !== high)) closePanel()
      across = innerWidth; high = innerHeight
    }
    const large = innerWidth > 500 && innerHeight > 440, desk = large && !touch, need = 880
    page.classList.toggle('desk', desk); page.classList.toggle('broad', large && touch); page.classList.toggle('short', desk && innerHeight < need)
    page.style.setProperty('--zoom', String(Math.min(1, innerHeight / need)))
    safeTop.value = desk ? 59 : probe.offsetHeight
    // Not while typing: some browsers make the page lower for the keyboard, and then everything would jump.
    const measure = () => {
      // An app that an iPhone opened too low for a moment is still as high as the screen.
      const high = (navigator as { standalone?: boolean }).standalone ? Math.max(screen.height, root().offsetHeight) : root().offsetHeight
      const less = Math.min(0, high - safeTop.value - Math.max(desk ? 34 : probe.offsetWidth, 16) - 759)
      wide.value = root().offsetWidth; room.value = less
      page.style.setProperty('--room', `${less}px`); page.classList.toggle('low', less < -50)
    }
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
    // Some browsers make the page lower for the keyboard. It stays as high as it was.
    if (android) {
      app.style.minHeight = typing && full ? `${full}px` : ''
      if (!full) full = app.offsetHeight
      // Its back button puts the keyboard away, but leaves the field chosen. Then nothing is being typed any more.
      if (typing && covered.value && view && view.height > full - 80) { clearTimeout(away); const field = document.activeElement as HTMLElement; away = window.setTimeout(() => { if (document.activeElement === field && view.height > full - 80) field.blur() }, 250) }
    }
    if (desk || !view || !typing) { put(0, 0); full = app.offsetHeight; if (full !== whole) seen = 0; measure(); return }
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

  startBack()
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
  void keepNew().catch(e => store.log('problem', `Offline copy: ${e}`))
  if (demo !== null) document.title = 'Kosh Management (demo)'
}
