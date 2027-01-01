import { useEnter } from '../ui/flow.ts'
import { flushSync, memo } from 'preact/compat'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { addDays, addMonths, dayOf, dayTitle, daysBetween, inRange, monthOf, monthRange, MONTHS, sameDay, sameMonth, sameYear, startOfDay, yearRange, type Range } from '../core/dates.ts'
import { filterQuery, filterRange, filterTitle, isNarrowed, moved, newFilter, tidy, type Filter } from '../core/filter.ts'
import { hexOf, type Expense, type Lists, type Query } from '../core/model.ts'
import { money } from '../core/money.ts'
import type { Row } from '../core/table.ts'
import { useBack } from '../ui/back.ts'
import { across, askDelete, canRepeat, change, clears, edit, filter, originOf, repeat, show, store, who as shownPerson } from '../ui/app.ts'
import { DayRibbon } from '../charts/charts.tsx'
import { DateDropdown, Dropdown, menu, PersonPicker, pillStyle, PillWords } from '../ui/dropdown.tsx'
import { useHold } from '../ui/motion.ts'
import { closeSwiped, Swipe } from '../ui/move.tsx'
import { Amount, AppIcon, Button, categoryOptions, CategoryIcon, Chevron, ChipRow, cx, EmptyNote, fit, IconButton, InputField, Pill, Sign, StepButton, useTwice, type Option } from '../ui/parts.tsx'
import { sweep } from '../ui/sweep.ts'
import { surface } from '../ui/theme.ts'
import { ScrollPage } from '../ui/topbar.tsx'

const set = (more: Partial<Filter>) => { const next = { ...filter.value, ...more } as Record<string, unknown>; for (const key in next) if (next[key] === undefined) delete next[key]; filter.value = next as unknown as Filter }
const remove = (e: Expense) => change(e, () => askDelete(e, () => sweep(e.id, () => { store.delete(e) })))

/** Everything you spent. The whole page scrolls; only the top bar stays, and it shows the total once the big one has scrolled away. */
export function History() {
  const who = shownPerson(), f: Filter = { ...filter.value }, page = useRef<HTMLDivElement>(null), [searchOpen, setSearch] = useState(!!filter.value.text), field = useRef<HTMLInputElement>(null)
  if (who) f.person = who; else delete f.person
  // Searching finds expenses in the list. The total stays the total.
  const all = filterQuery(f, false), total = store.summary(all).paise, query = filterQuery(f)
  const last = useRef({ who, clear: clears.value })
  useEffect(() => {
    const old = last.current
    // Someone else's expenses start at the top, and so does a list with its filters cleared.
    if (old.who !== who) filter.value = tidy(filter.value, store, who)
    if (old.clear !== clears.value) setSearch(false)
    if (old.who !== who || old.clear !== clears.value) page.current!.scrollTop = 0
    last.current = { who, clear: clears.value }
  }, [who, clears.value])

  useBack('search', searchOpen ? () => { setSearch(false); set({ text: '', wholeNote: undefined }) } : undefined)
  const category = f.categoryID && store.name('categories', f.categoryID), payment = f.payment && store.name('payments', f.payment)
  // The chosen category and way to pay. While searching their buttons are not in sight, so the words say it: "Food, December".
  const picked = [category, payment].filter(Boolean).join(', '), place = [picked, f.when === 'all' ? '' : filterTitle(f)].filter(Boolean).join(', ')
  const everything = () => { filter.value = newFilter(); setSearch(false) }, twice = useTwice(everything), back = moved(f, -1), on = moved(f, 1), title = filterTitle(f)
  const list = useDays(query, page)
  // Another time comes in from its side, another choice from below. Not while searching, which changes with every letter.
  const shown = useEnter(JSON.stringify([f.when, f.from, f.to, f.person, f.categoryID, f.payment]), (a, b) => { const [w, x] = JSON.parse(a), [v, y] = JSON.parse(b); return w === v ? y - x : 0 })
  return <ScrollPage scroller={page} compact={{ title, amount: money(total) }} right={<PersonPicker value={who} onPick={show} all />}>
    <div class="col" style={{ padding: '0 16px 12px' }} onPointerDownCapture={e => { if (!(e.target as Element).closest('.swipe')) closeSwiped() }}>
      <div class="col" style={{ gap: 12, paddingBottom: 4 }}>
        <div class="col">
          <div class="row" style={{ gap: 4 }}><StepButton onClick={back && (() => set({ from: back.from }))} /><div class="grow" style={{ display: 'flex', justifyContent: 'center' }}><Period f={f} title={title} /></div><StepButton later onClick={on && (() => set({ from: on.from }))} /></div>
          {/* Double tap the total to see everything again. */}
          <button type="button" class="center" data-land onClick={twice}><Amount paise={total} size={46} max={across(350)} roll /></button>
        </div>
        {f.when === 'custom' && <div class="row" style={{ gap: 8 }}><DateDropdown date={f.from} person={who} onPick={from => set({ from })} style={{ flex: '1 1 0' }} /><span class="small m">to</span><DateDropdown date={f.to} person={who} onPick={to => set({ to })} style={{ flex: '1 1 0' }} /></div>}
        <Ribbon f={f} query={all} />
        {/* Removed categories and ways to pay stay in these lists while old expenses use them. */}
        <div class="row" style={{ gap: 8, minHeight: 52 }}>
          {searchOpen ? <div class="grow fade"><InputField sign="search" prompt={place ? `Search in ${place}` : 'Search notes'} value={f.text} onType={text => set({ text, wholeNote: undefined })} height={44} search input={field} /></div> : <>
            <div class="grow fade"><ChipRow options={[{ value: undefined, title: 'All' }, ...categoryOptions(store.categoryChoices(who))] as Option<string | undefined>[]} value={f.categoryID} onPick={categoryID => set({ categoryID })} reset={{ to: undefined }} fade /></div>
            <Dropdown options={[{ value: undefined, title: 'All ways to pay' }, ...store.data.payments.map(p => ({ value: p.id, title: p.name }))] as Option<string | undefined>[]} value={f.payment} onPick={payment => set({ payment })} reset={{ to: undefined }} clears={!!f.payment} name={payment ? `Paid by ${payment}` : 'Paid by'}
              class={payment ? 'pill on' : 'glass circle'} style={payment ? { ...pillStyle(44), maxWidth: 150 } : { width: 44, height: 44, flex: 'none' }} label={(name, open) => payment ? <PillWords title={name} open={open} active /> : <AppIcon name="creditcard" size={21} />} /></>}
          <IconButton name={searchOpen ? 'Close search' : 'Search'} sign={searchOpen ? 'close' : 'search'} onClick={() => {
            // Ready to type as soon as it is there. An iPhone only opens its keyboard during the tap itself.
            if (searchOpen) { setSearch(false); set({ text: '', wholeNote: undefined }) } else { flushSync(() => setSearch(true)); field.current?.focus({ preventScroll: true }) }
          }} />
        </div>
        {f.text && list.days.length > 0 && <div class="row" style={{ padding: '0 14px' }}><span class="m one grow">{place ? `Found in ${place}` : 'Found'}</span><span class="b">{money(store.summary(query).paise)}</span></div>}
      </div>
      <div ref={shown}>{!list.days.length && <div class="col" style={{ gap: 16, padding: '56px 0', alignItems: 'center' }}>
        <EmptyNote title={f.text ? 'No note found' : 'No spending here'} text={isNarrowed(f) ? `Nothing matches${(f.text ? place : picked) ? ` in ${f.text ? place : picked}` : ' that'}.` : `Nothing was added for ${title}.`} />
        {f.text && place ? <Pill height={48} class="b" style={{ padding: '0 20px' }} onClick={() => set({ categoryID: undefined, payment: undefined, when: 'all' })}>Search everywhere</Pill>
          // Stays on the same dates.
          : isNarrowed(f) && <Pill height={48} class="b" style={{ padding: '0 20px' }} onClick={() => { everything(); set({ when: f.when, from: f.from, to: f.to }) }}>Show everything</Pill>}
      </div>}
      {/* One day has its date and total in the header already. */}
      {list.days.map(d => <Day key={d.at} at={d.at} title={f.when === 'day' ? '' : dayTitle(d.at)} rows={d.rows} lists={store.data} category={!f.categoryID} person={!f.person} payment={!f.payment} />)}
      {list.more && <div ref={list.end} style={{ height: 1 }} />}</div>
    </div>
  </ScrollPage>
}

// MARK: What is shown

const jumps = { today: 'Today', month: 'This month', last: 'Last month', year: 'This year', all: 'All time', custom: 'Choose dates' }
type Jump = keyof typeof jumps
function jumpOf(f: Filter, now: number): Jump | undefined {
  switch (f.when) {
    case 'day': return sameDay(f.from, now) ? 'today' : undefined
    case 'month': return sameMonth(f.from, now) ? 'month' : sameMonth(f.from, addMonths(now, -1)) ? 'last' : undefined
    case 'year': return sameYear(f.from, now) ? 'year' : undefined
    default: return f.when
  }
}
function go(to: Jump | 'clear', f: Filter) {
  const now = Date.now(), shown = filterRange(f)
  switch (to) {
    // Goes from a day to its month, and from anything else to this month.
    case 'clear': return set(f.when === 'day' ? { when: 'month' } : { when: 'month', from: now })
    case 'today': return set({ when: 'day', from: now })
    case 'month': return set({ when: 'month', from: now })
    case 'last': return set({ when: 'month', from: addMonths(now, -1) })
    case 'year': case 'all': return set({ when: to, from: now })
    // Starts from the dates that were on screen.
    case 'custom': return set({ when: 'custom', from: shown?.from ?? startOfDay(now), to: Math.min(shown ? shown.to - 1 : now, now) })
  }
}
/** The name of what is shown. Tap it to jump somewhere else. A chosen day is a filter, and looks like the others. */
const Period = ({ f, title }: { f: Filter; title: string }) => {
  const day = f.when === 'day'
  return <Dropdown<Jump | 'clear' | undefined> options={(Object.keys(jumps) as Jump[]).map(j => ({ value: j, title: jumps[j] }))} value={jumpOf(f, Date.now())} onPick={to => { if (to) go(to, f) }} reset={{ to: 'clear' }} clears={day} name={`Showing ${title}`}
    class={cx('pill heading b', day && 'on')} style={{ gap: 6, minHeight: 40, padding: '0 15px', whiteSpace: 'nowrap' }} label={(_, open) => <><span style={{ fontSize: fit(title, 17, 200) }}>{title}</span>{day ? <Sign name="close" size={11} weight={2} /> : <Chevron open={open} />}</>} />
}
/** Days of the month, or months of the year. Longer or custom periods have none. */
function Ribbon({ f, query }: { f: Filter; query: Query }) {
  const now = Date.now(), { range: _, ...q } = query, passed = (r: Range, count: number) => inRange(r, now) ? count + 1 : Infinity
  if (f.when === 'month' || f.when === 'day') {
    const month = monthRange(f.from), values = store.bars(q, month, 'day'), day = f.when === 'day' ? dayOf(f.from) - 1 : undefined
    return <DayRibbon values={values} selected={day} end={Math.min(passed(month, daysBetween(month.from, now)), values.length)} label={i => i % 7 === 0 || i === day ? String(i + 1) : ''} onPick={i => set(i === undefined ? { when: 'month', from: month.from } : { when: 'day', from: addDays(month.from, i) })} />
  }
  if (f.when !== 'year') return null
  const year = yearRange(f.from), values = store.bars(q, year, 'month')
  return <DayRibbon values={values} end={Math.min(passed(year, monthOf(now)), 12)} label={i => MONTHS[i]![0]!} onPick={i => { if (i !== undefined) set({ when: 'month', from: addMonths(year.from, i) }) }} />
}

// MARK: The list

const pageSize = 60
/** The days to show, a page at a time. A day is always loaded whole, so its total is right. After an edit as much is shown as before, so your place is kept. */
function useDays(query: Query, scroller: { current: HTMLDivElement | null }) {
  const key = JSON.stringify(query), asked = useRef({ key, count: pageSize }), [, again] = useState(0), end = useRef<HTMLDivElement>(null)
  if (asked.current.key !== key) asked.current = { key, count: pageSize }
  const count = asked.current.count, revision = store.revision.value
  const found = useMemo(() => {
    const rows = store.table.page(query, undefined, count), more = rows.length === count, last = rows.at(-1)
    if (more && last) { const day = startOfDay(last.date); rows.push(...store.table.page({ ...query, range: { from: Math.max(day, query.range?.from ?? day), to: last.date + 1 } }, last, Infinity)) }
    const days: { at: number; rows: Row[] }[] = []
    let day: Range = { from: 0, to: 0 }
    for (const r of rows) {
      if (!days.length || !inRange(day, r.date)) { const at = startOfDay(r.date); day = { from: at, to: addDays(at, 1) }; days.push({ at, rows: [] }) }
      days.at(-1)!.rows.push(r)
    }
    return { days, more, loaded: rows.length }
  }, [key, count, revision])
  useLayoutEffect(() => {
    if (!found.more) return
    // The next page loads before you reach the end.
    const watch = new IntersectionObserver(seen => { if (seen.some(s => s.isIntersecting)) { asked.current.count = found.loaded + pageSize; again(n => n + 1) } }, { root: scroller.current, rootMargin: '1500px 0px' })
    watch.observe(end.current!)
    return () => watch.disconnect()
  }, [found])
  return { ...found, end }
}

interface DayProps { at: number; title: string; rows: Row[]; lists: Lists; category: boolean; person: boolean; payment: boolean }
/** The expenses of a day form one card. The phone skips the ones out of sight, so years of them stay as quick as a week. */
const Day = memo(({ at, title, rows, category, person, payment }: DayProps) =>
  <div class="day" data-key={`day-${at}`} style={{ containIntrinsicSize: `auto ${(title ? 44 : 4) + rows.length * 64}px` }}>
    {title ? <div class="row b" style={{ padding: '18px 14px 8px', height: 44 }}><span class="grow">{title}</span><span class="m">{money(rows.reduce((s, r) => s + r.paise, 0))}</span></div> : <div style={{ height: 4 }} />}
    <div class="inner card rim" data-grow style={{ overflow: 'hidden' }}>{rows.map((r, i) => <Line key={r.id} e={r} last={i === rows.length - 1} category={category} person={person} payment={payment} />)}</div>
  </div>, (a, b) => a.title === b.title && a.lists === b.lists && a.category === b.category && a.person === b.person && a.payment === b.payment && a.rows.length === b.rows.length && a.rows.every((r, i) => r === b.rows[i]))

function Line({ e, last, category: showCategory, person, payment }: { e: Row; last: boolean; category: boolean; person: boolean; payment: boolean }) {
  const category = store.category(e.categoryID), name = category?.name ?? 'Unknown'
  // Only what the page does not already say.
  const details = [e.note && showCategory ? name : '', person ? store.name('people', e.person) : '', payment ? store.name('payments', e.payment) : ''].filter(Boolean).join(', ')
  const actions = () => [...(canRepeat(e) ? [{ name: 'Again', sign: 'again', run: () => repeat(e) }] : []), { name: 'Edit', sign: 'compose', run: () => edit(e) }, { name: 'Delete', sign: 'trash', red: true, run: () => remove(e) }], hold = useHold(500, el => menu(el, actions()))
  return <Swipe id={e.id} actions={actions}><Button class="row" style={{ width: '100%', gap: 12, padding: '0 16px 0 12px', height: 64 }} {...hold} onClick={(ev: MouseEvent) => edit(e, originOf(ev.currentTarget as Element, surface(hexOf(category)), 20))}>
    <CategoryIcon category={category} size={42} />
    <span class="col grow" style={{ gap: 3 }}><span class="b one">{e.note || name}</span>{details && <span class="small m one">{details}</span>}</span>
    <span class="b" style={{ whiteSpace: 'nowrap' }}>{money(e.paise)}</span>
  </Button>{!last && <span class="line" style={{ position: 'absolute', left: 66, right: 0, bottom: 0 }} />}</Swipe>
}
