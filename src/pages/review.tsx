import type { ComponentChildren, CSSProperties } from 'preact'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { addMonths, dayMonth, dayOf, firstWeekday, monthRange, MONTHS, sameYear, WEEKDAYS, wideMonth, year as yearOf } from '../core/dates.ts'
import { togetherID, type Delta } from '../core/insights.ts'
import { brief, hexOf, shortened } from '../core/model.ts'
import { money, rounded, whole } from '../core/money.ts'
import { monthReview, placesBefore, yearReview, type Review, type YearReview } from '../core/review.ts'
import { calm, entry, store, wide as appWidth, type Box } from '../ui/app.ts'
import { useBack } from '../ui/back.ts'
import { seen, showing as open } from '../ui/review.ts'
import { Pour } from '../ui/liquid.tsx'
import { glide, moves, pause, still } from '../ui/motion.ts'
import { Amount, Button, CategoryIcon, ChipRow, cx, fit, IconTile, peopleOptions, Sign } from '../ui/parts.tsx'
import { AddButton } from '../ui/tabbar.tsx'
import { colour, see } from '../ui/theme.ts'
import { editBudget } from './budgets.tsx'

// Last month, or a whole year, as a short story in a pop-up: one moving picture, one amount and one line on each page. Everything on it is worked out on the
// phone. Pictures move with transform and opacity only, and stand still while a finger rests on them.

const mint = 0xA6EBC3, violet = 0xC5B4FF, pink = 0xFFB0D2, yellow = 0xFFDF8C, blue = 0xA9CFFF
const hex = (id: string | undefined) => hexOf(store.category(id)), name = (id: string) => brief(store.name('categories', id))
/** Whose expenses it is about, when they are not your own. */
const forWhom = (person: string | undefined) => person && person !== store.usable('people') ? ` for ${shortened(store.name('people', person), 14)}` : ''
/** When something in a picture begins, in seconds. */
const from = (s: number) => ({ '--at': `${s}s` }) as unknown as CSSProperties

/** An amount that counts up while its picture fills. It takes its full width from the start, so nothing moves. */
function Counting({ paise, size, max, class: c }: { paise: number; size: number; max: number; class?: string }) {
  const [now, set] = useState(() => still() ? paise : 0)
  useEffect(() => glide(0, paise, 1000, v => set(v >= paise ? paise : rounded(v))), [paise])
  return <span style={{ display: 'grid', justifyItems: 'center' }}><span aria-hidden="true" style={{ gridArea: '1/1', visibility: 'hidden' }}><Amount paise={paise} size={size} max={max} /></span><span class={cx('num', c)} style={{ gridArea: '1/1' }} aria-label={money(paise)}><Amount text={now === paise ? money(paise) : whole(now)} size={fitTo(paise, size, max)} /></span></span>
}
/** The size `Amount` gives the whole amount, for the ones on the way to it. */
const fitTo = (paise: number, size: number, max: number) => { const letters = [...money(paise).slice(1)].reduce((s, l) => s + (/[,.]/.test(l) ? .28 : .61), .55); return Math.min(size, Math.max(size * .4, max / letters)) }

/** The room for a line of text, also on the smallest phone. */
const wide = () => Math.min(300, appWidth.value - 72)

/** One page: the picture, and below it what it says. */
interface Page { key: string; color: number; seconds: number; picture: ComponentChildren; over: string; paise?: number; red?: boolean; text: string; foot?: ComponentChildren }

const Sparks = ({ color, at }: { color: number; at: number }) => <span class="sparks" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ rotate: `${i * 36}deg`, color: colour(i % 2 ? color : yellow), ...from(at + i % 3 * .05) }}><b /></i>)}</span>

function TotalPicture({ r }: { r: Pick<Review, 'total' | 'limit' | 'usual'> }) {
  const against = r.limit ?? r.usual, over = r.limit !== undefined && r.total > r.limit
  return <div class="ball-wrap">
    <span class="halo" /><span class="halo" style={from(.25)} />
    <div class="glass circle ball"><Pour h={100} level={over ? 1 : against ? Math.min(Math.max(r.total / against, .08), 1) : .7} over={over} color={over ? 'var(--over)' : colour(violet)} calm={3.5} pour="" ms={1500} />
      {[0, 1, 2, 3, 4, 5].map(i => <span key={i} class="bubble-up" style={{ left: `${22 + i * 11}%`, width: 5 + i % 3 * 3, height: 5 + i % 3 * 3, ...from(.7 + i * .42) }} />)}
      <span class="ball-light" /><span class="above drop" style={from(.1)}><IconTile name="budget" hex={over ? 0xFFA9A6 : violet} size={74} /></span></div>
  </div>
}
function TopPicture({ r }: { r: Pick<Review, 'top'> }) {
  // The biggest in the middle, like on a stage.
  const most = r.top[0]!.paise, order = r.top.length === 3 ? [1, 0, 2] : r.top.map((_, i) => i)
  return <div class="row" style={{ gap: 14, alignItems: 'flex-end', justifyContent: 'center', height: '100%' }}>{order.map(i => {
    const t = r.top[i]!, at = .15 + (r.top.length - 1 - i) * .3, high = [212, 172, 146][i]!
    return <div key={t.id} class="col" style={{ width: 88, alignItems: 'center', gap: 8 }}>
      <div class="glass jar" style={{ height: high, ...from(at) }}><Later at={at + .45}><Pour h={high} level={Math.max(t.paise / most * .74, .1)} color={colour(hex(t.id))} calm={3} pour="" ms={1100} /></Later>
        <span class="above drop" style={{ marginTop: 14, ...from(at + .1) }}><CategoryIcon category={store.category(t.id)} size={52} /></span></div>
      <span class="col center fade-up" style={{ width: '100%', ...from(at + .5) }}><span class="small b one">{store.name('categories', t.id)}</span><span class="small m" style={{ fontSize: fit(whole(t.paise), 13.5, 84), whiteSpace: 'nowrap' }}>{whole(t.paise)}</span></span>
    </div> })}</div>
}
/** Draws what is in it only after a while, for liquid that waits for its glass. */
function Later({ at, children }: { at: number; children: ComponentChildren }) {
  const [on, set] = useState(still)
  useEffect(() => { const t = setTimeout(() => set(true), pause(at * 1000)); return () => clearTimeout(t) }, [])
  return on ? <>{children}</> : null
}
function ScalePicture({ r }: { r: Pick<Review, 'up' | 'down'> }) {
  // What went up is heavier, so its side sinks.
  const pan = (id: string | undefined, side: 'left' | 'right', at: number) => <div class={`pan ${side}`}><div class="level"><svg width="96" height="84" viewBox="0 0 96 84" aria-hidden="true"><path d="M48 0 8 82M48 0 88 82" fill="none" stroke="var(--ink)" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round" /></svg>
    <span class="drop" style={{ marginTop: -56, zIndex: 1, ...from(at) }}>{id ? <CategoryIcon category={store.category(id)} size={58} /> : <span style={{ display: 'block', height: 58 }} />}</span><span class="glass dish" style={{ background: see(colour(id ? hex(id) : 0xD8DAE0), .3) }} /></div></div>
  return <div class="scales"><span class="post" /><span class="foot" /><div class="beam"><span class="bar" />{pan(r.up?.id, 'left', .45)}{pan(r.down?.id, 'right', .2)}</div><span class="knob glass circle" /></div>
}
/** The days of a month as they are in a calendar. `day` is one to point at, from 1. */
function HabitPicture({ r, day }: { r: Pick<Review, 'month' | 'days' | 'weekday'>; day?: number }) {
  const most = Math.max(...r.days, 1), empty = placesBefore(r.month, firstWeekday), best = r.weekday && (r.weekday.day - firstWeekday + 7) % 7
  return <div class="col" style={{ gap: 7, width: 292 }}>
    <div class="week caption m center">{Array.from({ length: 7 }, (_, i) => <span key={i} class={cx(i === best && 'b')} style={i === best ? { color: 'var(--ink)' } : {}}>{WEEKDAYS[(firstWeekday + i) % 7]![0]}</span>)}</div>
    <div class="week" style={{ position: 'relative' }}>
      {best !== undefined && <span class="column" style={{ left: `calc(${best} * (100% + 6px) / 7 - 3px)`, background: see(colour(pink), .2), boxShadow: `inset 0 0 0 1.5px ${see(colour(pink), .75)}`, ...from(1.35) }} />}
      {Array.from({ length: empty }, (_, i) => <span key={`e${i}`} />)}
      {r.days.map((paise, i) => { const own = day === undefined ? (i + empty) % 7 === best : i + 1 === day; return <span key={i} class={cx('date', own && 'own', own && day !== undefined && 'peak')} style={{ background: paise ? see(colour(pink), .16 + .74 * Math.sqrt(paise / most)) : 'color-mix(in srgb, var(--ink) 6%, transparent)', ...from(.1 + i * .034) }} /> })}
    </div>
  </div>
}
/** A tube for each month that fills up, the costliest one in colour. Months that are still to come stay empty. */
function MonthsPicture({ r }: { r: YearReview }) {
  const most = Math.max(...r.months, 1)
  return <div class="tubes">{r.months.map((paise, i) => { const best = i === r.most?.month, at = .1 + i * .07
    return <div key={i} class="col" style={{ alignItems: 'center', gap: 8 }}>
      <span class="tube">{paise > 0 && <i style={{ '--full': `${100 - Math.max(paise / most * 100, 7)}%`, background: best ? `linear-gradient(${colour(pink)}, ${colour(violet)})` : 'color-mix(in srgb, var(--ink) 26%, transparent)', ...from(at) } as CSSProperties} />}</span>
      <span class={cx('caption fade-up', best ? 'b' : 'm')} style={from(at)}>{MONTHS[i]![0]}</span></div> })}</div>
}
const Medal = ({ children, color }: { children: ComponentChildren; color: number }) => <div class="medal-wrap"><Sparks color={color} at={.95} />
  <svg class="ribbon" width="150" height="120" viewBox="0 0 150 120" aria-hidden="true"><path d="M18 0h42l33 92-26 22z" fill={see(colour(violet), .8)} /><path d="M132 0H90L57 92l26 22z" fill={see(colour(pink), .85)} /></svg>
  <div class="medal circle" style={{ background: `radial-gradient(circle at 34% 28%, ${see(colour(color), .95)}, ${see(colour(color), .42)})` }}><span class="medal-rim circle">{children}</span><span class="shine-over"><i /></span></div></div>
const Target = ({ children, color }: { children: ComponentChildren; color: number }) => <div class="target">
  {[226, 172, 118].map((size, i) => <span key={size} class="hoop circle" style={{ width: size, height: size, borderColor: see(colour(color), .28 + i * .22), background: see(colour(color), .05 + i * .04), ...from(.1 + i * .14) }} />)}
  <span class="wave-out circle" style={{ borderColor: colour(color) }} /><span class="wave-out circle" style={{ borderColor: colour(color), ...from(2) }} />
  <span class="drop" style={{ position: 'relative', ...from(.6) }}>{children}</span></div>

function pagesOf(r: Review, person: string | undefined, close: (then?: () => void) => void, again: () => void): Page[] {
  const month = wideMonth(r.month), all: Page[] = [], against = r.limit !== undefined ? r.limit - r.total : undefined, more = r.usual !== undefined ? r.total - r.usual : undefined
  // A month without spending: one page, and it stays.
  if (!r.total) return [{ key: 'none', color: mint, seconds: 0, picture: <Medal color={mint}><IconTile name="budget" hex={mint} size={70} /></Medal>, over: `You spent nothing${forWhom(person)} in ${month}`, paise: 0, text: r.usual && r.usual >= 100 ? `${whole(rounded(r.usual))} less than usual` : 'Well done',
    foot: <span class="small m fade-up" style={from(1)}>Forgot one? Tap + to add it.</span> }]
  all.push({ key: 'total', color: r.limit !== undefined && r.total > r.limit ? 0xFFA9A6 : violet, seconds: 4.6, picture: <TotalPicture r={r} />, over: `You spent${forWhom(person)} in ${month}`, paise: r.total,
    text: against !== undefined ? against >= 0 ? `${whole(against)} left of your ${whole(r.limit!)} budget` : `${whole(-against)} over your ${whole(r.limit!)} budget` : more === undefined || Math.abs(more) < 100 ? `Your month in a few pictures` : `${whole(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than usual` })
  if (r.top.length) all.push({ key: 'top', color: hex(r.top[0]!.id), seconds: 5, picture: <TopPicture r={r} />, over: `Most of ${wideMonth(r.month)}: ${name(r.top[0]!.id)}`, paise: rounded(r.top[0]!.paise), text: `${Math.round(r.top[0]!.paise / r.total * 100)}% of what you spent` })
  if (r.up || r.down) {
    const one = r.up ?? r.down!, both = r.up && r.down
    all.push({ key: 'scale', color: hex(one.id), seconds: 5.4, picture: <ScalePicture r={r} />, over: 'Next to your usual month', text: both ? `More for ${name(r.up!.id)}, less for ${name(r.down!.id)}` : `${name(one.id)}, ${whole(Math.abs(one.more))} ${one.more > 0 ? 'more' : 'less'}`,
      foot: both && <UpAndDown up={r.up!} down={r.down!} /> })
  }
  if (r.weekday || r.note) all.push({ key: 'habit', color: pink, seconds: 5.4, picture: <HabitPicture r={r} />, over: r.weekday ? `${WEEKDAYS[r.weekday.day]}s cost the most` : 'Your days', ...(r.weekday ? { paise: rounded(r.weekday.paise) } : {}), text: r.weekday ? `on an average ${WEEKDAYS[r.weekday.day]}` : '',
    foot: r.note && <Fact icon="note" color={yellow} name={shortened(r.note.note, 24)} paise={r.note.paise} /> })
  if (r.good) all.push({ key: 'good', color: mint, seconds: 4.8, picture: <Medal color={mint}>{r.good.id ? <CategoryIcon category={store.category(r.good.id)} size={70} /> : <IconTile name="budget" hex={mint} size={70} />}</Medal>, over: 'Well done', paise: rounded(r.good.paise),
    text: r.good.kept ? `left of your ${r.good.id ? name(r.good.id) : 'whole'} budget` : `less for ${name(r.good.id!)} than usual` })
  if (r.next) {
    const n = r.next
    all.push(lastPage(n, `One thing for ${wideMonth(addMonths(r.month, 1))}`, n.above ? `${name(n.id)} was this much above usual` : `${name(n.id)} was your biggest`, person, close, again))
  }
  return all
}

/** The page that everything leads to: one thing to do, and a budget for it. */
function lastPage(n: NonNullable<Review['next']>, over: string, text: string, person: string | undefined, close: (then?: () => void) => void, again: () => void): Page {
  const own = n.budget && n.budget.id !== togetherID
  return { key: 'next', color: hex(n.id), seconds: 0, picture: <Target color={hex(n.id)}><CategoryIcon category={store.category(n.id)} size={80} /></Target>, over, paise: rounded(n.paise), text,
    foot: <div class="row" style={{ gap: 10, width: '100%' }}><Button label="Watch again" class="inner circle" style={{ width: 52, height: 52, flex: 'none' }} onClick={again}><Sign name="again" size={19} /></Button>
      <Button class="pill on b heading grow" style={{ height: 52 }} onClick={() => close(() => editBudget(own ? n.budget! : { categoryID: n.id, ...(person ? { person } : {}) }))}>{own ? 'Change the budget' : 'Set a budget'}</Button></div> }
}
/** What went up and what went down, beside each other. */
const UpAndDown = ({ up, down }: { up: Delta; down: Delta }) => <div class="grid2" style={{ width: '100%', gap: 10 }}>{[up, down].map(d => <span key={d.id} class="inner tile col center fade-up" style={{ padding: '10px 8px', gap: 1, ...from(d === up ? .7 : .9) }}><span class="small m one">{store.name('categories', d.id)}</span><span class="heading b row" style={{ justifyContent: 'center', gap: 5, fontSize: fit(whole(Math.abs(d.more)), 17, wide() / 2 - 40, .5) }}><Sign name={d.more > 0 ? 'arrowup' : 'arrowdown'} size={13} weight={2} />{whole(Math.abs(d.more))}</span></span>)}</div>
/** An amount with its name, in a line of its own below the text. */
const Fact = ({ icon, color, name, paise }: { icon: string; color: number; name: string; paise: number }) => <span class="inner pill row fade-up" style={{ gap: 9, padding: '7px 16px 7px 8px', maxWidth: '100%', minWidth: 0, ...from(1.5) }}><IconTile name={icon} hex={color} size={30} /><span class="small one">{name}</span><span class="small b" style={{ flex: 'none' }}>{whole(paise)}</span></span>

function yearPages(r: YearReview, person: string | undefined, close: (then?: () => void) => void, again: () => void): Page[] {
  const called = yearOf(r.year), all: Page[] = [], over = r.limit !== undefined ? r.total - r.limit : undefined, more = r.before !== undefined ? r.total - r.before : undefined, month = (m: number) => MONTHS[m]!, so = r.soFar ? ' so far' : ''
  if (!r.total) return [{ key: 'none', color: mint, seconds: 0, picture: <Medal color={mint}><IconTile name="budget" hex={mint} size={70} /></Medal>, over: `You spent nothing${forWhom(person)} in ${called}`, paise: 0, text: 'Nothing to look back at' }]
  all.push({ key: 'total', color: over !== undefined && over > 0 ? 0xFFA9A6 : violet, seconds: 5, picture: <TotalPicture r={{ total: r.total, ...(r.limit !== undefined ? { limit: r.limit } : {}), ...(r.before !== undefined ? { usual: r.before } : {}) }} />, over: `You spent${forWhom(person)} in ${called}${so}`, paise: r.total,
    text: over !== undefined ? over > 0 ? `${whole(over)} over your ${whole(r.limit!)} budget` : `${whole(-over)} left of your ${whole(r.limit!)} budget` : more !== undefined && Math.abs(more) >= 100 ? `${whole(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than in ${called - 1}` : r.aMonth ? `About ${whole(rounded(r.aMonth))} a month` : 'Your year in a few pictures',
    foot: r.aMonth && (over !== undefined || more !== undefined && Math.abs(more) >= 100) && <Fact icon="calendar" color={violet} name="A month, on average" paise={rounded(r.aMonth)} /> })
  if (r.most) all.push({ key: 'months', color: pink, seconds: 5.4, picture: <MonthsPicture r={r} />, over: `${month(r.most.month)} cost the most`, paise: rounded(r.most.paise), text: r.aMonth && r.most.paise - r.aMonth >= 100 ? `${whole(rounded(r.most.paise - r.aMonth))} above your average month` : `${Math.round(r.most.paise / r.total * 100)}% of the year`,
    foot: r.least && <Fact icon="leaf" color={mint} name={`Least: ${month(r.least.month)}`} paise={rounded(r.least.paise)} /> })
  else if (r.aMonth && r.months.filter(paise => paise > 0).length > 1) all.push({ key: 'months', color: pink, seconds: 5.4, picture: <MonthsPicture r={r} />, over: 'A month, on average', paise: rounded(r.aMonth), text: 'No month stood out' })
  if (r.top.length) all.push({ key: 'top', color: hex(r.top[0]!.id), seconds: 5, picture: <TopPicture r={r} />, over: `Most of ${called}: ${name(r.top[0]!.id)}`, paise: rounded(r.top[0]!.paise), text: `${Math.round(r.top[0]!.paise / r.total * 100)}% of what you spent` })
  if (r.up || r.down) {
    const one = r.up ?? r.down!, both = r.up && r.down
    all.push({ key: 'scale', color: hex(one.id), seconds: 5.8, picture: <ScalePicture r={r} />, over: r.against === 'year' ? `An average month, next to ${called - 1}` : 'A month now, next to when you started', text: both ? `More for ${name(r.up!.id)}, less for ${name(r.down!.id)}` : `${name(one.id)}, ${whole(Math.abs(one.more))} a month ${one.more > 0 ? 'more' : 'less'}`,
      foot: both && <UpAndDown up={r.up!} down={r.down!} /> })
  }
  if (r.day) all.push({ key: 'day', color: blue, seconds: 5.4, picture: <HabitPicture r={{ month: monthRange(r.day.at).from, days: r.day.days }} day={dayOf(r.day.at)} />, over: `Your costliest day, ${dayMonth(r.day.at, true)}`, paise: rounded(r.day.paise), text: `the most in one day of ${called}`,
    foot: r.note && <Fact icon="note" color={yellow} name={`All year: ${shortened(r.note.note, 18)}`} paise={r.note.paise} /> })
  if (r.kept) all.push({ key: 'good', color: mint, seconds: 4.8, picture: <Medal color={mint}><IconTile name="budget" hex={mint} size={70} /></Medal>, over: 'Well done', text: r.kept.months === r.kept.of ? `Within your budget in all ${r.kept.of} months` : `Within your budget in ${r.kept.months} of ${r.kept.of} months` })
  else if (r.down) all.push({ key: 'good', color: mint, seconds: 4.8, picture: <Medal color={mint}><CategoryIcon category={store.category(r.down.id)} size={70} /></Medal>, over: 'Well done', paise: rounded(-r.down.more), text: `less a month for ${name(r.down.id)}` })
  // For the year that has just begun, when this one is over.
  if (r.next) all.push(lastPage(r.next, !r.soFar && sameYear(addMonths(r.year, 12), Date.now()) ? `One thing for ${called + 1}` : 'One thing to watch', r.next.above ? `a month more for ${name(r.next.id)} than before` : r.next.monthly ? `a month for ${name(r.next.id)}${r.next.biggest ? ', your biggest' : ''}` : r.next.biggest ? `${name(r.next.id)} was your biggest` : `for ${name(r.next.id)}`, person, close, again))
  return all
}

/** Shows the review over whatever page is open. */
export function MonthReview() { const s = open.value; return s ? <Story key={`${s.month} ${s.year} ${s.person}`} {...s} /> : null }

function Story({ month, year, person: first, from: box }: { month: number; year?: boolean; person: string | undefined; from: Box | undefined }) {
  const [person, setPerson] = useState(first), people = store.active('people', person), [at, setAt] = useState(0), [round, setRound] = useState(0), [closing, setClosing] = useState(false), [held, setHeld] = useState(false), card = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), all = useRef<HTMLDivElement>(null), gone = useRef(false)
  /** Into the button it came from, or a little down when there is none. */
  const small = () => { const el = card.current!, w = el.offsetWidth, h = el.offsetHeight; if (!box) return 'translateY(40px) scale(.9)'; return `translate(${box.x + box.width / 2 - el.offsetLeft - w / 2}px, ${box.y + box.height / 2 - el.offsetTop - h / 2}px) scale(${box.width / w}, ${box.height / h})` }
  const close = (then?: () => void) => {
    if (gone.current) return
    gone.current = true; calm(); setClosing(true)
    const el = card.current!, now = getComputedStyle(el), time = { duration: pause(240), easing: 'cubic-bezier(.4, 0, .7, .4)', fill: 'forwards' as const }
    el.animate([{ transform: now.transform, opacity: 1 }, { opacity: 1, offset: .5 }, { transform: small(), opacity: 0 }], time)
    dark.current!.animate([{ opacity: getComputedStyle(dark.current!).opacity }, { opacity: 0 }], time)
    // A little later than the movement, so it is never taken away while it can still be seen.
    setTimeout(() => { open.value = undefined; then?.() }, pause(290))
  }
  useBack('review', closing ? undefined : () => close())
  const again = () => { setAt(0); setRound(round + 1) }, told = useMemo(() => year ? { all: yearReview(store, month, person) } : { one: monthReview(store, month, person) }, [month, year, person, store.revision.value]), pages = told.all ? yearPages(told.all, person, close, again) : pagesOf(told.one, person, close, again), last = pages.length - 1, page = pages[Math.min(at, last)]!
  // Only in here: the person chosen for the whole app stays.
  const show = (id: string | undefined) => { if (id === person || gone.current) return; setPerson(id); again() }
  useEffect(() => { if (at >= last) seen({ month, ...(year ? { year } : {}) }) }, [at >= last])
  const go = (by: number) => { if (at + by > last || gone.current) return; setAt(Math.max(at + by, 0)); if (at + by < 0) setRound(round + 1) }
  useLayoutEffect(() => { if (still()) return; card.current!.animate([{ transform: small(), opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], moves(400)); dark.current!.animate([{ opacity: 0 }, { opacity: 1 }], pause(300)) }, [])
  // Adding an expense goes first, always. So does the app going away.
  useEffect(() => entry.subscribe(e => { if (!e || gone.current) return; gone.current = true; setClosing(true); if (still()) { open.value = undefined; return } all.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: pause(130), easing: 'ease-out', fill: 'forwards' }); setTimeout(() => { open.value = undefined }, pause(170)) }), [])
  useEffect(() => { const away = () => setHeld(document.hidden), key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }; document.addEventListener('visibilitychange', away); addEventListener('keydown', key); return () => { document.removeEventListener('visibilitychange', away); removeEventListener('keydown', key) } })
  const finger = useRef({ id: -1, x: 0, y: 0, t: 0, down: 0 })
  const touch = {
    onPointerDown: (e: PointerEvent) => { if (finger.current.id >= 0 || e.button) return; finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), down: 0 }; (e.currentTarget as Element).setPointerCapture(e.pointerId); setHeld(true) },
    onPointerMove: (e: PointerEvent) => { const f = finger.current; if (e.pointerId !== f.id) return; const by = Math.max(e.clientY - f.y, 0); if (by > 10 || f.down) { f.down = by; card.current!.style.transform = `translateY(${by}px) scale(${1 - by / 4000})`; dark.current!.style.opacity = String(Math.max(1 - by / 500, .3)) } },
    onPointerUp: (e: PointerEvent) => {
      const f = finger.current, ms = performance.now() - f.t, dx = e.clientX - f.x
      if (e.pointerId !== f.id) return
      f.id = -1; setHeld(false)
      if (f.down > 90 || f.down > 30 && f.down / ms > .5) { close(); return }
      if (f.down) { settle(); return }
      if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); return }
      const r = (e.currentTarget as Element).getBoundingClientRect()
      if (ms < 300) go(e.clientX - r.left < r.width * .32 ? -1 : 1)
    },
    onPointerCancel: () => { finger.current.id = -1; setHeld(false); settle() },
  }
  const settle = () => { const el = card.current!, was = el.style.transform; el.style.transform = ''; dark.current!.style.opacity = ''; if (was && !still()) el.animate([{ transform: was }, { transform: 'none' }], moves(260)) }
  return <div ref={all} class="fill" style={{ zIndex: 15, pointerEvents: closing ? 'none' : 'auto' }}>
    <div ref={dark} class="review-shade fill" onClick={() => close()} />
    <div ref={card} class={cx('review', held && 'held', still() && 'still')} role="dialog" aria-modal="true" aria-label={`${year ? yearOf(month) : wideMonth(month)} review`}>
      {pages.map((p, i) => <span key={p.key} class="review-light" style={{ background: `radial-gradient(circle at 50% 38%, ${see(colour(p.color), .34)}, transparent 68%)`, opacity: i === at ? 1 : 0 }} />)}
      <div class="row" style={{ gap: 4, padding: '34px 22px 0' }} aria-hidden="true">{pages.map((p, i) => <span key={p.key} class="track"><i key={`${round} ${i === at}`} class={i === at && p.seconds && !still() ? 'run' : ''} style={{ transform: i < at || i === at && (!p.seconds || still()) ? 'none' : undefined, animationDuration: `${p.seconds}s` }} onAnimationEnd={() => go(1)} /></span>)}</div>
      {people.length > 1 && <div class="review-people"><ChipRow options={peopleOptions(people, true)} value={person} onPick={show} /></div>}
      <div class="grow" style={{ position: 'relative', minHeight: 0, touchAction: 'none' }} {...touch}>
        <div key={`${page.key} ${round}`} class="review-page col" aria-live="polite">
          <div class="stage">{page.picture}</div>
          <div class="col center" style={{ alignItems: 'center', gap: 2, flex: 'none', minHeight: 92, width: '100%' }}>
            <span class="m one fade-up" style={{ maxWidth: '100%', fontSize: fit(page.over, 15, wide()), ...from(.1) }}>{page.over}</span>
            {page.paise !== undefined && <Counting paise={page.paise} size={44} max={wide()} />}
            {page.text && <span class={cx('fade-up two', page.paise === undefined ? 'title b' : 'body')} style={from(.35)}>{page.text}</span>}
          </div>
        </div>
      </div>
      <div class="review-foot center">{page.foot && <div key={`${page.key} ${round}`} class="row" style={{ justifyContent: 'center', width: '100%', animation: 'in calc(.3s * var(--pace))' }}>{page.foot}</div>}</div>
      <Button label="Close" class="review-close circle" onClick={() => close()}><Sign name="close" size={17} /></Button>
    </div>
    <div class="review-add"><AddButton /></div>
  </div>
}
