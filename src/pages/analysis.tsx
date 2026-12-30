import { useRef, useState } from 'preact/hooks'
import { addDays, addMonths, daysInMonth, firstWeekday, monthName, monthRange, monthYear, shortMonthName, WEEKDAYS } from '../core/dates.ts'
import { newFilter } from '../core/filter.ts'
import { comparison, insights, isWhole, paceOf, type Against, type Comparison, type Delta, type MonthSum } from '../core/insights.ts'
import { hexOf } from '../core/model.ts'
import { money, rounded, shortMoney, whole } from '../core/money.ts'
import { across, panel, showExpenses, store, wide } from '../ui/app.ts'
import { MonthBars, TrendCard, Tube } from '../charts/charts.tsx'
import { MonthDropdown, useHoldForMonth, type MonthChoice } from '../ui/dropdown.tsx'
import { Pour } from '../ui/liquid.tsx'
import { BadgeIcon, Button, Card, categoryOptions, CategoryIcon, Chevron, ChipRow, cx, fit, Glow, hexOfChoice, peopleOptions, Scroll, SheetBar, ShowAll, Sign, type Badge, type Option } from '../ui/parts.tsx'
import { colour, ink } from '../ui/theme.ts'
import { asked, MonthSteps } from './overview.tsx'

interface Look { name: string; badge?: Badge; color: string }

/** One month held next to last month, an average, or any month you pick: what cost more, what cost less, who, on which days and for what. */
export function Analysis({ person: firstPerson, categoryID: firstCategory, month: firstMonth, close }: { person: string | undefined; categoryID: string | undefined; month: number; close: () => void }) {
  const [person, setPerson] = useState(firstPerson), [wanted, setCategory] = useState(firstCategory), [month, setMonth] = useState(monthRange(firstMonth).from), [against, setAgainst] = useState<Against>({ kind: 'last' }), page = useRef<HTMLDivElement>(null)
  const now = Date.now(), current = monthRange(now).from, running = month === current, moved = (by: number) => addMonths(month, by)
  // Someone else may never have used this category.
  const categoryID = wanted && store.categoryChoices(person).some(c => c.id === wanted) ? wanted : undefined, otherMonth = against.kind === 'last' ? moved(-1) : against.kind === 'month' ? against.month : undefined
  const show = (at: number) => { setMonth(at); if (against.kind === 'month' && against.month === at) setAgainst({ kind: 'last' }) }
  const shownMonth: MonthChoice = { person, categoryID, selected: month, pick: show }, comparedMonth: MonthChoice = { person, categoryID, off: month, selected: otherMonth, pick: at => setAgainst({ kind: 'month', month: at }) }
  const r = comparison(store, month, against, person, categoryID, now), months = insights(store, month, person, categoryID, now).months, q = asked(person, categoryID)
  const open = (when: 'day' | 'month', from: number, text = '') => showExpenses(newFilter({ when, from, ...q, text, wholeNote: !!text }))
  const toTop = () => page.current?.scrollTo({ top: 0, behavior: 'smooth' })
  // "November", or "average of 3 months". With less history it says how many months there really are.
  const other = against.kind === 'last' || against.kind === 'average' && r.months === 1 ? monthName(moved(-1)) : against.kind === 'average' ? r.months ? `average of ${r.months} months` : 'Average' : monthName(against.month)
  const names: [string, string] = [shortMonthName(month), r.months > 1 ? 'Average' : shortMonthName(otherMonth ?? moved(-1))]
  const look = (id: string): Look => { const c = store.category(id); return { name: c?.name ?? 'Unknown', ...(c ? { badge: { category: c } } : {}), color: colour(hexOf(c)) } }
  const someone = (id: string): Look => ({ name: store.name('people', id), badge: { person: store.item('people', id) }, color: colour(hexOfChoice(id)) })
  const option = (title: string, value: Against) => { const on = JSON.stringify(value) === JSON.stringify(against); return <Button key={title} aria-pressed={on} class={cx('inner pill small b', on && 'lit')} style={{ flex: '1 1 0', minWidth: 0, height: 42, padding: '0 6px', whiteSpace: 'nowrap', fontSize: fit(title, 13.5, (wide.value - 80) / 3) }} onClick={() => setAgainst(value)}>{title}</Button> }
  const people = store.active('people', person)
  return <><Glow /><Scroll scroller={page as never} top={<SheetBar title="Analysis" close={close} />}>
    <div class="col" style={{ gap: 14, padding: '0 16px calc(24px + var(--bottom))' }}>
      <div class="col" style={{ gap: 8 }}>
        {people.length > 1 && <ChipRow options={peopleOptions(people, true)} value={person} onPick={setPerson} />}
        <ChipRow options={[{ value: undefined, title: 'All categories' }, ...categoryOptions(store.categoryChoices(person))] as Option<string | undefined>[]} value={categoryID} onPick={setCategory} reset={{ to: undefined }} />
      </div>
      <div class="col" style={{ gap: 8 }}>
        <MonthSteps start={month} choice={shownMonth} onShow={show} />
        <div class="row" style={{ gap: 8, justifyContent: 'center' }}><span class="small m">compared with</span>
          <MonthDropdown choice={comparedMonth} class="glass pill small b" style={{ gap: 6, height: 40, padding: '0 14px' }} label={isOpen => <>{otherMonth ? monthYear(otherMonth) : 'Pick a month'}<Chevron open={isOpen} /></>} /></div>
        <div class="row" style={{ gap: 6 }}>{option(running ? 'Last month' : monthName(moved(-1)), { kind: 'last' })}{option('3-month average', { kind: 'average', count: 3 })}{option('6-month average', { kind: 'average', count: 6 })}</div>
      </div>
      <Verdict r={r} other={other} month={month} otherMonth={otherMonth} color={categoryID ? look(categoryID).color : colour(0xC5B4FF)} shown={shownMonth} compared={comparedMonth} open={() => open('month', month)} />
      <TrendCard days={r.days} before={r.usualDays} count={daysInMonth(month)} projected={running ? paceOf(store, 0, monthRange(month), q, now).projected : r.days.reduce((a, b) => a + b, 0)} past={running ? undefined : month}
        other={r.months > 1 ? `Average of ${r.months} months` : otherMonth ? monthName(otherMonth) : other} choice={comparedMonth} pour="" open={day => open('day', addDays(month, day - 1))} />
      {!categoryID && r.months > 0 && <>
        <ChangeCard title="Spent more on" changes={r.categories.filter(c => c.more >= 100)} names={names} look={look} onPick={id => { setCategory(id); toTop() }} />
        <ChangeCard title="Spent less on" changes={r.categories.filter(c => c.more <= -100)} names={names} look={look} onPick={id => { setCategory(id); toTop() }} /></>}
      {!person && r.months > 0 && <ChangeCard title="Who changed the most" changes={r.people.filter(c => Math.abs(c.more) >= 100)} names={names} look={someone} onPick={id => { setPerson(id); toTop() }} />}
      <Every months={months} current={current} selected={month} shown={shownMonth} onPick={show} />
      <Week key={month} r={r} month={month} />
      <NotesCard month={month} person={person} categoryID={categoryID} open={note => open('month', month, note)} />
    </div>
  </Scroll></>
}

function Verdict({ r, other, month, otherMonth, color, shown, compared, open }: { r: Comparison; other: string; month: number; otherMonth: number | undefined; color: string; shown: MonthChoice; compared: MonthChoice; open: () => void }) {
  const most = Math.max(r.now, r.before, 1), same = Math.abs(r.more) < 100, average = r.months > 1, hold = useHoldForMonth(shown), the = average ? 'the ' : ''
  const title = !r.months ? 'Nothing to compare with' : same ? `The same as ${the}${other}` : `${whole(Math.abs(rounded(r.now) - rounded(r.before)))} ${r.more > 0 ? 'more' : 'less'}`
  const detail = !r.months ? otherMonth ? 'You had no expenses saved in that month' : `You had no expenses saved before ${monthName(month)}` : [same ? '' : `than ${the}${other}`, r.upTo === 1 ? 'Only the first day of both' : r.upTo ? `Both counted from day 1 to ${r.upTo}` : ''].filter(Boolean).join('. ')
  const glass = (title: string, paise: number, color: string) => <>
    {/* The fuller one is always full, so the difference is easy to see. */}
    <Pour h={138} level={paise / most * .94} color={color} pour="" ms={700} />
    <span class="col" style={{ position: 'relative', height: '100%', padding: 14, gap: 1, whiteSpace: 'nowrap' }}><span class="small soft s75" style={{ fontSize: fit(title, 13.5, 145) }}>{title}</span><span class="title b" style={{ fontSize: fit(whole(paise), 22, 140) }}>{whole(paise)}</span></span></>
  const box = { height: 138, overflow: 'hidden', textAlign: 'left', minWidth: 0 } as const
  return <div class="col" style={{ gap: 12, padding: '4px 0' }}>
    <div class="col center" style={{ gap: 2 }}><span class="title b">{title}</span><span class="small m" style={{ fontSize: fit(detail, 13.5, across(360)) }}>{detail}</span></div>
    <div class="grid2" style={{ gap: 10 }}>
      <Button class="glass card" style={box} {...hold} onClick={() => { if (!panel.value) open() }}>{glass(monthName(month), r.now, color)}</Button>
      {/* Tapping the other side picks another month for it. */}
      <MonthDropdown choice={compared} class="glass card" style={box} label={() => glass(!r.months ? otherMonth ? monthName(otherMonth) : 'Average' : average ? `Average of ${r.months} months` : other, r.before, ink(.55))} />
    </div>
  </div>
}

/** What changed, the biggest change first. Two lines show both months, each with its name. */
function ChangeCard({ title, changes, names, look, onPick }: { title: string; changes: Delta[]; names: [string, string]; look: (id: string) => Look; onPick: (id: string) => void }) {
  const [all, setAll] = useState(false), few = 4, most = Math.max(...changes.map(c => Math.max(c.now, c.before)), 1)
  if (!changes.length) return null
  const line = (paise: number, color: string) => <span style={{ height: 5, borderRadius: 3, minWidth: 4, width: `${paise / most * 100}%`, background: color }} />
  const key = (name: string, paise: number, color: string) => <span class="caption m row" style={{ gap: 5 }}><span style={{ width: 7, height: 7, borderRadius: 4, background: color }} />{name} {whole(paise)}</span>
  return <Card title={title}>
    {(all ? changes : changes.slice(0, few)).map(c => { const item = look(c.id); return <Button key={c.id} class="row" style={{ gap: 12, padding: '4px 0' }} onClick={() => onPick(c.id)}>
      <BadgeIcon badge={item.badge} size={38} />
      <span class="col grow" style={{ gap: 5 }}><span class="row" style={{ gap: 6 }}><span class="one grow">{item.name}</span><span class="b">{whole(Math.abs(rounded(c.now) - rounded(c.before)))} {c.more > 0 ? 'more' : 'less'}</span></span>
        {line(c.now, item.color)}{line(c.before, ink(.28))}<span class="row" style={{ gap: 14 }}>{key(names[0], c.now, item.color)}{key(names[1], c.before, ink(.4))}</span></span></Button> })}
    {changes.length > few && <ShowAll all={all} onClick={() => setAll(!all)} />}
  </Card>
}

/** All months next to each other, and which one was the most expensive. */
function Every({ months, current, selected, shown, onPick }: { months: MonthSum[]; current: number; selected: number; shown: MonthChoice; onPick: (month: number) => void }) {
  const hold = useHoldForMonth(shown), first = store.firstDate, begun = months.findIndex(m => m.paise > 0)
  // Neither this month nor one you started in the middle of can be the lowest. A month without any counts too, once there has been a first expense of this kind.
  const done = begun < 0 ? [] : months.slice(begun).filter(m => m.start < current && isWhole(monthRange(m.start), first)), most = months.reduce((a, b) => b.paise > a.paise ? b : a, months[0]!)
  if (!done.length || !most.paise) return null
  const least = done.reduce((a, b) => b.paise < a.paise ? b : a), usual = Math.trunc(done.reduce((s, m) => s + m.paise, 0) / done.length), text = done.length === 1 ? whole(most.paise) : `Average is ${shortMoney(usual)} a month. Lowest: ${monthName(least.start)}, ${shortMoney(least.paise)}`
  return <Card title={`${monthName(most.start)} was the most expensive`} {...hold}><span class="small m" style={{ marginTop: -6, fontSize: fit(text, 13.5, Math.min(wide.value, 393) - 72), whiteSpace: 'nowrap' }}>{text}</span><MonthBars months={months} selected={selected} pour="" onPick={onPick} /></Card>
}
function Week({ r, month }: { r: Comparison; month: number }) {
  const [weekday, setWeekday] = useState<number>(), most = Math.max(...r.weekdays)
  if (!most) return null
  const costly = r.weekdays.indexOf(most), shown = weekday ?? costly
  return <Card title={weekday === undefined ? `${WEEKDAYS[costly]} costs the most` : WEEKDAYS[shown]!}>
    <span class="small m" style={{ marginTop: -6 }}>About {whole(r.weekdays[shown]!)} each {WEEKDAYS[shown]} in {monthName(month)}</span>
    <div class="row">{WEEKDAYS.map((_, n) => { const i = (n + firstWeekday) % 7; return <Button key={i} label={`${WEEKDAYS[i]}, about ${money(r.weekdays[i]!)}`} class="col" style={{ flex: '1 1 0', alignItems: 'center', gap: 6 }} onClick={() => setWeekday(weekday === i ? undefined : i)}>
      <Tube level={r.weekdays[i]! / most} on={i === shown} pour="" /><span class={cx('caption', i === shown ? 'b' : 'm')}>{WEEKDAYS[i]!.slice(0, 3)}</span></Button> })}</div>
  </Card>
}
/** The notes that cost the most together. */
function NotesCard({ month, person, categoryID, open }: { month: number; person: string | undefined; categoryID: string | undefined; open: (note: string) => void }) {
  const found = store.noteTotals({ ...asked(person, categoryID), range: monthRange(month) })
  if (!found.length) return null
  return <Card title="What it was for">{found.map(n => <Button key={n.note} class="row" style={{ gap: 12, minHeight: 46 }} onClick={() => open(n.note)}><CategoryIcon category={store.category(n.categoryID)} size={38} /><span class="one grow">{n.note}</span><span class="b">{money(n.paise)}</span><span class="m"><Sign name="right" size={11} weight={1.7} /></span></Button>)}</Card>
}
