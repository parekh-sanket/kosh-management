import type { ComponentChildren } from 'preact'
import { memo } from 'preact/compat'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { addDays, addMonths, dayMonth, dayOf, dayTitle, monthName, monthRange, monthYear, shortMonthName, wideMonth } from '../core/dates.ts'
import type { MonthSum } from '../core/insights.ts'
import { hexOf, type CategoryTotal } from '../core/model.ts'
import { forecast, money, shortMoney } from '../core/money.ts'
import { across as onPhone, boxOf, panel, store } from '../ui/app.ts'
import { MonthDropdown, MonthGrid, useHoldForMonth, type MonthChoice } from '../ui/dropdown.tsx'
import { Pour } from '../ui/liquid.tsx'
import { Button, Card, CategoryIcon, Chevron, cx, fit, Segments, ShowAll, Sign } from '../ui/parts.tsx'
import { colour, ink, isDark, see } from '../ui/theme.ts'
import { wave } from '../ui/wave.ts'

/** Slides a finger across a chart. Mostly sideways: up and down still scrolls the page. `at` gets a part from 0 to 1. */
function useAcross(at: (part: number, tap: boolean) => void) {
  const s = useRef({ x: 0, y: 0, on: false, moved: 0 }), last = useRef(at)
  last.current = at
  const part = (e: MouseEvent) => { const el = e.currentTarget as HTMLElement, box = el.getBoundingClientRect(); return (e.clientX - box.left) / box.width }
  return {
    style: { touchAction: 'pan-y' },
    onPointerDown: (e: PointerEvent) => { Object.assign(s.current, { x: e.clientX, y: e.clientY, on: false }) },
    onPointerMove: (e: PointerEvent) => {
      if (!e.buttons || panel.value) return
      const dx = Math.abs(e.clientX - s.current.x), dy = Math.abs(e.clientY - s.current.y)
      if (!s.current.on && (dx < 8 || dx <= dy)) return
      if (!s.current.on) { s.current.on = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
      s.current.moved = performance.now()
      last.current(part(e), false)
    },
    onClick: (e: MouseEvent) => { if (performance.now() - s.current.moved > 250 && !panel.value) last.current(part(e), true) },
  }
}
const clamp = (n: number, from: number, to: number) => Math.min(Math.max(n, from), to)

// MARK: One month, day by day

/** Tap a day or slide a finger across to read it, then tap the words above to open that day. */
export function TrendCard({ days, before, count, limit, projected, past, other, choice, pour, open }: {
  /** Spending on each day so far. The last one is today. */
  days: number[]; before: number[]
  /** Days in this month. */
  count: number; limit?: number | undefined
  /** Where the month is likely to end. */
  projected: number
  /** Set for a month that is over. */
  past?: number | undefined
  /** What the grey line is, when it is not the month before. */
  other?: string | undefined; choice: MonthChoice; pour: string; open: (day: number) => void
}) {
  const [mode, setMode] = useState<'Whole month' | 'Each day'>('Whole month'), [touched, setTouched] = useState<number>(), id = useId(), total = mode === 'Whole month', hold = useHoldForMonth(choice)
  const running = (all: number[]) => { let sum = 0; return [0, ...all.map(p => sum += p)] }, now = running(days), old = running(before.slice(0, count)), spent = now.at(-1)!, today = now.length - 1, day = touched && Math.min(touched, count)
  const earlier = other ?? (past ? wideMonth(addMonths(past, -1)) : 'Last month'), average = Math.trunc(spent / Math.max(days.length, 1))
  const W = 325, H = 158, edge = 8, top = total ? Math.max(limit ?? 0, projected, old.at(-1)!, spent, 1) * 1.14 : Math.max(...days, 1)
  const x = (d: number) => total ? d * (W - edge) / count : d * W / (count + 1), y = (p: number) => H - p / top * H, line = (all: number[]) => 'M' + all.map((p, i) => `${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join('L')
  const across = useAcross((part, tap) => { const d = clamp(Math.round(total ? part * W * count / (W - edge) : part * (count + 1)), 1, count); setTouched(tap && touched === d ? undefined : d) })
  // Says how it is going; while a finger is on the chart, it reads that day.
  const end = forecast(projected, spent), over = limit !== undefined && spent > limit
  const title = day ? `${total && day < now.length ? 'By ' : ''}${dayMonth(addDays(monthRange(past ?? Date.now()).from, day - 1))}: ${day < now.length ? money(total ? now[day]! : days[day - 1]!) : 'still to come'}`
    : limit === undefined ? past ? wideMonth(past) : 'This month' : over ? 'Over the limit' : past ? 'Stayed within the limit' : projected > limit ? 'Going too fast' : 'On track'
  const text = day ? `${earlier}, same day: ${money(total ? old[Math.min(day, old.length - 1)]! : before[day - 1] ?? 0)}`
    : past ? `Ended at ${money(spent)}` : days.length === count ? 'The month ends today' : end > spent ? `May reach about ${money(end)} by the end` : `May stay at ${money(spent)}`
  const point = day ? Math.min(day, today) : today, warn = limit !== undefined && projected > limit
  const key = (name: string, color: string) => <span class="row" style={{ gap: 6 }}><span style={{ width: 14, height: 3, borderRadius: 2, background: color }} />{name}</span>
  return <Card {...hold}>
    <button type="button" class="row" style={{ minHeight: 42, width: '100%', whiteSpace: 'nowrap' }} onClick={() => { if (day && day < now.length) open(day) }}>
      <span class="col grow" style={{ gap: 2 }}><span class={cx('heading b one', !day && over && 'red')}>{title}</span><span class="small m" style={{ fontSize: fit(text, 13.5, onPhone(day ? 235 : 320)) }}>{text}</span></span>
      {day && day < now.length ? <span class="inner tile row small b" style={{ gap: 5, padding: '0 12px', height: 32 }}>Open<Sign name="right" size={11} weight={1.7} /></span> : null}
    </button>
    <div {...across} role="img" aria-label={`${title}. ${text}`}>
      <svg key={pour + mode} class="draw" viewBox={`0 0 ${W} 176`} style={{ width: '100%', overflow: 'visible' }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop style={{ stopColor: 'var(--ink)', stopOpacity: .26 }} /><stop offset="1" style={{ stopColor: 'var(--ink)', stopOpacity: .02 }} /></linearGradient></defs>
        {[1, 10, 20, 30].filter(d => d < count).map(d => <text key={d} x={x(d) + 4} y="173" font-size="11.5" fill="var(--muted)">{d}</text>)}
        {total ? <>
          <path d={line(old)} fill="none" stroke={ink(.28)} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          <path d={`${line(now)}L${x(today)} ${H}L0 ${H}Z`} fill={`url(#${id})`} />
          <path d={line(now)} fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          {today < count && <path d={`M${x(today)} ${y(spent)}L${x(count)} ${y(projected)}`} stroke={warn ? 'var(--over)' : 'var(--ink)'} stroke-width="2" stroke-linecap="round" stroke-dasharray="4 6" />}
          {limit !== undefined && <><path d={`M0 ${y(limit)}H${W - edge + 8}`} stroke={see('var(--over)', .75)} stroke-width="1.5" /><text x="0" y={y(limit) - 6} font-size="11.5" fill="var(--over)">Limit {shortMoney(limit)}</text></>}
          {day && <path d={`M${x(day)} 0V${H}`} stroke={ink(.25)} stroke-width="1.5" />}
          <circle cx={x(point)} cy={y(now[point]!)} r="7.4" fill="var(--background)" /><circle cx={x(point)} cy={y(now[point]!)} r="5" fill="var(--ink)" />
        </> : <>
          {/* Round on top, flat on the line. */}
          {days.map((p, i) => { const h = Math.max(p / top * H, 1), r = Math.min(3.5, h), left = x(i + 1) - 3.5; return p > 0 && <path key={i} d={`M${left} ${H}V${H - h + r}a${r} ${r} 0 0 1 ${r} ${-r}h${7 - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${H}Z`} fill={(day ?? (past ? 0 : today)) === i + 1 ? 'var(--ink)' : ink(.32)} /> })}
          <path d={`M0 ${y(average)}H${W}`} stroke={ink(.45)} stroke-width="1.5" stroke-dasharray="4 5" />
        </>}
      </svg>
    </div>
    <div class="row caption m" style={{ gap: 14, minHeight: 34, whiteSpace: 'nowrap' }}>
      {total ? <>{key(past ? wideMonth(past) : 'This month', 'var(--ink)')}
        <MonthDropdown choice={choice} class="inner pill caption" style={{ color: 'var(--ink)', minHeight: 34, gap: 6, padding: '0 12px' }} label={isOpen => <>{key(earlier, ink(.28))}<Chevron open={isOpen} /></>} /></>
        : <>{!past && key('Today', 'var(--ink)')}{key(`Average ${shortMoney(average)} a day`, ink(.45))}</>}
    </div>
    <Segments options={['Whole month', 'Each day'] as const} value={mode} onPick={setMode} />
  </Card>
}

// MARK: Months

/** A bar as a glass tube, filled from 0 to 1. */
const tubes = new Map<string, string>()
export const Tube = memo(({ level, on, pour }: { level: number; on: boolean; pour: string }) => {
  const at = Math.max(.03, level * .94).toFixed(3), known = tubes.get(at), d = known ?? wave(100, Number(at), 1, 1.5), id = useId()
  if (!known) tubes.set(at, d)
  return <span class="inner" style={{ display: 'block', width: 34, height: 100, borderRadius: 13, overflow: 'hidden' }}><svg key={pour} class="fill-up" width="34" height="100" viewBox="0 0 100 100" preserveAspectRatio="none">
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop style={{ stopColor: 'var(--ink)', stopOpacity: on ? .95 : .34 }} /><stop offset="1" style={{ stopColor: 'var(--ink)', stopOpacity: on ? .55 : .14 }} /></linearGradient><path d={d} fill={`url(#${id})`} /></svg></span>
})
/** Every month as a bar. Tap one to look at it. */
export function MonthBars({ months, selected, pour, onPick }: { months: MonthSum[]; selected: number; pour: string; onPick: (month: number) => void }) {
  const row = useRef<HTMLDivElement>(null), first = useRef(true), most = Math.max(...months.map(m => m.paise), 1)
  // The month being looked at is always in sight.
  useLayoutEffect(() => {
    const el = row.current!, i = months.findIndex(m => m.start === selected), one = el.clientWidth / 6
    el.scrollTo({ left: (i + .5) * one - el.clientWidth / 2, behavior: first.current ? 'instant' : 'smooth' }); first.current = false
  }, [selected, months.length])
  return <div ref={row} class="row side" style={{ position: 'relative' }}>{months.map(m => {
    const on = m.start === selected
    return <Button key={m.start} label={`${monthYear(m.start)}, ${money(m.paise)}`} aria-pressed={on} class="col" style={{ flex: '0 0 16.6667%', minWidth: 0, alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }} onClick={() => onPick(m.start)}>
      <span class="small b" style={{ opacity: on ? 1 : 0, height: 16, fontSize: onPhone(200) < 140 ? 12 : undefined }}>{shortMoney(m.paise)}</span><Tube level={m.paise / most} on={on} pour={pour} /><span class={cx('caption', on ? 'b' : 'm')}>{shortMonthName(m.start)}</span></Button>
  })}</div>
}

/** The last months as bars with a limit drawn through them. What went past it is red. Tap a month to use its amount. */
export function LimitChart({ months, limit, onPick }: { months: MonthSum[]; limit: number; onPick: (paise: number) => void }) {
  const most = Math.max(...months.map(m => m.paise), limit, 1) * 1.06, part = (p: number) => `${p / most * 100}%`
  return <div class="col" style={{ gap: 6 }}>
    <div class="row limit-bars" style={{ position: 'relative', gap: 8, alignItems: 'stretch' }}>
      {months.map((m, i) => <Button key={m.start} label={`${dayOf(m.start) > 1 ? `From ${dayMonth(m.start, true)}` : wideMonth(m.start)}, ${money(m.paise)}`} style={{ flex: '1 1 0', position: 'relative' }} onClick={() => { if (m.paise) onPick(m.paise) }}>
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: part(m.paise), minHeight: 4, borderRadius: 9, overflow: 'hidden', background: ink(i === months.length - 1 ? .16 : .4), transition: 'height calc(.28s * var(--span)) var(--snappy)' }}>
          {limit > 0 && m.paise > limit && <span style={{ position: 'absolute', top: 0, left: 0, right: 0, height: `${(m.paise - limit) / m.paise * 100}%`, background: 'var(--over)', transition: 'height calc(.28s * var(--span)) var(--snappy)' }} />}</span></Button>)}
      {limit > 0 && <span style={{ position: 'absolute', left: 0, right: 0, bottom: part(limit), height: 2, marginBottom: -1, borderRadius: 1, background: 'var(--ink)', boxShadow: '0 0 2px var(--background)', transition: 'bottom calc(.28s * var(--span)) var(--snappy)', pointerEvents: 'none' }} />}
    </div>
    <div class="row caption center" style={{ gap: 8 }}>{months.map(m => <span key={m.start} class="col" style={{ flex: '1 1 0', minWidth: 0, whiteSpace: 'nowrap', lineHeight: 1.22 }}><span class={limit > 0 && m.paise > limit ? 'red' : ''}>{shortMoney(m.paise)}</span><span class="m">{dayOf(m.start) > 1 ? dayMonth(m.start) : wideMonth(m.start).slice(0, 3)}</span></span>)}</div>
  </div>
}

// MARK: Days

/** One bar for each day of a month, or each month of a year. Slide a finger across, or tap one. Choosing the same one again goes back to all of them. */
export function DayRibbon({ values, selected, end, label, onPick }: { values: number[]; selected?: number | undefined; end: number; label: (i: number) => string; onPick: (i: number | undefined) => void }) {
  const most = Math.max(...values, 1), n = values.length, across = useAcross((part, tap) => {
    const i = clamp(Math.floor(part * n), 0, n - 1)
    if (tap) { if (i < end) onPick(i === selected ? undefined : i) } else if (Math.min(i, end - 1) !== selected) onPick(Math.min(i, end - 1))
  })
  return <div class="row" {...across} style={{ ...across.style, height: 65, alignItems: 'stretch' }}>{values.map((v, i) => {
    const on = i === selected, coming = i >= end
    return <span key={i} class="col" style={{ flex: '1 1 0', minWidth: 0, alignItems: 'center', gap: 5 }}>
      <span class="row" style={{ height: 46, width: '100%', alignItems: 'flex-end', justifyContent: 'center' }}><span style={{ width: `clamp(4px, 62%, 18px)`, height: v ? Math.max(7, 46 * Math.sqrt(v / most)) : 4, borderRadius: 9, background: ink(on ? 1 : coming ? .08 : selected === undefined ? .32 : .18), transition: 'height var(--quick), background calc(.15s * var(--pace))' }} /></span>
      <span class={cx('caption', on ? 'b' : 'm')} style={{ height: 14, whiteSpace: 'nowrap' }}>{on || selected === undefined || Math.abs(i - selected) > 1 ? label(i) : ''}</span>
    </span>
  })}</div>
}

/** A month grid. Each day shows what was spent, in a stronger colour for more. Tap a day to read it, then open its expenses. */
export function DayCalendar({ month, days, color, open }: { month: number; days: number[]; color: string; open: (day: number) => void }) {
  const [day, setDay] = useState<number>(), most = Math.max(...days, 1), now = Date.now(), dark = isDark.value ? .55 : 1, spent = day ? days[day - 1]! : 0
  return <>
    <MonthGrid month={month} cell={(at, d) => {
      const paise = days[d - 1]!, future = at > now
      // Square root, so one big day does not make every other day look empty.
      return <Button key={d} disabled={future} label={`${dayTitle(at)}, ${paise ? money(paise) : 'no spending'}`} class="col" style={{ height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', color: paise ? 'var(--ink)' : future ? see('var(--muted)', .45) : 'var(--muted)', background: paise ? see(color, (.25 + .75 * Math.sqrt(paise / most)) * dark) : 'none', boxShadow: day === d ? 'inset 0 0 0 2px var(--ink)' : 'none' }} onClick={() => setDay(day === d ? undefined : d)}>
        <span class="small b">{d}</span><span class="caption" style={{ height: 14 }}>{paise ? shortMoney(paise).slice(1) : ''}</span></Button>
    }} />
    {/* Always there, so the page does not jump when a day is tapped. */}
    <Button class="inner tile row small" style={{ gap: 8, minHeight: 44, padding: '0 14px' }} onClick={() => { if (day && spent) open(day) }}>
      <span class={cx('grow', !day && 'm')}>{day ? dayTitle(addDays(monthRange(month).from, day - 1)) : 'Tap a day to open it'}</span>{day && <><span class="b">{spent ? money(spent) : 'No spending'}</span>{spent > 0 && <Sign name="right" size={11} weight={1.7} />}</>}</Button>
  </>
}

// MARK: Where it went

/** One category, or the rest, on a dial. */
export interface DialPart { id: string; name: string; paise: number; color: string }
/** A budget as a ring: the used part, split by where the money went. The empty part is what is left. */
export function Dial({ parts, limit, picked, onPick, pour, children }: { parts: DialPart[]; limit?: number | undefined; picked: string | undefined; onPick: (id: string) => void; pour: string; children: ComponentChildren }) {
  const total = parts.reduce((s, p) => s + p.paise, 0), whole = Math.max(limit ?? 0, total, 1), id = useId(), size = 244, r = (size - 15) / 2, c = size / 2
  const at = (turn: number, radius: number) => { const a = turn * 2 * Math.PI - Math.PI / 2; return `${(c + radius * Math.cos(a)).toFixed(2)} ${(c + radius * Math.sin(a)).toFixed(2)}` }
  // Room for the soft corners and the gap, in turns. Very small parts stay visible as a dot.
  const edge = 3.5 / (2 * Math.PI * r)
  let sum = 0
  const arcs = parts.filter(p => p.paise > 0).map(p => { const from = sum; sum += p.paise / whole; return { p, from: from + edge, to: Math.max(sum - edge, from + edge + .0005) } })
  return <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
    <svg width={size} height={size} style={{ overflow: 'visible' }}>
      <defs>{arcs.map(({ p }, i) => <linearGradient key={p.id} id={id + i} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={size}><stop style={{ stopColor: `color-mix(in srgb, ${p.color} 82%, white)` }} /><stop offset="1" style={{ stopColor: p.color }} /></linearGradient>)}
        <mask id={id} maskUnits="userSpaceOnUse" x="-10" y="-10" width={size + 20} height={size + 20}><circle key={pour} class="ring" cx={c} cy={c} r={r} fill="none" stroke="#fff" stroke-width="34" pathLength={1} stroke-dasharray="1 1" transform={`rotate(-90 ${c} ${c})`} /></mask></defs>
      <circle cx={c} cy={c} r={r} fill="none" stroke={ink(.08)} stroke-width="15" />
      <g mask={`url(#${id})`}>
        {arcs.map(({ p, from, to }, i) => { const big = to - from > .5 ? 1 : 0; return <path key={p.id} d={`M${at(from, r + 5)}A${r + 5} ${r + 5} 0 ${big} 1 ${at(to, r + 5)}L${at(to, r - 5)}A${r - 5} ${r - 5} 0 ${big} 0 ${at(from, r - 5)}Z`} fill={`url(#${id + i})`} stroke={`url(#${id + i})`} stroke-width="5" stroke-linejoin="round" style={{ opacity: !picked || picked === p.id ? 1 : .25, transition: 'opacity var(--quick)' }} /> })}
        {/* Where the limit was, once the ring is more than full. */}
        {limit !== undefined && total > limit && <g transform={`rotate(${360 * limit / whole} ${c} ${c})`}><rect x={c - 2.5} y="-2" width="5" height="19" fill="var(--background)" /><rect x={c - 1.25} y="-6" width="2.5" height="27" rx="1.25" fill="var(--over)" /></g>}
      </g>
      {/* Easier to hit than it looks. */}
      {arcs.map(({ p, from, to }) => <path key={p.id} role="button" aria-label={`${p.name}, ${money(p.paise)}`} d={`M${at(from, r)}A${r} ${r} 0 ${to - from > .5 ? 1 : 0} 1 ${at(to, r)}`} fill="none" stroke="transparent" stroke-width="31" style={{ cursor: 'pointer' }} onClick={() => onPick(p.id)} />)}
    </svg>
    <div style={{ position: 'absolute', left: 26, top: 26, width: 192, height: 192, borderRadius: '50%' }}>{children}</div>
  </div>
}

/** One glass for each category, the biggest first, filled with its part of all spending. Tap one to follow it through the page. */
export function CategoryGlasses({ parts, selected, pour, onPick }: { parts: CategoryTotal[]; selected: string | undefined; pour: string; onPick: (id: string) => void }) {
  const [all, setAll] = useState(false), few = 4
  // A picked one stays in sight even in the short list.
  const shown = all ? parts : parts.filter((p, i) => i < few || p.id === selected)
  return <div class="col" style={{ gap: 10 }}>
    <div class="grid2" style={{ gap: 10 }}>{shown.map(p => {
      const c = store.category(p.id), on = p.id === selected
      return <Button key={p.id} aria-pressed={on} class={cx('glass card', on && 'lit')} style={{ height: 118, overflow: 'hidden', opacity: !selected || on ? 1 : .45 }} onClick={() => onPick(p.id)}>
        <Pour h={118} level={p.share} color={colour(hexOf(c))} calm={3} pour={pour} ms={700} />
        <span class="col" style={{ position: 'relative', height: '100%', padding: 13, gap: 1, whiteSpace: 'nowrap' }}>
          <span class="row" style={{ alignItems: 'flex-start' }}><CategoryIcon category={c} size={38} /><span class="grow" /><span class="small soft s75" style={{ paddingTop: 2 }}>{p.share < .01 ? '<1%' : `${Math.round(p.share * 100)}%`}</span></span>
          <span class="grow" /><span class="small one">{c?.name ?? 'Unknown'}</span><span class="heading b">{money(p.paise)}</span></span></Button>
    })}</div>
    {parts.length > few && <ShowAll all={all} pill onClick={() => setAll(!all)} />}
  </div>
}

export interface SplitPart { id: string; name: string; paise: number; color: string; open: () => void }
/** One whole in parts: a single bar, and a line for each part that opens its expenses. */
export function SplitCard({ title, parts, pour }: { title: string; parts: SplitPart[]; pour: string }) {
  const [all, setAll] = useState(false), shown = parts.filter(p => p.paise > 0), few = 5
  if (!shown.length) return null
  return <Card title={title}>
    <div key={pour} class="row draw" style={{ gap: 3, height: 14, margin: '4px 0' }} aria-hidden="true">{shown.map(p => <span key={p.id} style={{ flex: `${p.paise} 1 0`, minWidth: 4, height: 14, borderRadius: 7, background: p.color }} />)}</div>
    {(all ? shown : shown.slice(0, few)).map(p => <Button key={p.id} class="row" style={{ gap: 10, minHeight: 44 }} onClick={p.open}><span style={{ width: 12, height: 12, borderRadius: 6, background: p.color, flex: 'none' }} /><span class="one grow">{p.name}</span><span class="b">{money(p.paise)}</span><span class="m"><Sign name="right" size={11} weight={1.7} /></span></Button>)}
    {shown.length > few && <ShowAll all={all} onClick={() => setAll(!all)} />}
  </Card>
}
export { boxOf, monthName }
