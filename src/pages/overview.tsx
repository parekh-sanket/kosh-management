import { useEnter } from '../ui/flow.ts'
import { useEffect, useRef, useState } from 'preact/hooks'
import { addDays, addMonths, dayMonth, dayOf, monthName, monthRange, monthYear, sameMonth, wideMonth } from '../core/dates.ts'
import { newFilter, type Filter } from '../core/filter.ts'
import { budgetsFor, comparison, figures, insights, Kind, overallBudget, paceOf, sharedWarnings, togetherID, unusedDays, warnings, type Figures, type Insights, type Pace, type Warning } from '../core/insights.ts'
import { budgetRange, daysOf, lengthName } from '../core/plan.ts'
import { hexOf, shortened, type Budget, type CategoryTotal, type Query } from '../core/model.ts'
import { floorRupee, money, whole } from '../core/money.ts'
import { across, boxOf, clears, present, settings, show, showExpenses, store, who as shownPerson } from '../ui/app.ts'
import { CategoryGlasses, DayCalendar, Dial, MonthBars, SplitCard, TrendCard, type DialPart } from '../charts/charts.tsx'
import { MonthDropdown, PersonPicker, useHoldForMonth, type MonthChoice } from '../ui/dropdown.tsx'
import { hexOfBudget, Pour, budgetTitle, titleOf } from '../ui/liquid.tsx'
import { AppIcon, BudgetPicture, Button, Card, Chevron, cx, fit, hexOfChoice, Pill, Sign, StepButton } from '../ui/parts.tsx'
import { hasReview } from '../core/review.ts'
import { openReview, reviewName } from '../ui/review.ts'
import { readLayout } from '../ui/sections.ts'
import { colour, ink } from '../ui/theme.ts'
import { ScrollPage } from '../ui/topbar.tsx'
import { Analysis } from './analysis.tsx'
import { editBudget } from './budgets.tsx'
import { Settings } from './settings.tsx'

export const asked = (person?: string, categoryID?: string): Query => ({ ...(person ? { person } : {}), ...(categoryID ? { categoryID } : {}) })
const colorOf = (id: string) => colour(hexOf(store.category(id)))
const open = (more: Partial<Filter>) => showExpenses(newFilter(more))

/** The month's name with arrows beside it. Tap the name to pick any month. */
export const MonthSteps = ({ start, choice, onShow }: { start: number; choice: MonthChoice; onShow: (month: number) => void }) =>
  <div class="row" style={{ gap: 4 }}>
    <StepButton onClick={start > monthRange(store.firstDate ?? Date.now()).from ? () => onShow(addMonths(start, -1)) : undefined} />
    <MonthDropdown choice={choice} class="row grow heading b" style={{ gap: 7, minHeight: 40, justifyContent: 'center' }} label={isOpen => <>{monthYear(start)}<Chevron open={isOpen} /></>} />
    <StepButton later onClick={sameMonth(start, Date.now()) ? undefined : () => onShow(addMonths(start, 1))} />
  </div>

/** A month from another day than the 1st goes on in the next month: all of it counts, up to now. */
const endOf = (b: Budget, moment: number, now: number) => b.day ? Math.min(budgetRange(b, moment).to - 1, now) : moment
/** One month in charts: what is left, where it went, and how it compares. Someone's page is about their own budget. "All" uses the budget for all, or without one everyone's own added up. */
export function Overview() {
  const who = shownPerson(), now = Date.now(), [month, setMonth] = useState<number>(), [picked, setPicked] = useState<string>(), [compared, setCompared] = useState<number>(), page = useRef<HTMLDivElement>(null)
  const start = month ?? monthRange(now).from, moment = month ? monthRange(month).to - 1 : now, categoryID = picked && picked !== 'rest' ? picked : undefined
  const reset = useRef({ who, clear: clears.value })
  useEffect(() => {
    if (reset.current.who !== who) { setPicked(undefined); page.current!.scrollTop = 0 }
    if (reset.current.clear !== clears.value) { setMonth(undefined); setPicked(undefined); setCompared(undefined) }
    reset.current = { who, clear: clears.value }
  }, [who, clears.value])
  const main = overallBudget(store, who, moment), until = main ? endOf(main, moment, now) : moment, f = figures(store, who, now), pace = main && paceOf(store, main.paise, budgetRange(main, moment), asked(main.person), until), data = insights(store, start, who, categoryID, now)
  const spent = store.spentOn({ ...asked(who), range: monthRange(start) }), pour = `${who} ${month}`
  const go = (at: number) => { const next = at >= monthRange(now).from ? undefined : at; setMonth(next); if (compared === (next ?? monthRange(now).from)) setCompared(undefined) }
  const pick = (id: string) => setPicked(picked === id ? undefined : id), before = addMonths(start, -1), other = compared ?? before, compare = (at: number) => setCompared(at === before ? undefined : at)
  const shownMonth: MonthChoice = { person: who, categoryID, selected: start, pick: go }, name = categoryID && store.name('categories', categoryID), shown = useEnter(start, (a, b) => b - a), whose = useEnter(who)
  return <ScrollPage scroller={page} compact={{ title: `${!pace ? 'Spent' : pace.left < 0 ? 'Over budget' : 'Left'}, ${wideMonth(start).slice(0, 3)}`, amount: money(pace ? Math.abs(pace.left) : spent) }} right={<PersonPicker value={who} onPick={show} all />}>
    <div ref={whose} class="col" style={{ gap: 14, padding: '0 16px 12px' }}>
      <div class="col" style={{ gap: 10 }}>
        <MonthSteps start={start} choice={shownMonth} onShow={go} />
        <div style={{ position: 'relative' }}><div data-land ref={shown}><Hero who={who} main={main} pace={pace} spent={spent} start={start} moment={moment} picked={picked} pick={pick} pour={pour} /></div>
          {/* In the free corner beside the ring, so nothing moves for it. */}
          {month && settings.review.value > 0 && hasReview(store, start, who) && <Button label={reviewName(start)} class="review-button circle fade" style={{ position: 'absolute', right: 0, top: 0 }} onClick={(e: MouseEvent) => openReview(start, boxOf(e.currentTarget as Element))}><AppIcon name="review" size={22} glow={colour(0xC5B4FF)} /></Button>}</div>
        <Summary pace={pace} f={f} spent={spent} month={month} who={who} />
      </div>
      {readLayout(settings.sections.value).filter(s => !s.hidden).map(({ section }) => {
        switch (section) {
          case 'trend': return <Trend key={section} who={who} main={main} categoryID={categoryID} start={start} moment={moment} month={month} other={other} compared={compared} compare={compare} pour={pour} />
          case 'categories': return <div key={section} class="col" style={{ gap: 10, paddingBottom: 6 }}><span class="heading b" style={{ paddingLeft: 4 }}>Where it went</span>
            {data.parts.length ? <CategoryGlasses parts={data.parts} selected={categoryID} pour={pour} onPick={pick} /> : <span class="small m center" style={{ padding: '22px 0' }}>No spending this month</span>}</div>
          case 'months': return <Months key={section} title={name ? `${name}, month by month` : 'Month by month'} data={data} shown={shownMonth} choice={{ person: who, categoryID, off: start, selected: other, pick: compare }} other={other} start={start} pour={pour} onPick={go} />
          case 'calendar': return <Card key={section} title="Day by day" gap={12}><DayCalendar key={start} month={start} days={data.days} color={categoryID ? colorOf(categoryID) : ink(.6)} open={day => open({ when: 'day', from: addDays(start, day - 1), ...asked(who, categoryID) })} /></Card>
          case 'insights': return <Worth key={section} who={who} main={main} past={!!month} analyse={() => present(close => <Analysis person={who} categoryID={categoryID} month={start} close={close} />)} />
          case 'people': return who ? null : <SplitCard key={section} title={name ? `${name}, spent by` : 'Spent by'} pour={pour} parts={store.data.people.map(p => {
            const f = { person: p.id, from: start, ...asked(p.id, categoryID) }
            return { id: p.id, name: p.name, paise: store.spentOn({ ...asked(p.id, categoryID), range: monthRange(start) }), color: colour(hexOfChoice(p.id)), open: () => open(f) }
          })} />
          // Shades of one ink: a way to pay has no colour of its own.
          case 'payments': return <SplitCard key={section} title={name ? `${name}, paid by` : 'Paid by'} pour={pour} parts={store.data.payments.map((p, i) => ({
            id: p.id, name: p.name, paise: store.spentOn({ ...asked(who, categoryID), payment: p.id, range: monthRange(start) }), color: ink([1, .5, .26, .7, .38, .16][i % 6]!), open: () => open({ from: start, payment: p.id, ...asked(who, categoryID) }),
          }))} />
          case 'numbers': return month ? null : <Numbers key={section} f={f} who={who} />
        }
      })}
      <Pill class="small b" style={{ alignSelf: 'center' }} onClick={() => present(close => <Settings close={close} page="overview" />)}><Sign name="updown" size={17} weight={1.5} />Arrange this page</Pill>
    </div>
  </ScrollPage>
}

// MARK: What is left

function Hero({ who, main, pace, spent, start, moment, picked, pick, pour }: { who: string | undefined; main: Budget | undefined; pace: Pace | undefined; spent: number; start: number; moment: number; picked: string | undefined; pick: (id: string) => void; pour: string }) {
  // A budget can be longer than a month, or have its own dates. Then the dial counts from its first day to the end of the month shown.
  const month = monthRange(start), counted = main ? budgetRange(main, moment) : month, first = counted.from, last = main?.day ? counted.to : month.to, totals = store.totals({ ...asked(main?.person ?? who), range: { from: first, to: last } }), all = totals.reduce((s, t) => s + t.paise, 0), parts = partsOf(totals)
  // One that is not among the biggest is part of the rest on the dial.
  const chosen: DialPart | undefined = picked && picked !== 'rest' ? { id: picked, name: store.name('categories', picked), paise: totals.find(t => t.id === picked)?.paise ?? 0, color: colorOf(picked) } : parts.find(p => p.id === picked)
  const over = !!pace && pace.left < 0, level = chosen ? chosen.paise / Math.max(all, 1) : pace ? Math.max(pace.left, 0) / Math.max(pace.limit, 1) : 0, color = chosen?.color ?? (main ? colour(hexOfBudget(main)) : 'var(--ink)')
  const tap = () => {
    if (!chosen) return editBudget(main && main.id !== togetherID ? main : { person: who }, main?.day ? first : start)
    if (chosen.id === 'rest') return pick('rest')
    open({ ...asked(who, chosen.id), ...(first !== month.from ? { when: 'custom' as const, from: first, to: Math.min(moment, last - 1) } : { from: start }) })
  }
  return <Dial parts={parts} limit={main?.paise} pour={pour} picked={picked && (parts.some(p => p.id === picked) ? picked : 'rest')} onPick={pick}>
    <Button class="glass circle" style={{ width: 192, height: 192, overflow: 'hidden' }} onClick={tap}>
      <Pour h={192} level={level} over={!chosen && over} color={color} calm={5} pour={pour} ms={700} />
      <span class="col" style={{ position: 'relative', gap: 3, alignItems: 'center', whiteSpace: 'nowrap' }}>
        {chosen ? <><span class="small m one" style={{ maxWidth: 156 }}>{shortened(chosen.name, 18)}</span><Big text={money(chosen.paise)} /><span class="small m">{Math.round(chosen.paise / Math.max(all, 1) * 100)}% {first !== month.from ? `since ${dayMonth(first, true)}` : 'of spending'}</span>
          {chosen.id !== 'rest' && <span class="caption b row" style={{ gap: 4 }}>Open<Sign name="right" size={10} weight={1.7} /></span>}</>
          : <><span class="small m">{!pace ? 'Spent' : over ? 'Over budget' : 'Left'}</span><Big text={money(pace ? Math.abs(pace.left) : spent)} red={over} />
            {main ? <><span class="small m">of {money(main.paise)}</span>{main.id === togetherID ? <span class="caption m">all budgets together</span> : (main.day || main.period !== 1) && <span class="caption m">{main.day ? daysOf(main, moment) : lengthName(main)}</span>}</> : <span class="pill on small b" style={{ height: 32, padding: '0 14px', marginTop: 4 }}>Set a budget</span>}</>}
      </span>
    </Button>
  </Dial>
}
const Big = ({ text, red }: { text: string; red?: boolean }) => <span class={cx('display b', red && 'red')} style={{ fontSize: fit(text, 30, 160) }}>{text}</span>
/** The biggest five categories, and the rest together. */
function partsOf(totals: CategoryTotal[]): DialPart[] {
  const rest = totals.slice(5).reduce((s, t) => s + t.paise, 0)
  return [...totals.slice(0, 5).map(t => ({ id: t.id, name: store.name('categories', t.id), paise: t.paise, color: colorOf(t.id) })), ...(rest ? [{ id: 'rest', name: 'The rest', paise: rest, color: 'color-mix(in srgb, var(--ink) 45%, var(--background))' }] : [])]
}
/** The month in two short sentences. */
function Summary({ pace, f, spent, month, who }: { pace: Pace | undefined; f: Figures; spent: number; month: number | undefined; who: string | undefined }) {
  let first: string, second: string
  if (month) {
    const range = monthRange(month), each = store.bars(asked(who), range, 'day'), used = each.length - unusedDays(range, store.firstDate)
    first = `${money(spent)} spent`; second = `About ${whole(Math.trunc(spent / Math.max(used, 1)))} a day. The biggest day was ${money(Math.max(...each))}.`
  } else if (pace) { first = pace.aDay ? `${money(pace.aDay)} a day is safe` : 'Nothing left to spend'; second = `${money(pace.spent)} spent, ${pace.daysLeft} ${pace.daysLeft === 1 ? 'day' : 'days'} to go` }
  else { first = `${money(f.today)} today`; second = `${money(f.week)} this week, ${money(f.lastMonth)} last month` }
  return <div class="col center" style={{ gap: 3, padding: '8px 0 14px', whiteSpace: 'nowrap' }}><span class="title b" style={{ fontSize: fit(first, 22, across(350)) }}>{first}</span><span class="m" style={{ fontSize: fit(second, 15, across(372)) }}>{second}</span></div>
}

// MARK: The month

function Trend({ who, main, categoryID, start, moment, month, other, compared, compare, pour }: { who: string | undefined; main: Budget | undefined; categoryID: string | undefined; start: number; moment: number; month: number | undefined; other: number; compared: number | undefined; compare: (month: number) => void; pour: string }) {
  const q = asked(who, categoryID), period = monthRange(start), days = store.bars(q, period, 'day')
  // A category is held against its own budget, with the amount of that month.
  const budget = categoryID ? budgetsFor(store, undefined, moment).find(b => b.categoryID === categoryID && b.person === who && b.period === 1) : main, limit = budget?.period === 1 && !budget.day ? budget.paise : undefined
  return <TrendCard days={days.slice(0, dayOf(moment))} before={store.bars(q, monthRange(other), 'day')} count={days.length} limit={limit} projected={paceOf(store, limit ?? 0, period, q, moment).projected} past={month}
    other={compared === undefined && !month ? undefined : monthName(other)} choice={{ person: who, categoryID, off: start, selected: other, pick: compare }} pour={pour} open={day => open({ when: 'day', from: addDays(start, day - 1), ...q })} />
}
function Months({ title, data, shown, choice, other, start, pour, onPick }: { title: string; data: Insights; shown: MonthChoice; choice: MonthChoice; other: number; start: number; pour: string; onPick: (month: number) => void }) {
  const hold = useHoldForMonth(shown), r = comparison(store, start, { kind: 'month', month: other }, choice.person, choice.categoryID), name = r.upTo ? `${r.upTo === 1 ? 1 : `1 to ${r.upTo}`} ${monthName(other)}` : monthName(other)
  const text = !r.months ? `No expenses in ${monthName(other)}` : r.more ? `${money(Math.abs(r.more))} ${r.more > 0 ? 'more' : 'less'} than ${name}` : `The same as ${name}`
  return <Card title={title} {...hold}>
    <MonthDropdown choice={choice} class="row small m" style={{ gap: 7, minHeight: 32, marginTop: -8, alignSelf: 'flex-start' }} label={isOpen => <>{text}<Chevron open={isOpen} /></>} />
    <MonthBars months={data.months} selected={start} pour={pour} onPick={onPick} />
  </Card>
}

/** What stands out: budgets likely to run out, and categories far above your usual. The arrow opens the full analysis. */
function Worth({ who, main, past, analyse }: { who: string | undefined; main: Budget | undefined; past: boolean; analyse: () => void }) {
  const found = past ? [] : [...sharedWarnings(store, who, settings.warnAt.value), ...warnings(store, who, settings.warnAt.value).filter(w => w.kind === Kind.unusual || w.kind === Kind.heading && w.budget?.id !== main?.id)]
  const tap = (w: Warning) => w.budget ? editBudget(w.budget) : open(asked(w.person, w.categoryID))
  return <Card title="Worth a look" open={analyse}>
    <span class="small m" style={{ marginTop: -6 }}>See what cost more and what cost less</span>
    {found.map(w => <Button key={`${w.kind}${w.budget?.id}${w.categoryID}`} class="row" style={{ gap: 12, minHeight: 50 }} onClick={() => tap(w)}>
      <BudgetPicture categoryID={w.categoryID} person={w.person} size={40} />
      <span class="col grow" style={{ gap: 2 }}><span class="b one">{w.kind === Kind.unusual ? titleOf(w.categoryID, undefined) : w.categoryID ? budgetTitle(w.categoryID, w.person) : w.person ? titleOf(undefined, w.person) : 'All spending, All'}</span><span class="small m one">{w.kind === Kind.unusual ? `${whole(w.paise)} more than your average` : w.kind === Kind.heading ? `May go ${whole(w.paise)} over` : `${whole(w.paise)} ${w.kind === Kind.over ? 'over' : 'left'}`}</span></span>
      <span class="m"><Sign name="right" size={11} weight={1.7} /></span></Button>)}
  </Card>
}

function Numbers({ f, who }: { f: Figures; who: string | undefined }) {
  const now = Date.now(), q = asked(who), number = (title: string, paise: number, more?: Partial<Filter>) => <Button key={title} class="col" style={{ gap: 3, minHeight: 54, justifyContent: 'center' }} onClick={() => { if (more) open({ ...q, ...more }) }}><span class="small m one">{title}</span><span class="heading b">{money(paise)}</span></Button>
  return <Card title="Your numbers"><div class="grid2" style={{ gap: 6 }}>
    {number('Today', f.today, { when: 'day' })}{number('This week', f.week, { when: 'custom', from: f.weekRange.from, to: now })}
    {number('A day, on average', floorRupee(f.average), {})}{number('Last month', f.lastMonth, { from: addMonths(monthRange(now).from, -1) })}
    {number('This year', f.year, { when: 'year' })}{number('Biggest this month', f.biggest?.paise ?? 0, f.biggest && { when: 'day', from: f.biggest.date })}
  </div></Card>
}
