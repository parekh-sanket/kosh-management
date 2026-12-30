import { arrive, useEnter } from '../ui/flow.ts'
import { sweep } from '../ui/sweep.ts'
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { addDays, addMonths, dayMonth, dayName, dayOf, monthName, monthRange, sameYear, shortDayTitle, startOfDay, year } from '../core/dates.ts'
import { newFilter } from '../core/filter.ts'
import { budgetIdeas, budgetPace, budgetsFor, buying, clashing, monthsOf, overallBudget, pastMonths, sharedWarnings, shortest, spentOf, togetherID, upToHundred, usualFor, type Buying } from '../core/insights.ts'
import { amountIn, blockAt, blockName, budgetRange, countsAfter, datesName, dayNumber, dayStart, endedAt, inForce, monthNumber, monthStart, nextChange, sameKind, sameUse, startIn, stepAfter } from '../core/plan.ts'
import { brief, hexOf, meID, newID, periodLimit, periods, periodTitle, type Budget, type Category, type Period } from '../core/model.ts'
import { floorRupee, money, shortMoney, typedFrom, typedPaise, typedShown, typedSum, whole } from '../core/money.ts'
import { across, add, addFor, boxOf, calm, confirm, isAll, panel, present, question, room, settings, show, showExpenses, someone, store, who as shownPerson } from '../ui/app.ts'
import { LimitChart } from '../charts/charts.tsx'
import { CalendarPicker, DateDropdown, Dropdown, DropdownButton, menu, PanelTile, PersonPicker, pillStyle, PillWords } from '../ui/dropdown.tsx'
import { farewell, Keypad } from '../ui/keypad.tsx'
import { BudgetGlass, hexOfBudget, Pour, budgetTitle } from '../ui/liquid.tsx'
import { useHold } from '../ui/motion.ts'
import { Amount, AppIcon, BudgetPicture, Button, Card, categoryOptions, CategoryIcon, Chevron, ChipRow, ChoiceIcon, cx, fit, Glow, IconButton, IconTile, peopleOptions, Pill, Sign, type Option } from '../ui/parts.tsx'
import { colour, ink } from '../ui/theme.ts'
import { ScrollPage } from '../ui/topbar.tsx'
import { CategoryEditor, newCategory } from './category.tsx'

/** `month` is the one you were looking at. A change to a month that is over is only for that month, unless you say more. */
export const editBudget = (b: Partial<Budget>, month = Date.now()) => present(close => <BudgetEditor budget={store.data.budgets.find(o => o.id === b.id) ?? { id: newID(), paise: 0, period: 1, ...b }} month={month} close={close} />)

// MARK: The page

interface Group { person: string | undefined; main: Budget | undefined; others: Budget[] }
/** The first group is always there, even without budgets. */
function groupsOf(who: string | undefined): Group[] {
  return (who ? [who] : [undefined, ...store.data.people.map(p => p.id)]).flatMap((person, i): Group[] => {
    const own = budgetsFor(store).filter(b => b.person === person), main = i ? shortest(own.filter(b => !b.categoryID)) : overallBudget(store, person)
    // The emptiest glass first.
    const others = own.filter(b => b.id !== main?.id).map(b => ({ b, used: spentOf(store, b) / Math.max(b.paise, 1) })).sort((a, b) => b.used - a.used).map(o => o.b)
    // With one person, their budget for all spending is already the first one.
    return i && (!own.length || main?.id === overallBudget(store)?.id && !others.length) ? [] : [{ person, main, others }]
  })
}

/** Every budget as a glass, so one look tells what you have for what. "All" shows the ones for all people first, then each person's own. Without one for all, everyone's own monthly ones are added up. */
export function Budgets() {
  const who = shownPerson(), groups = groupsOf(who), shared = sharedWarnings(store, who, settings.warnAt.value), ideas = budgetIdeas(store, who), page = useRef<HTMLDivElement>(null), now = Date.now(), pour = String(who), left = groups[0]?.main && budgetPace(store, groups[0].main).left
  const shown = useEnter(who)
  useEffect(() => { page.current!.scrollTop = 0 }, [who])
  return <ScrollPage scroller={page} compact={{ title: left === undefined ? 'Budgets' : left < 0 ? 'Over budget' : 'Left', amount: left === undefined ? '' : money(Math.abs(left)) }} right={<PersonPicker value={who} onPick={show} all />}>
    <div ref={shown} class="col" style={{ gap: 10, padding: '4px 16px 12px' }}>
      {groups.map((g, i) => <div key={g.person ?? ''} class="col" style={{ gap: 10 }}>
        {!who && groups.length > 1 && <div class="row heading b" style={{ gap: 9, paddingTop: i ? 12 : 0 }}><ChoiceIcon choice={store.item('people', g.person)} size={26} />{g.person ? store.name('people', g.person) : 'All'}</div>}
        {g.main ? <Glass budget={g.main} wide pour={pour} now={now} /> : !i && <Start who={who} />}
        {!i && <div class="row" style={{ gap: 10 }}>
          <Action icon="bag" title="Can I buy it?" onClick={() => present(close => <BuyCheck person={who} close={close} />)} /><Action icon="budget" title="New budget" onClick={() => editBudget({ person: who ?? store.usable('people', meID) })} /></div>}
        <div class="grid2" style={{ gap: 10 }}>{g.others.map(b => <Glass key={b.id} budget={b} pour={pour} now={now} />)}</div>
      </div>)}
      {/* Someone's own page also shows what is over for everyone, as they spend from it too. */}
      {shared.length > 0 && <><div class="row heading b" style={{ gap: 9, paddingTop: 12 }}><ChoiceIcon choice={undefined} size={26} />All</div>
        <div class="grid2" style={{ gap: 10 }}>{shared.map(w => <Glass key={w.budget!.id} budget={w.budget!} pour={pour} now={now} />)}</div></>}
      <Other who={who} now={now} />
      {ideas.length > 0 && <Card title="No budget yet">{ideas.map(i => <Button key={i.category.id} class="row" style={{ gap: 12, minHeight: 48 }} onClick={() => editBudget({ paise: i.paise, categoryID: i.category.id, ...(who ? { person: who } : {}) })}>
        <CategoryIcon category={i.category} size={38} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{i.category.name}</span><span class="small m">Usually {money(i.paise)} a month</span></span><span class="inner circle" style={{ width: 34, height: 34 }}><Sign name="plus" size={13} /></span></Button>)}</Card>}
    </div>
  </ScrollPage>
}
/** What does not count today: budgets and amounts that start later, and budgets that are over. */
function Other({ who, now }: { who: string | undefined; now: number }) {
  // One that goes on from another day has taken the place of the old one, which only stays for the months before.
  const counts = budgetsFor(store, undefined, now), replaced = (b: Budget) => counts.some(o => o.id !== b.id && sameUse(o, b) && !sameKind(o, b)) && !countsAfter(b, blockAt(b, now) + 1)
  const all = store.data.budgets.filter(b => (!who || b.person === who || !b.person) && !(b.period && replaced(b))), title = (b: Budget) => `${b.categoryID ? budgetTitle(b.categoryID, b.person) : `All spending${who ? '' : `, ${b.person ? store.name('people', b.person) : 'All'}`}`}`
  const later = all.flatMap(b => { const next = nextChange(b, now); return next ? [{ b, at: next.at, text: !b.period ? `${money(next.paise)}, ${datesName(b)}` : next.paise ? `${money(next.paise)} from ${b.day ? dayMonth(next.at) : blockName(next.at, b.period)}` : `Ends after ${b.day ? dayMonth(next.at - 1) : monthName(next.at - 1)}`, open: next.paise ? next.at : now }] : [] }).sort((a, b) => a.at - b.at)
  const over = all.flatMap(b => { const at = endedAt(b, now); if (at === undefined) return []; const then = inForce(b, at)!, left = then.paise - spentOf(store, then, at); return [{ b, at, text: `${b.period ? `Until ${b.day ? dayMonth(at) : monthName(at)}` : datesName(b)}, ${whole(Math.abs(left))} ${left < 0 ? 'over' : 'left'}` }] }).sort((a, b) => b.at - a.at)
  const card = (name: string, list: { b: Budget; at: number; text: string; open?: number }[]) => list.length > 0 && <Card title={name}>{list.map(({ b, at, text, open }) => <Button key={b.id} class="row" style={{ gap: 12, minHeight: 48 }} onClick={() => editBudget(b, open ?? at)}>
    <BudgetPicture categoryID={b.categoryID} person={b.person} size={38} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{title(b)}</span><span class="small m one">{text}</span></span><span class="m"><Sign name="right" size={11} weight={1.7} /></span></Button>)}</Card>
  return <>{card('Coming up', later)}{card('Finished', over)}</>
}
function Glass({ budget: b, wide, pour, now }: { budget: Budget; wide?: boolean; pour: string; now: number }) {
  // Everyone's own budgets added up cannot be changed here. A tap sets one for all instead.
  const sum = b.id === togetherID, change = () => editBudget(sum ? {} : b), see = () => showExpenses(newFilter({ ...(b.person ? { person: b.person } : {}), ...(b.categoryID ? { categoryID: b.categoryID } : {}), ...(b.day || b.period !== 1 ? { when: 'custom', from: budgetRange(b, now).from } : {}) }))
  const hold = useHold(500, el => menu(el, [{ name: sum ? 'Set one for All' : 'Change', sign: 'sliders', run: change }, { name: 'See expenses', sign: 'lines', run: see }]))
  return <Button data-key={b.id} data-land={wide} class="glass card" style={{ overflow: 'hidden', width: '100%', minWidth: 0 }} {...hold} onClick={change}><BudgetGlass budget={b} {...(wide ? { wide } : {})} pour={pour} now={now} /></Button>
}
/** An empty glass, waiting for a limit on all spending. */
const Start = ({ who }: { who: string | undefined }) => <Button class="glass card col center" style={{ minHeight: 168, gap: 10, alignItems: 'center', justifyContent: 'center' }} onClick={() => editBudget(who ? { person: who } : {})}>
  <AppIcon name="budget" size={44} glow={ink(.35)} /><span class="col" style={{ gap: 2 }}><span class="heading b">Set a budget for all spending</span><span class="small m">{who ? `For ${store.name('people', who)}, every month` : 'For all people together'}</span></span></Button>
const Action = ({ icon, title, onClick }: { icon: string; title: string; onClick: () => void }) => <Pill height={54} class="b" style={{ flex: '1 1 0', gap: 9, padding: '0 8px', whiteSpace: 'nowrap' }} onClick={onClick}><AppIcon name={icon} size={24} glow={ink(.4)} />{title}</Pill>

/** An amount with the sum under it while adding up. It hangs below, so nothing moves. */
export function Typed({ text, size, drop, sumSize = 15 }: { text: string; size: number; drop: number; sumSize?: number }) {
  const sum = typedSum(text)
  return <span class="center" style={{ position: 'relative', opacity: typedPaise(text) ? 1 : .35 }}><Amount text={typedShown(text)} size={size} max={across(330)} typed />
    {sum && <span class="m" style={{ position: 'absolute', left: '50%', bottom: -drop, width: across(330), translate: '-50% 0', fontSize: sumSize, overflow: 'hidden', whiteSpace: 'nowrap', display: 'flex', justifyContent: sum.length > 40 ? 'flex-end' : 'center' }}><span style={{ flex: 'none' }}>{sum}</span></span>}</span>
}
/** Everything above a keypad. On a very low phone it scrolls, so the keypad is always there. */
const Above = ({ gap, children }: { gap: number; children: ComponentChildren }) => room.value < -60 ? <div class="pad col grow" style={{ gap, minHeight: 0, margin: '0 -16px', padding: '0 16px' }}>{children}</div> : <>{children}</>
/** The page inside a pop-up with a keypad at its bottom. */
const pad = { gap: 9, padding: '16px 16px max(var(--bottom), 16px)' }

// MARK: One budget

/** Reads like a sentence: who it is for, on what, how much, how often, and from when until when. */
function BudgetEditor({ budget: first, month, close }: { budget: Budget; month: number; close: () => void }) {
  const now = Date.now(), old = store.data.budgets.find(o => o.id === first.id), current = monthRange(now).from, block = (at: number, period = b.period) => period === 1 && b.day ? blockAt({ ...b, period }, at) : monthNumber(monthRange(at, period || 1).from)
  const [b, set] = useState(first)
  // Until the next change that is already planned, so saving never removes one. A month that is over is only that month.
  const endOf = (start: number, period = b.period) => { const next = old?.period === period ? stepAfter(old, start) : undefined; return start < block(now, period) ? Math.min(start + (period || 1), next ?? Infinity) : next }
  const [from, setFrom] = useState(() => block(month)), [until, pickUntil] = useState<number | undefined>(() => first.period ? endOf(block(month)) : undefined), chosen = useRef(false)
  const setUntil = (m: number | undefined) => { chosen.current = true; pickUntil(m) }
  // The amount of the month it starts in, until something is typed.
  const known = (at: number) => old ? old.period ? amountIn(old, at) || old.paise : old.paise : first.paise, words = (paise: number) => paise ? typedFrom(paise) : ''
  const [text, setText] = useState(() => words(known(from))), typed = useRef(false), [saved, setSaved] = useState(false), done = useRef(false)
  const type = (t: string) => { typed.current = true; setText(t) }, paise = typedPaise(text), category = store.category(b.categoryID)
  // The same amount as before and after, but with an end picked: then it is the end of the budget.
  const ends = chosen.current && !!old?.period && sameKind(old, b) && until !== undefined && until > block(now) && amountIn(old, from) === paise && amountIn(old, until) === paise
  const change = (person: string | undefined, categoryID: string | undefined) => {
    // A category this person does not have cannot stay picked.
    const c = store.category(categoryID), keep = c && (!person || store.belongs(c, person)) || person === b.person, { person: _, categoryID: __, ...rest } = b
    set({ ...rest, ...(person ? { person } : {}), ...(categoryID && keep ? { categoryID } : {}) })
  }
  const own = b.person ? store.categoriesFor(b.person) : store.active('categories')
  // Keeps one that was removed but is still used by this budget.
  const categories = category && !own.some(c => c.id === category.id) ? [...own, category] : own
  const save = () => {
    if (done.current || paise <= 0 || !store.planBudget(b, paise, from, until)) return
    if (ends) store.stopBudget(old!, until!)
    done.current = true; setSaved(true)
    setTimeout(() => { show(b.person); calm(); close(); arrive(old?.id ?? b.id, !old) }, farewell())
  }
  const remove = () => {
    const all = () => sweep(old!.id, () => { store.deleteBudget(old!); close() }), here = old!.period ? blockAt(old!, now) : block(now), first = startIn(old!, here), named = old!.day ? dayMonth(first) : blockName(first, old!.period || 1), counted = old!.period ? amountIn(old!, here - 1) > 0 || !!old!.amounts?.some(s => s.from < here && s.paise > 0) : budgetRange(old!, now).from < current
    const kept = counted && store.firstDate !== undefined && store.firstDate < first, next = nextChange(old!, now)
    // Something to keep: it also counted in months that are over.
    if (old!.period && kept && (inForce(old!, now) || next)) question.value = {
      title: 'Stop or delete this budget?', text: `Your expenses stay. Stopping keeps it for the time before ${named}.`,
      buttons: [{ name: `Stop from ${named}`, run: () => sweep(old!.id, () => { store.stopBudget(old!, here); close() }) }, { name: 'Delete everything', red: true, run: all }, { name: 'Cancel' }],
    }
    else confirm(kept ? 'Delete this budget? It also goes from the months it was for. Your expenses stay.' : 'Delete this budget? Your expenses stay.', undefined, 'Delete', all)
  }
  const pickPeriod = (period: Period) => {
    if (period) { const start = block(b.period ? Math.max(monthStart(from), period === 1 ? now : current) : now, period); setFrom(start); chosen.current = false; pickUntil(endOf(start, period)) }
    else if (!b.first) { const last = addDays(monthRange(now).to, -1), week = addDays(startOfDay(now), 6); set({ ...b, period, first: dayNumber(now), last: dayNumber(Math.max(last, week)) }); return }
    const { day: _, ...rest } = b
    set({ ...rest, period })
  }
  /** Any day it starts on. It starts again on the same day of every month. */
  const startOn = (at: number) => {
    const { day: _, ...rest } = b, day = dayOf(at), next = { ...rest, ...(day > 1 ? { day } : {}) }, m = monthNumber(at)
    set(next)
    // A new one, or one from another day, goes on until you say more.
    if (old && sameKind(old, next)) return start(m)
    setFrom(m)
    if (until !== undefined && until <= m) { chosen.current = false; pickUntil(undefined) }
  }
  const start = (at: number) => { setFrom(at); if (!chosen.current || until !== undefined && until <= at) { chosen.current = false; pickUntil(endOf(at)) }; if (!typed.current && old) setText(words(known(at))) }
  const usual = usualFor(store, b), suggestion = (title: string, amount: number) => { const up = upToHundred(amount), on = up === paise; return <Button class={cx('pill col', on ? 'on' : 'glass')} style={{ flex: '1 1 0', minWidth: 0, height: 38, padding: "0 10px", gap: 0, whiteSpace: 'nowrap' }} onClick={() => type(typedFrom(up))}><span class={cx('caption', !on && 'm')}>{title}</span><span class="small b">{money(up)}</span></Button> }
  return <><Glow /><div class="col grow" style={{ ...pad, gap: 7, minHeight: 0 }}><Above gap={7}>
    <div class="row" style={{ gap: 8 }}><span class="title b grow">{old ? 'Edit budget' : 'New budget'}</span>
      {old && <IconButton name="Delete budget" sign="trash" red onClick={remove} />}<IconButton name="Close" sign="close" onClick={close} /></div>
    <ChipRow options={peopleOptions(store.active('people', b.person), true)} value={b.person} onPick={p => change(p, b.categoryID)} />
    <ChipRow options={[{ value: undefined, title: 'All categories' }, ...categoryOptions(categories)] as Option<string | undefined>[]} value={b.categoryID} onPick={c => change(b.person, c)} reset={{ to: undefined }} />
    <Past budget={b} paise={paise} at={b.period ? Math.max(startIn(b, from), now) : now} onPick={p => type(typedFrom(upToHundred(p * monthsOf(b))))} />
    <span class="grow" /><Typed text={text} size={44} drop={13} sumSize={13.5} />
    <div class="row" style={{ gap: 6 }}>
      <Dropdown options={periods.map(p => ({ value: p, title: periodTitle[p] }))} value={b.period} onPick={pickPeriod} name="How long" class="glass pill" style={{ ...pillStyle(38), flex: usual ? 'none' : '0 0 auto', margin: usual ? 0 : '0 auto' }} label={(_, open) => <PillWords title={periodLimit[b.period]} open={open} />} />
      {usual && <>{suggestion('Average', usual.average)}{suggestion('Save 10%', Math.trunc(usual.average * 9 / 10))}</>}
    </div>
    <When budget={b} old={old} ends={ends} from={from} until={until} paise={paise} onFrom={start} onDay={startOn} onUntil={setUntil} onDates={(first, last) => set({ ...b, first, last })} />
    <span class="grow" /></Above>
    <Keypad value={text} onType={type} title="Save" hex={category ? hexOf(category) : 0xA6EBC3} done={saved} onReturn={save} onEscape={close} />
  </div>{saved && <div class="fill" />}</>
}
const dayYear = (at: number) => `${dayMonth(at)}${sameYear(at, Date.now()) ? '' : ` ${year(at)}`}`
/** From when until when an amount counts, and what that means for the other months. */
function When({ budget: b, old, ends, from, until, paise, onFrom, onDay, onUntil, onDates }: { budget: Budget; old: Budget | undefined; ends: boolean; from: number; until: number | undefined; paise: number; onFrom: (month: number) => void; onDay: (at: number) => void; onUntil: (month: number | undefined) => void; onDates: (first: number, last: number) => void }) {
  const wide = { flex: '1 1 0', minWidth: 0 }, now = Date.now()
  let row: ComponentChildren, text: string
  const pill = useRef<HTMLSpanElement>(null)
  if (!b.period) {
    const first = dayStart(b.first!), last = dayStart(b.last!), days = Math.round((last - first) / 86_400_000) + 1
    row = <><DateDropdown name="From" title={`From ${shortDayTitle(first)}`} date={first} person={b.person} after={0} height={38} style={wide} onPick={at => onDates(dayNumber(at), Math.max(dayNumber(at), b.last!))} />
      <DateDropdown name="Until" title={`Until ${shortDayTitle(last)}`} date={last} person={b.person} after={first} height={38} style={wide} onPick={at => onDates(b.first!, dayNumber(at))} /></>
    text = days === 1 ? 'For 1 day' : `${days} days${paise ? `, ${whole(Math.trunc(paise / days))} a day` : ''}`
    if (old?.period) text += '. The other budget stays'
  } else {
    const p = b.period, own = !!b.day, name = (m: number) => own ? dayYear(startIn(b, m)) : blockName(monthStart(m), p), last = (m: number) => own ? dayYear(startIn(b, m) - 1) : name(m - p), here = blockAt(b, now), oldest = Math.min(from, monthNumber(monthRange(Math.max(store.firstDate ?? now, addMonths(now, -24)), p).from)), blocks = (at: number, end: number) => Array.from({ length: Math.max(0, Math.floor((end - at) / p) + 1) }, (_, i) => at + i * p)
    const forever = p === 1 ? 'Every month' : 'No end'
    const choices = blocks(from, Math.max(from, here) + 24 * (p > 2 ? 3 : 1)), title = until === undefined ? forever : until === from + p && !own ? `Only ${name(from)}` : `Until ${last(until)}`
    // The list makes room for the calendar, in the same place.
    const pickDay = () => setTimeout(() => { panel.value = { id: 'start day', box: boxOf(pill.current!), width: 320, opened: performance.now(), draw: shut => <CalendarPicker after={0} date={startIn(b, from)} person={b.person} onPick={at => { onDay(at); shut() }} /> } }, 30)
    row = <><span ref={pill} class="row" style={wide}>{p === 1 && !old ? <DateDropdown name="From" title={`From ${shortDayTitle(startIn(b, from))}`} date={startIn(b, from)} person={b.person} after={0} height={38} style={{ width: '100%' }} onPick={onDay} />
      : <Dropdown name="From" options={[...(p === 1 ? [{ value: -1, title: 'Another day' }] : []), ...blocks(oldest, here + 12 * (p > 2 ? 3 : 1)).map(m => ({ value: m, title: name(m) }))]} value={from} onPick={m => m < 0 ? pickDay() : onFrom(m)} class="glass pill" style={{ ...pillStyle(38, true), width: '100%' }} label={(_, open) => <PillWords title={`From ${name(from)}`} open={open} />} />}</span>
      <Dropdown name="Until" options={[{ value: undefined, title: forever }, ...choices.map(m => ({ value: m + p, title: m === from && !own ? `Only ${name(m)}` : `Until ${last(m + p)}` }))] as Option<number | undefined>[]} value={until} onPick={onUntil} class="glass pill" style={{ ...pillStyle(38, true), ...wide }} label={(_, open) => <PillWords title={title} open={open} />} /></>
    const same = old && sameKind(old, b) ? old : undefined, before = same ? amountIn(same, from - 1) : 0, after = same && until !== undefined ? amountIn(same, until) : 0, planned = same?.amounts?.some(s => s.from > from)
    text = ends ? `It ends after ${last(until!)}` : old && !same && sameUse(old, b) ? `Starts again on ${dayName(b.day ?? 1)}. Months before stay as they were` : old?.period && !same ? until === undefined ? `The old budget stays for the months before` : 'The old budget stays for the other months' : until !== undefined ? before && before === after ? `Other months stay ${money(before)}` : after ? `Then ${money(after)}${before === after ? ' again' : ''} from ${name(until)}` : `It ends after ${last(until)}`
      : planned ? 'This replaces the changes planned for later' : before ? before === paise ? `The same as before ${name(from)}` : `Before ${name(from)} it stays ${money(before)}` : p === 1 ? `Starts again on ${dayName(b.day ?? 1)} of every month` : `Starts again every ${p === 12 ? 'year' : `${p} months`}`
  }
  return <div class="col" style={{ gap: 6 }}><div class="row" style={{ gap: 6 }}>{row}</div><span class="small m one center" style={{ height: 17 }}>{text}</span></div>
}
/** Your last months against this limit, so the number is not a guess. */
function Past({ budget: b, paise, at, onPick }: { budget: Budget; paise: number; at: number; onPick: (paise: number) => void }) {
  const months = pastMonths(store, b), now = months.at(-1)!.paise, all = months.slice(0, -1), from = all.findIndex(m => m.paise > 0), before = from < 0 ? [] : all.slice(from), limit = Math.trunc(paise / monthsOf(b)), over = before.filter(m => m.paise > limit).length, clash = clashing(store, b, paise, at)
  const text = clash ? b.person ? `More than ${whole(clash.paise)}, the limit for All` : `Less than ${whole(clash.paise)}, the limit for ${brief(store.name('people', clash.person!))}` : !before.length ? now && limit ? now > limit ? `Already ${whole(now - limit)} over this limit` : `${whole(limit - now)} would be left` : now ? 'No earlier months to compare with yet' : 'Your last months will show here' : !limit ? 'Tap a month to use its amount' : b.period > 1 ? `This is ${whole(limit)} for each month` : !b.period ? `As much as ${whole(limit)} in a whole month` : ''
  // Without the second line the card is lower, and the room below it keeps the amount in its place while you type.
  return <div class="past" style={{ flex: 'none', paddingBottom: text ? 0 : 17 }}><Card>
    <div class="col" style={{ gap: 1 }}><span class="b one">{!before.length ? now ? `${money(now)} spent since ${dayMonth(months.at(-1)!.start)}` : 'Nothing spent on this yet' : !limit ? 'Your last months' : over ? `Over in ${over} of the last ${before.length} months` : 'Enough for every month before'}</span>
      {text && <span class={cx('small one', clash ? 'red' : 'm')} style={{ height: 16 }}>{text}</span>}</div>
    {before.length > 0 && <LimitChart months={months} limit={limit} onPick={onPick} />}
  </Card></div>
}

// MARK: Can I buy it?

/** Type a price before you buy. One glass shows the budget that decides: how full it is now, and what stays in it after buying. */
function BuyCheck({ person: first, close }: { person: string | undefined; close: () => void }) {
  const [person, setPerson] = useState(first), [categoryID, setCategory] = useState<string>(), [text, setText] = useState(''), pill = useRef<HTMLSpanElement>(null), paise = typedPaise(text)
  const categories = person ? store.categoriesFor(person) : store.active('categories'), category = categories.find(c => c.id === categoryID), result = buying(store, paise, category?.id, person)
  // An expense always belongs to one person, so for all it asks who.
  const bought = (c: Category) => {
    close()
    if (person) { if (isAll()) show(person); add(c.id, person, { paise }) } else if (isAll() || store.active('people').length > 1) addFor(c.id, { paise }); else add(c.id, someone(), { paise })
  }
  /** With `finishing`, "Bought" was tapped without a category, so choosing one goes on to the amount page. */
  const tiles = (finishing: boolean, done: () => void) => {
    const choose = (c: Category) => { if (finishing) bought(c); else setCategory(c.id) }
    return <div class="grid3" style={{ gap: 6 }}>
      {!finishing && <PanelTile name="Any category" on={!categoryID} icon={<IconTile name="square.grid.2x2" hex={0xD8DAE0} size={42} />} onClick={() => { done(); setCategory(undefined) }} />}
      <PanelTile name="New category" icon={<IconTile name="new" hex={0xD8DAE0} size={42} />} onClick={() => { done(); present(shut => <CategoryEditor category={newCategory(person ? [person] : [])} onSave={choose} close={shut} />) }} />
      {categories.map(c => <PanelTile key={c.id} name={c.name} on={!finishing && c.id === categoryID} icon={<CategoryIcon category={c} size={42} />} onClick={() => { done(); choose(c) }} />)}
    </div>
  }
  // An expense needs a category, so without one it asks first.
  const finish = () => {
    if (paise <= 0) return
    if (category) bought(category); else panel.value = { id: 'bought', box: boxOf(pill.current!), width: 332, opened: performance.now(), draw: done => tiles(true, done) }
  }
  const rest = result.budgets.filter(r => r.budget.id !== result.decides?.budget.id).slice(0, 3)
  // One alone gets a single line across, like the row in the glass above. Two or three stand side by side.
  const alone = (result.people.length || rest.length) === 1
  const words = (name: string, after: number, icon: ComponentChildren) => alone ? <><span class="row grow" style={{ gap: 10 }}>{icon}<span class="small soft s75 one">{name}</span></span><span class={cx('b', after < 0 && 'red')} style={{ whiteSpace: 'nowrap' }}>{money(Math.abs(after))} {after < 0 ? 'over' : 'left'}</span></> : <><span class="row" style={{ gap: 6 }}>{icon}<span class="caption m one">{name}</span></span><span class={cx('small b', after < 0 && 'red')} style={{ whiteSpace: 'nowrap' }}>{shortMoney(Math.abs(after))} {after < 0 ? 'over' : 'left'}</span></>
  const small = { flex: '1 1 0', minWidth: 0, height: 60, ...(alone ? { gap: 10, padding: '0 18px 0 14px' } : { gap: 4, padding: '0 5px 0 9px', justifyContent: 'center' }) }, box = cx('inner tile', alone ? 'row' : 'col'), icon = alone ? 34 : 22
  const gap = room.value < -28 ? 9 : 12, tight = room.value < -150, tiny = room.value < -230, glass = tiny ? 84 : 164 + Math.max(-24, Math.min(0, room.value + 28))
  const shut = <IconButton name="Close" sign="close" onClick={close} />
  return <><Glow /><div class="col grow" style={{ ...pad, gap, minHeight: 0 }}><Above gap={gap}>
    {/* Where there is little room, the answer is more important than the title. */}
    {!tight && <div class="row"><span class="title b grow">Can I buy it?</span>{shut}</div>}
    <div class="row" style={{ gap: 8 }}><span ref={pill} class="row grow"><DropdownButton width={332} class="glass pill" style={{ height: 44, gap: 8, padding: '0 14px 0 6px', maxWidth: '100%' }} draw={done => tiles(false, done)}
      label={open => <>{category ? <CategoryIcon category={category} size={34} /> : <IconTile name="square.grid.2x2" hex={0xD8DAE0} size={34} />}<span class="b one">{category?.name ?? (tight ? 'Any' : 'Any category')}</span><Chevron open={open} /></>} /></span>
      <PersonPicker value={person} onPick={setPerson} all />{tight && shut}</div>
    <span class="grow" /><Typed text={text} size={tiny ? 30 : room.value < -120 ? 40 : 58} drop={room.value < -120 ? 13 : 20} /><span class="grow" />
    <BuyGlass result={result} typed={paise > 0} high={glass} />
    {result.people.length > 0 ? <div class="row" style={{ gap: 8 }}>{result.people.slice(0, 3).map(r => <Button key={r.person.id} class={box} style={small} onClick={() => setPerson(r.person.id)}>{words(r.person.name, r.after, <ChoiceIcon choice={r.person} size={icon} />)}</Button>)}</div>
      : rest.length > 0 && <div class="row" style={{ gap: 8 }}>{rest.map(r => <div key={r.budget.id} class={box} style={small}>{words(budgetTitle(r.budget.categoryID, r.budget.person), r.after, <BudgetPicture categoryID={r.budget.categoryID} person={r.budget.person} size={icon} />)}</div>)}</div>}
    </Above><Keypad value={text} onType={setText} title="Bought" hex={category ? hexOf(category) : 0xA6EBC3} onReturn={finish} onEscape={close} />
  </div></>
}
/** The answer in one glass. The light liquid is what is left now, the strong one what stays after buying. */
function BuyGlass({ result: r, typed, high }: { result: Buying; typed: boolean; high: number }) {
  const item = r.decides, b = item?.budget, bad = r.answer === 'alreadyOver' || r.answer === 'no' && typed, limit = Math.max(b?.paise ?? 0, 1), color = b ? colour(hexOfBudget(b)) : ''
  const [title, detail] = answer(r, typed), name = b && `${b.categoryID ? store.name('categories', b.categoryID) : 'All spending'}, ${b.person ? store.name('people', b.person) : 'All'}`
  return <div class="glass card" style={{ height: high, overflow: 'hidden', flex: 'none' }}>
    {item && <><Pour h={high} level={Math.max(item.left, 0) / limit} color={`color-mix(in srgb, ${color} 40%, transparent)`} calm={5} ms={500} /><Pour h={high} level={Math.max(item.after, 0) / limit} over={bad} color={color} calm={5} ms={500} /></>}
    <div class="col" style={{ position: 'relative', height: '100%', padding: high < 100 ? '8px 16px' : high < 156 ? '11px 18px' : 18, gap: high < 100 ? 0 : 3, whiteSpace: 'nowrap' }}>
      {high > 100 && <div class="row small soft s75" style={{ gap: 10 }}>{b && <BudgetPicture categoryID={b.categoryID} person={b.person} size={34} />}<span class="one grow">{name ?? 'No budget yet'}</span>{item && <span class={item.left < 0 ? 'red' : ''}>{money(Math.abs(item.left))} {item.left < 0 ? 'over' : 'left'}</span>}</div>}
      <span class="grow" /><span class={cx('b', bad && 'red')} style={{ fontSize: fit(title, high < 100 ? 22 : 30, across(310)), letterSpacing: -.3 }}>{title}</span>{detail.split('\n').map(line => <span key={line} class="soft s80" style={{ fontSize: fit(line, 15, across(322), .8) }}>{line}</span>)}
    </div>
  </div>
}
function answer(r: Buying, typed: boolean): [string, string] {
  const item = r.decides
  if (!item) return ['Set a budget first', 'Then this page can answer']
  const range = budgetRange(item.budget, Date.now()), until = dayMonth(addDays(range.to, -1), true), again = dayMonth(range.to, true), most = money(floorRupee(r.most))
  // One for its own dates, or one that ends, does not start again.
  const stored = store.data.budgets.find(b => b.id === item.budget.id), goesOn = !!stored?.period && !!inForce(stored, range.to)
  if (r.answer === 'alreadyOver') return ['Better wait', `This budget is already over\n${goesOn ? `It starts again on ${again}` : `It ends on ${until}`}`]
  if (!typed) return [`Up to ${most}`, 'Type the price to check it']
  if (r.answer === 'no') return [`No, ${money(-item.after)} too much`, goesOn ? `Wait until ${again}, or spend up to ${most}` : `You can spend up to ${most}`]
  if (r.answer === 'slow') return item.aDay ? ['Yes, then spend less', `${money(item.aDay)} a day until ${until}\nYou usually spend ${money(item.usualDay)} a day`] : ['Yes, but nothing stays', `Then this budget is used up until ${until}`]
  return ['Yes, you can', `${money(item.after)} stays, enough until ${until}`]
}
