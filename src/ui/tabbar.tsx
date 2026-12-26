import { useRef } from 'preact/hooks'
import { newFilter } from '../core/filter.ts'
import { budgetsFor, sharedWarnings, warning } from '../core/insights.ts'
import { add, clears, filter, firstPerson, originOf, screen, settings, someone, store, tell, twice, who, type Screen } from './app.ts'
import { AppIcon, Button, cx, Sign, useSlider } from './parts.tsx'
import { see } from './theme.ts'

const tabs: [Screen, string][] = [['Home', 'home'], ['Overview', 'overview'], ['Budgets', 'budget'], ['History', 'history']]

/** Pages in the glass bar; the one action, adding, is its own button under the right thumb. */
export function TabBar() {
  const row = useRef<HTMLDivElement>(null), last = useRef(0), came = useRef(-twice), now = Date.now(), alerts = budgetsFor(store, who()).filter(b => warning(store, b, settings.warnAt.value, now)).length + sharedWarnings(store, who(), settings.warnAt.value, now).length
  useSlider(row, screen.value)
  const tap = (tab: Screen) => {
    const at = performance.now(), again = at - last.current < twice
    last.current = at
    if (tab !== screen.value) { screen.value = tab; came.current = performance.now(); return }
    // The second half of a double tap that switched to it.
    if (performance.now() - came.current < twice) return
    // Tapping the open tab drops every filter. A second quick tap also goes back to the first person.
    clears.value++; filter.value = newFilter()
    if (again) firstPerson()
  }
  return <div class="row tabbar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, gap: 8, padding: '8px 16px calc(8px + var(--bottom))' }}>
    <div class="frost pill grow" style={{ height: 60, padding: 5 }}><div ref={row} class="row" style={{ position: 'relative', width: '100%' }}>
      <span class="slider on" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99 }} />
      {tabs.map(([tab, icon]) => { const on = tab === screen.value, warn = tab === 'Budgets' && alerts > 0; return <button key={tab} type="button" aria-pressed={on} aria-label={warn ? `${tab}, ${alerts} budget ${alerts === 1 ? 'warning' : 'warnings'}` : tab} class="pill small b" onClick={() => tap(tab)}
        style={{ position: 'relative', gap: 7, height: 50, flex: on ? 'none' : '1 1 0', padding: on ? '0 16px' : 0, color: on ? 'var(--background)' : 'var(--ink)', ...(on ? { '--line': 'var(--background)' } : {}) } as never}>
        <span style={{ position: 'relative' }}><AppIcon name={icon} size={23} glow={see(on ? 'var(--background)' : 'var(--ink)', .35)} />{warn && !on && <span style={{ position: 'absolute', right: -3, top: -2, width: 9, height: 9, borderRadius: 5, background: 'var(--over)' }} />}</span>
        {on && <span class="fade">{tab}</span>}</button> })}
    </div></div>
    <Button label="Add expense" class={cx('plus circle on')} style={{ width: 60, height: 60, flex: 'none', boxShadow: '0 4px 10px rgb(0 0 0 / .18)' }} onClick={(e: MouseEvent) => {
      const person = someone(), category = store.quickCategory(person)
      if (category) add(category, person, { origin: originOf(e.currentTarget as Element, 'var(--ink)', 30) }); else tell('Please check', `${store.name('people', person)} has no categories yet. Add one on Home first.`)
    }}><Sign name="plus" size={24} weight={2.4} /></Button>
  </div>
}
