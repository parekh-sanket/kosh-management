import { useEnter } from './ui/flow.ts'
import { render } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { existing, tidy } from './core/filter.ts'
import { demo, entry, filter, screen, store, who } from './ui/app.ts'
import { Ask, IslandNotice, OpenDropdown, Sheets } from './ui/overlays.tsx'
import { Glow } from './ui/parts.tsx'
import { startAccount } from './online/account.ts'
import { still } from './ui/motion.ts'
import { awayFor, startPhone } from './ui/phone.ts'
import { startReview } from './ui/review.ts'
import { MonthReview } from './pages/review.tsx'
import { hexOf } from './core/model.ts'
import { prepareGlow } from './ui/theme.ts'
import { TabBar } from './ui/tabbar.tsx'
import { Budgets } from './pages/budgets.tsx'
import { EntryHost } from './pages/entry.tsx'
import { History } from './pages/history.tsx'
import { Home } from './pages/home.tsx'
import { Overview } from './pages/overview.tsx'
import './ui/style.css'

const pages = { Home, Overview, Budgets, History }
function App() {
  const Page = pages[screen.value], person = who(), last = useRef(person), tabs = Object.keys(pages), front = useEnter(screen.value, (a, b) => tabs.indexOf(b) - tabs.indexOf(a), 26)
  // History does this itself while it is open. A category opened for someone on purpose stays.
  useEffect(() => { if (last.current !== person && screen.value !== 'History') filter.value = tidy(filter.value, store, person); last.current = person }, [person])
  useEffect(() => { filter.value = existing(filter.value, store) }, [store.revision.value])
  return <>
    {/* Not `inert` while the add page is open: Chrome sometimes leaves what has moved in here switched off afterwards, and then no tap
        works. That page covers all of this, so only the keyboard of a computer has to be kept out. */}
    <div class="fill" style={{ isolation: 'isolate' }} aria-hidden={!!entry.value} onFocusCapture={e => { if (entry.value) (e.target as HTMLElement).blur() }}><Glow /><div ref={front} class="fill"><Page /></div><TabBar /></div>
    <EntryHost /><MonthReview /><Sheets /><OpenDropdown /><Ask /><IslandNotice />
  </>
}

const began = performance.now(), away = awayFor()
// Should the phone not answer at all, it starts again by itself, but only once. After that there is a button to do it.
const again = 'kosh.again', stuck = setTimeout(() => { try { if (sessionStorage.getItem(again)) return; sessionStorage.setItem(again, '1'); location.reload() } catch { /* The button is there. */ } }, 6_500)
startPhone()
const first = demo === null ? undefined : (await import('./demo.ts')).demoData(Number(demo) || 6)
await store.load(first && (() => first))
const read = performance.now()
clearTimeout(stuck)
try { sessionStorage.removeItem(again) } catch { /* Nothing was kept. */ }
// Never without its looks: not every browser waits for them by itself.
const looks = document.querySelector<HTMLLinkElement>('link[rel=stylesheet]')
if (looks && !looks.sheet) await new Promise(ok => { looks.onload = looks.onerror = ok })
startAccount()
startReview()
render(<App />, document.getElementById('app')!)
// The app is ready, so nothing plays to its end: the picture is gone in a moment, and the app below it can already be used.
const wait = document.getElementById('wait')
if (wait) { wait.style.pointerEvents = 'none'; if (still() || document.hidden) wait.remove()
  // Also when the movement never ends, because the app was left at that moment.
  else { setTimeout(() => wait.remove(), 500); wait.animate({ opacity: [1, 0] }, { duration: 110, easing: 'linear', fill: 'forwards' }).finished.finally(() => wait.remove()) } }
// In the activity log, to see what was slow if it ever is. An iPhone can start the app while nobody looks: then nothing is drawn until you come back.
const page = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined, ms = Math.round, steps = `page ${ms(page?.responseEnd ?? 0)}, app ${ms(began)}, data ${ms(read - began)}${away}, screen ${innerWidth}x${innerHeight} of ${globalThis.screen.width}x${globalThis.screen.height}`
if (document.hidden) store.log('open', `Started in the background: ${steps}`)
else requestAnimationFrame(() => store.log('open', `Shown after ${ms(performance.now())} ms: ${steps}`))
prepareGlow([...new Set(store.active('categories').map(hexOf))])
