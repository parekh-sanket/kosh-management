import { useEnter } from './ui/flow.ts'
import { render } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { tidy } from './core/filter.ts'
import { demo, entry, filter, screen, store, who } from './ui/app.ts'
import { Ask, IslandNotice, OpenDropdown, Sheets } from './ui/overlays.tsx'
import { Glow } from './ui/parts.tsx'
import { startAccount } from './online/account.ts'
import { startPhone } from './ui/phone.ts'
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
  return <>
    <div class="fill" style={{ isolation: 'isolate' }} inert={!!entry.value}><Glow /><div ref={front} class="fill"><Page /></div><TabBar /></div>
    <EntryHost /><Sheets /><OpenDropdown /><Ask /><IslandNotice />
  </>
}

startPhone()
const first = demo === null ? undefined : (await import('./demo.ts')).demoData(Number(demo) || 6)
await store.load(first && (() => first))
startAccount()
render(<App />, document.getElementById('app')!)
prepareGlow([...new Set(store.active('categories').map(hexOf))])
