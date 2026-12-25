import { useEffect, useId, useRef } from 'preact/hooks'
import { wideMonth } from '../core/dates.ts'
import { budgetPace, warning, type CardBudget } from '../core/insights.ts'
import { hexOf, type Budget } from '../core/model.ts'
import { lengthName } from '../core/plan.ts'
import { money, shortMoney, whole } from '../core/money.ts'
import { settings, store } from './app.ts'
import { dash, glide } from './motion.ts'
import { Amount, AppIcon, BudgetPicture, cx, hexOfChoice, Sign } from './parts.tsx'
import { colour } from './theme.ts'

const steps = 44
/** Something poured in, from 0 (empty) to 1 (full), in a box of 100 wide and `h` high. */
export function wave(h: number, level: number, phase: number, calm: number) {
  if (level <= .001) return ''
  // Highest halfway up, so it moves like something poured.
  const high = calm + 9 * Math.sin(Math.PI * Math.min(Math.max(phase, 0), 1)), top = h - (h + high) * level
  let d = `M0 ${h}`
  for (let i = 0; i <= steps; i++) d += `L${(i * 100 / steps).toFixed(1)} ${(top + high * Math.sin((i / steps * 1.2 + phase * 1.6) * 2 * Math.PI)).toFixed(2)}`
  return d + `L102 ${top.toFixed(2)}V${h}Z`
}

/**
 * What is left of a budget, as liquid. With `pour` it is poured in when it opens, again when `pour` changes.
 * A new level glides there, and `stir` counting up lets a wave run through.
 */
export function Pour({ h, level, over, color, calm = 3.5, pour, stir = 0, ms = 900 }: { h: number; level: number; over?: boolean; color: string; calm?: number; pour?: string; stir?: number; ms?: number }) {
  const id = useId(), back = useRef<SVGPathElement>(null), front = useRef<SVGPathElement>(null), red = useRef<SVGRectElement>(null)
  const now = useRef({ level, progress: pour === undefined ? 1 : 0, stir })
  const draw = () => {
    // A last step can still come while the page is closing.
    if (!back.current) return
    const { level, progress } = now.current
    back.current!.setAttribute('d', wave(h, level * progress, progress + .35, calm * 1.2))
    front.current!.setAttribute('d', wave(h, level * progress, progress, calm))
    red.current!.style.opacity = String(progress)
  }
  useEffect(() => { if (pour === undefined) return; return glide(0, 1, ms, v => { now.current.progress = v; draw() }) }, [pour])
  useEffect(() => glide(now.current.level, level, ms, v => { now.current.level = v; draw() }), [level, h, calm])
  useEffect(() => {
    if (stir === now.current.stir) return
    // One whole turn, so it ends exactly as it began.
    now.current.stir = stir
    return glide(0, 1, 1100, v => { if (!back.current) return; const { level, progress } = now.current, high = calm + 6 * Math.sin(Math.PI * v); back.current!.setAttribute('d', wave(h, level * progress, 1 + v * 1.25 + .35, high * 1.2)); front.current!.setAttribute('d', wave(h, level * progress, 1 + v * 1.25, high)) })
  }, [stir])
  return <span class="pour" aria-hidden="true"><svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}><stop style={{ stopColor: color, stopOpacity: .55 }} /><stop offset="1" style={{ stopColor: color, stopOpacity: .16 }} /></linearGradient>
      <linearGradient id={id + 'r'} x1="0" y1="0" x2="0" y2="1"><stop style={{ stopColor: 'var(--over)', stopOpacity: 0 }} /><stop offset="1" style={{ stopColor: 'var(--over)', stopOpacity: .24 }} /></linearGradient>
    </defs>
    <path ref={back} style={{ fill: color, opacity: .2 }} /><path ref={front} fill={`url(#${id})`} />
    <rect ref={red} width="100" height={h} fill={over ? `url(#${id}r)` : 'none'} />
  </svg></span>
}

/** A still or rising liquid in one colour, for buttons and bars. */
export function Liquid({ h, level, phase = 0, calm = 2, top, bottom, spring, ms = 500 }: { h: number; level: number; phase?: number; calm?: number; top: string; bottom: string; spring?: boolean; ms?: number }) {
  const id = useId(), line = useRef<SVGPathElement>(null), now = useRef({ level: 0, phase })
  useEffect(() => {
    const from = { ...now.current }
    const set = (v: number) => { now.current = { level: from.level + (level - from.level) * v, phase: from.phase + (phase - from.phase) * v }; line.current?.setAttribute('d', wave(h, now.current.level, now.current.phase, calm)) }
    return spring ? glide(0, 1, ms, set, .4) : dash(0, 1, ms, set)
  }, [level, phase, h])
  return <span class="pour" aria-hidden="true"><svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}><stop style={{ stopColor: top }} /><stop offset="1" style={{ stopColor: bottom }} /></linearGradient>
    <path ref={line} fill={`url(#${id})`} />
  </svg></span>
}

// MARK: Budgets as a glass

export const hexOfBudget = (b: Budget) => b.categoryID ? hexOf(store.category(b.categoryID)) : b.person ? hexOfChoice(b.person) : 0xC5B4FF
/** "Wife", "Groceries", or "Food for Home". */
export function titleOf(categoryID: string | undefined, person: string | undefined) {
  const someone = person && store.name('people', person)
  return categoryID ? store.name('categories', categoryID) + (someone ? ` for ${someone}` : '') : someone || 'All'
}

/** The same for a budget. One for all says so, as it stands next to someone's own: "Groceries for All". */
export const budgetTitle = (categoryID: string | undefined, person: string | undefined) =>
  titleOf(categoryID, person) + (categoryID && !person && store.active('people').length > 1 ? ' for All' : '')

/** "₹1,547 left", in small under the name of a card. A budget for all says "All: ₹851 over". The narrowest cards leave the last word to the colour. */
export const CardBudgetNote = ({ card, narrow }: { card: CardBudget; narrow?: boolean }) => {
  const all = !card.budget.person && store.active('people').length > 1, amount = shortMoney(Math.abs(card.left)), word = card.over ? 'over' : 'left'
  return (
<span class={cx('caption', card.over ? 'red' : 'soft s75')} style={{ whiteSpace: 'nowrap', lineHeight: 1.15 }}>{all ? `All: ${amount}${narrow ? '' : ` ${word}`}` : `${amount} ${word}`}</span>)
}

/** A budget as a glass that starts full and empties as you spend. */
export function BudgetGlass({ budget: b, wide, pour, now }: { budget: Budget; wide?: boolean; pour: string; now: number }) {
  const pace = budgetPace(store, b, now), over = pace.left < 0, warn = warning(store, b, settings.warnAt.value, now), h = wide ? 188 : 152
  const picture = <BudgetPicture categoryID={b.categoryID} person={b.person} size={40} />, amount = Math.abs(pace.left)
  return <>
    <Pour h={h} level={Math.max(pace.left, 0) / Math.max(b.paise, 1)} over={over} color={colour(hexOfBudget(b))} calm={wide ? 5 : 3.5} pour={pour} />
    <div class="col" style={{ height: h, padding: wide ? 18 : 14, gap: wide ? 0 : 1, position: 'relative', whiteSpace: 'nowrap', textAlign: 'left' }}>
      {wide ? <>
        <div class="row" style={{ gap: 11 }}>{picture}
          <span class="col grow" style={{ gap: 1 }}><span class="b one">{b.categoryID ? budgetTitle(b.categoryID, b.person) : 'All spending'}</span><span class="small m">{b.period === 1 ? wideMonth(now) : lengthName(b)}</span></span>
          <span class={cx('small', over ? 'red' : 'm')}>{{ over: 'Over', fast: 'Going fast', onTrack: 'On track' }[pace.state]}</span>
        </div>
        <span class="grow" />
        <span class={cx('small', over ? 'red' : 'soft s80')}>{over ? 'Over by' : 'Left'}</span>
        <Amount paise={amount} size={42} max={300} class={over ? 'red' : ''} />
        <div class="row small soft s80"><span class="grow">of {money(b.paise)}</span><span>{pace.aDay > 0 ? `${money(pace.aDay)} a day is safe` : `${pace.daysLeft} ${pace.daysLeft === 1 ? 'day' : 'days'} to go`}</span></div>
      </> : <>
        <div class="row" style={{ alignItems: 'flex-start' }}>{picture}<span class="grow" />
          {warn && <span class="circle" style={{ width: 25, height: 25, background: over ? 'var(--over)' : 'color-mix(in srgb, var(--ink) 14%, transparent)', color: over ? 'var(--background)' : 'var(--ink)' }}>{over ? <Sign name="alert" size={12} weight={2} /> : <AppIcon name="bell" size={14} glow="transparent" />}</span>}
        </div>
        <span class="grow" />
        <span class="small one">{b.categoryID ? store.name('categories', b.categoryID) : 'All spending'}</span>
        <span class={cx('heading b', over && 'red')}>{whole(amount)} {over ? 'over' : 'left'}</span>
        <span class="caption soft s80">of {money(b.paise)}{b.period === 1 ? '' : `, ${b.period ? lengthName(b).toLowerCase() : lengthName(b)}`}</span>
      </>}
    </div>
  </>
}
