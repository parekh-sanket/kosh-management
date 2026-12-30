import { useEnter } from './flow.ts'
import type { ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { addDays, addMonths, dayOf, daysInMonth, firstWeekday, monthName, monthRange, monthYear, movedTo, MONTHS, sameDay, shortDayTitle, startOfDay, WEEKDAYS, weekdayOf, year, yearRange } from '../core/dates.ts'
import { money, shortMoney } from '../core/money.ts'
import type { Query } from '../core/model.ts'
import { across, boxOf, calm, closePanel, panel, store, twice as gap } from './app.ts'
import { moves, still, swallowTap, useHold } from './motion.ts'
import { BadgeIcon, Button, ChoiceIcon, Chevron, cx, peopleOptions, Sign, StepButton, Tick, type Option } from './parts.tsx'

// The app's one drop-down. `Dropdown` picks from a list, `DateDropdown` picks a day, `MonthDropdown` a month, and
// `DropdownButton` underneath opens a glass panel with anything in it.

export function DropdownButton({ label, width, twice, draw, class: c, style, name }: {
  /** Receives whether the panel is open. */
  label: (open: boolean) => ComponentChildren; width: number; twice?: (() => void) | undefined
  draw: (close: () => void) => ComponentChildren; class?: string; style?: object; name?: string
}) {
  const id = useId(), last = useRef(-gap)
  return <Button {...(name ? { label: name } : {})} aria-haspopup="menu" aria-expanded={panel.value?.id === id} class={c ?? ''} style={style as never} onClick={(e: MouseEvent) => {
    const now = performance.now(), again = twice && now - last.current < gap
    last.current = now
    // Two very quick taps can both land here, before the panel is drawn.
    if (again) { closePanel(); twice() } else panel.value = { id, box: boxOf(e.currentTarget as Element), width, draw, twice, opened: now }
  }}>{label(panel.value?.id === id)}</Button>
}

/** Pictures with the name below for many choices, or a list. */
export function Options<T>({ options, value, onPick, tiles, extra }: { options: Option<T>[]; value: T; onPick: (v: T) => void; tiles?: boolean; extra?: ComponentChildren }) {
  const pick = (v: T) => { closePanel(); calm(); onPick(v) }
  return tiles ? <div class="grid3" style={{ gap: 6 }}>{extra}
    {options.map(o => <PanelTile key={String(o.value)} name={o.title} on={o.value === value} icon={<BadgeIcon badge={o.badge} size={42} />} onClick={() => pick(o.value)} />)}
  </div> : <div class="col" style={{ gap: 4 }}>
    {options.map(o => <Button key={String(o.value)} aria-pressed={o.value === value} class={cx('row b tile', o.value === value && 'lit')} style={{ gap: 10, minHeight: 50, padding: `0 14px 0 ${o.badge ? 9 : 16}px` }} onClick={() => pick(o.value)}>
      <BadgeIcon badge={o.badge} size={32} /><span class="one grow">{o.title}</span>{o.value === value && <Tick size={15} />}</Button>)}
  </div>
}
export const PanelTile = ({ name, on, icon, onClick }: { name: string; on?: boolean; icon: ComponentChildren; onClick: () => void }) =>
  <Button aria-pressed={!!on} class={cx('col tile', on && 'lit')} style={{ gap: 6, alignItems: 'center', justifyContent: 'center', minHeight: 84, padding: '0 6px' }} onClick={onClick}>{icon}<span class="small one" style={{ maxWidth: '100%' }}>{name}</span></Button>

export function Dropdown<T>({ options, value, onPick, tiles, extra, reset, clears, label, class: c, style, name }: {
  options: Option<T>[]; value: T; onPick: (v: T) => void; tiles?: boolean
  /** A picture of its own before the others, like one to add something. */
  extra?: ComponentChildren
  /** The choice that means no filter. A double tap goes back to it. */
  reset?: { to: T }
  /** Also puts a clear button on the right end, where a filled pill shows its cross. */
  clears?: boolean
  label: (title: string, open: boolean) => ComponentChildren; class?: string; style?: object; name?: string
}) {
  const clear = reset && (() => onPick(reset.to)), title = options.find(o => o.value === value)?.title ?? 'Choose'
  const button = <DropdownButton label={open => label(title, open)} width={tiles ? 332 : 226} twice={clear} draw={() => <Options options={options} value={value} onPick={onPick} {...(tiles ? { tiles } : {})} extra={extra} />} {...(c ? { class: c } : {})} {...(style ? { style } : {})} {...(name ? { name } : {})} />
  return clears ? <span style={{ position: 'relative', display: 'block', flex: 'none' }}>{button}<button type="button" aria-label="Clear filter" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 44 }} onClick={clear} /></span> : button
}

/** What is on a pill that opens something: its words and an arrow, or a cross when it is a filter. */
export const PillWords = ({ title, open, active }: { title: string; open: boolean; active?: boolean }) =>
  <><span class="small one" style={{ flex: '0 1 auto' }}>{title}</span>{active ? <Sign name="close" size={11} weight={2} /> : <Chevron open={open} />}</>
export const pillStyle = (height: number, wide?: boolean) => ({ minHeight: height, gap: 6, padding: '0 15px', justifyContent: wide ? 'space-between' : 'center' })

/** How far apart the choices lie on the wheel: as high as the button, so only one is seen. */
const apart = 44
/** Swiping up on it goes to the next choice, swiping down to the one before, and after the last comes the first. A tap still opens the list. */
function Flick<T>({ options, value, onPick, children }: { options: Option<T>[]; value: T; onPick: (v: T) => void; children: ComponentChildren }) {
  const box = useRef<HTMLSpanElement>(null), at = useRef({ id: -1, x: 0, y: 0, dy: 0, moved: false, since: 0 }), came = useRef<number>(undefined), last = useRef(value)
  const words = () => box.current!.querySelector<HTMLElement>('.flick')!
  // It is under the finger already, and goes the rest of the way from there.
  useLayoutEffect(() => {
    if (last.current === value) return
    last.current = value
    const from = came.current; came.current = undefined
    if (from !== undefined && !still()) words().animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], moves(220, .15))
  }, [value])
  const along = (dy: number) => apart * Math.tanh(dy / 40), back = () => { const el = words(), { transform } = el.style; el.style.transform = ''; if (transform && !still()) el.animate([{ transform }, { transform: 'none' }], moves(200)) }
  return <span ref={box} style={{ display: 'block', flex: 'none', touchAction: 'none' }} onTouchStart={e => e.stopPropagation()}
    // What is around it, like the page that is pulled down to close it, gets none of this.
    onPointerDown={e => { e.stopPropagation(); if (e.button || !e.isPrimary) return; at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dy: 0, moved: false, since: performance.now() } }}
    onPointerMove={e => {
      const a = at.current
      if (e.pointerId !== a.id) return
      a.dy = e.clientY - a.y
      if (!a.moved) { if (Math.abs(a.dy) < 8 || Math.abs(a.dy) < Math.abs(e.clientX - a.x)) return; a.moved = true; closePanel(); e.currentTarget.setPointerCapture(a.id) }
      // Goes along with the finger, but never out of its button.
      words().style.transform = `translateY(${along(a.dy)}px)`
    }}
    onPointerUp={e => {
      e.stopPropagation()
      const a = at.current
      if (e.pointerId !== a.id) return
      a.id = -1
      if (!a.moved) return
      swallowTap(); back()
      a.dy = e.clientY - a.y
      if (Math.abs(a.dy) < 20 && Math.abs(a.dy) / Math.max(performance.now() - a.since, 1) < .25 || Math.abs(a.dy) < 10) return
      const way = a.dy < 0 ? 1 : -1, next = options[(options.findIndex(o => o.value === value) + way + options.length) % options.length]!
      came.current = along(a.dy) + way * apart; onPick(next.value)
      // Not taken, as when something is asked first: then nothing comes in later either.
      setTimeout(() => { came.current = undefined }, 60)
    }}
    onPointerCancel={() => { at.current.id = -1; if (at.current.moved) back() }}>{children}</span>
}

/** The same pill at the top right of every page. */
export function PersonPicker({ value, onPick, all, keeping, compact }: { value: string | undefined; onPick: (id: string | undefined) => void; all?: boolean; keeping?: string; compact?: boolean }) {
  const people = store.active('people', keeping)
  if (people.length < 2) return null
  const options = peopleOptions(people, all), at = options.findIndex(o => o.value === value)
  const inside = (id: string | undefined, name: string) => <><ChoiceIcon choice={people.find(p => p.id === id)} size={30} />{!compact && <span class="b one" style={{ maxWidth: Math.max(62, across(110)) }}>{name}</span>}</>
  // The one before lies above it and the next one below, out of sight until it is swiped.
  const beside = (way: number) => { const o = options.at((at + way) % options.length)!; return <span class="row" aria-hidden="true" style={{ position: 'absolute', left: 0, top: way * apart, bottom: -way * apart, gap: 8, whiteSpace: 'nowrap' }}>{inside(o.value, o.title)}</span> }
  return <Flick options={options} value={value} onPick={onPick}><Dropdown options={options} value={value} onPick={onPick} reset={{ to: store.usable('people') }} name={`Person: ${value ? store.name('people', value) : 'All'}`}
    class="frost pill" style={{ height: 44, padding: '0 15px 0 7px', flex: 'none', overflow: 'hidden' }}
    label={(name, open) => <span class="flick row" style={{ gap: 8, position: 'relative' }}>{beside(-1)}{inside(value, name)}{beside(1)}<Chevron open={open} /></span>} /></Flick>
}

// MARK: Days and months

/** A month laid out in weeks. With `week` every month is equally tall, so nothing moves when the month changes. */
export function MonthGrid({ month, week, cell }: { month: number; week?: number; cell: (at: number, day: number) => ComponentChildren }) {
  const start = monthRange(month).from, blanks = (weekdayOf(start) - firstWeekday + 7) % 7, count = daysInMonth(start), all = week ? 42 : Math.ceil((blanks + count) / 7) * 7
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
    {WEEKDAYS.map((_, i) => <span key={i} class="caption m center">{WEEKDAYS[(i + firstWeekday) % 7]![0]}</span>)}
    {Array.from({ length: all }, (_, i) => { const day = i - blanks; return day < 0 || day >= count ? <span key={`e${i}`} style={{ height: week ?? 1 }} /> : cell(addDays(start, day), day + 1) })}
  </div>
}
/** Picks a day up to today, or with `after` any day from that one on. A dot marks the days on which this person, or anyone, spent something. */
export function CalendarPicker({ date, person, onPick, after }: { date: number; person: string | undefined; onPick: (at: number) => void; after?: number | undefined }) {
  const [month, setMonth] = useState(monthRange(date).from), now = Date.now(), latest = after === undefined && month === monthRange(now).from, days = useEnter(month, (a, b) => b - a)
  const spent = store.bars(person ? { person } : {}, monthRange(month), 'day')
  const step = (sign: string, name: string, by: number, off = false) => <Button label={name} disabled={off} class="circle" style={{ width: 44, height: 44, opacity: off ? .25 : 1 }} onClick={() => setMonth(addMonths(month, by))}><Sign name={sign} size={15} weight={2} /></Button>
  return <div class="col" style={{ gap: 10, padding: 4 }}>
    <div class="row"><span class="b grow" style={{ paddingLeft: 8 }}>{monthYear(month)}</span>{step('left', 'Previous month', -1)}{step('right', 'Next month', 1, latest)}</div>
    <div ref={days}><MonthGrid month={month} week={42} cell={(at, day) => {
      const on = sameDay(at, date), today = sameDay(at, now), future = after === undefined ? at > now : at < after
      return <Button key={day} disabled={future} aria-pressed={on} class="small b center" style={{ height: 42, borderRadius: 14, position: 'relative', color: on ? 'var(--background)' : future ? 'color-mix(in srgb, var(--muted) 45%, transparent)' : 'var(--ink)', background: on ? 'var(--ink)' : future ? 'none' : 'color-mix(in srgb, var(--ink) 5%, transparent)', boxShadow: today && !on ? 'inset 0 0 0 2px var(--ink)' : 'none' }} onClick={() => onPick(after === undefined ? movedTo(date, at) : at)}>
        {day}{spent[day - 1]! > 0 && <span style={{ position: 'absolute', bottom: 5, left: '50%', marginLeft: -2, width: 4, height: 4, borderRadius: 2, background: 'currentColor' }} />}
      </Button>
    }} /></div>
  </div>
}
export const DateDropdown = ({ date, person, onPick, height = 44, style, after, title, name }: { date: number; person: string | undefined; onPick: (at: number) => void; height?: number; style?: object; after?: number; title?: string; name?: string }) =>
  <DropdownButton width={320} {...(name ? { name } : {})} class="glass pill" style={{ ...pillStyle(height, true), ...style }} label={open => <PillWords title={title ?? shortDayTitle(date)} open={open} />} draw={close => <CalendarPicker after={after} date={date} person={person} onPick={at => { onPick(at); close() }} />} />

/** What the month picker needs to know, for a chart where the month can be changed. */
export interface MonthChoice { person: string | undefined; categoryID: string | undefined; off?: number; selected: number | undefined; pick: (month: number) => void }
/** Picks any month of any year since your first expense. Each shows what was spent in it. */
function MonthPicker({ choice: c, close }: { choice: MonthChoice; close: () => void }) {
  const now = Date.now(), first = monthRange(store.firstDate ?? now).from, [shown, setShown] = useState(year(c.selected ?? c.off ?? now))
  const months = useEnter(shown, (a, b) => b - a), january = new Date(shown, 0, 1).getTime(), q: Query = { ...(c.person ? { person: c.person } : {}), ...(c.categoryID ? { categoryID: c.categoryID } : {}) }, spent = store.bars(q, yearRange(january), 'month')
  return <div class="col" style={{ gap: 8, padding: 4 }}>
    <div class="row"><StepButton onClick={shown > year(first) ? () => setShown(shown - 1) : undefined} /><span class="b center grow">{shown}</span><StepButton later onClick={shown < year(now) ? () => setShown(shown + 1) : undefined} /></div>
    <div ref={months} class="grid3" style={{ gap: 6 }}>{MONTHS.map((name, i) => {
      const start = addMonths(january, i), used = start >= first && start <= now, usable = used && start !== c.off
      return <Button key={i} disabled={!usable} label={`${name} ${shown}, ${used ? money(spent[i]!) : 'no data'}`} aria-pressed={start === c.selected} class={cx('inner tile col', start === c.selected && 'lit')} style={{ alignItems: 'center', justifyContent: 'center', gap: 1, height: 50, opacity: usable ? 1 : .35 }} onClick={() => { close(); c.pick(start) }}>
        <span class="small b">{name.slice(0, 3)}</span><span class="caption m">{used ? shortMoney(spent[i]!) : 'No data'}</span></Button>
    })}</div>
  </div>
}
export const MonthDropdown = ({ choice, label, style, class: c }: { choice: MonthChoice; label: (open: boolean) => ComponentChildren; style?: object; class?: string }) =>
  <DropdownButton width={300} label={label} {...(style ? { style } : {})} {...(c ? { class: c } : {})} draw={close => <MonthPicker choice={choice} close={close} />} />
/** Hold anywhere on something to change its month. */
export function useHoldForMonth(choice: MonthChoice) {
  return useHold(500, el => {
    const box = boxOf(el)
    // Under the title of the card, which may be scrolled partly out of sight.
    panel.value = { id: 'hold', box: { x: box.x + box.width / 2 - 60, y: Math.max(box.y, 120), width: 120, height: 44 }, width: 300, opened: performance.now(), draw: close => <MonthPicker choice={choice} close={close} /> }
  })
}
export { monthName, startOfDay, dayOf }

/** A small menu beside something that was held. */
export function menu(el: Element, actions: { name: string; sign: string; red?: boolean; run: () => void }[]) {
  const box = boxOf(el)
  panel.value = { id: 'menu', box: { ...box, x: box.x + box.width / 2 - 30, width: 60, y: Math.max(box.y, 60) }, width: 210, opened: performance.now(), draw: close => <div class="col" style={{ gap: 4 }}>
    {actions.map(a => <Button key={a.name} class={cx('row b tile', a.red && 'red')} style={{ minHeight: 48, padding: '0 16px', gap: 12 }} onClick={() => { close(); a.run() }}><Sign name={a.sign} size={17} />{a.name}</Button>)}</div> }
}
