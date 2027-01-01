import { useEnter, useLanded } from '../ui/flow.ts'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { addMonths, dayOf, dayRange, monthName, monthRange, shortMonthName, wideMonth, year } from '../core/dates.ts'
import { newFilter } from '../core/filter.ts'
import { cardBudget, comparison, overallBudget, spentOf, togetherID } from '../core/insights.ts'
import { hexOf, type Category } from '../core/model.ts'
import { daysOf, limitNote } from '../core/plan.ts'
import { money, shortMoney, whole } from '../core/money.ts'
import { account, status } from '../online/account.ts'
import { across, add, room, wide, addFor, boxOf, cardsPerRow, demo, homeTops, isAll, originOf, present, screen, settings, show, showExpenses, someone, store, suggestedCounts, type Origin } from '../ui/app.ts'
import { menu, PersonPicker } from '../ui/dropdown.tsx'
import { CardBudgetNote, Pour } from '../ui/liquid.tsx'
import { useHold } from '../ui/motion.ts'
import { useReorder } from '../ui/move.tsx'
import { Amount, AppIcon, Button, CategoryIcon, cx, fit, Glow, hexOfChoice, IconTile, Pill, Segments, SheetBar, Sign } from '../ui/parts.tsx'
import { lastMonth, lastYear, openReview, openYear, reviewName, reviewOnHome, yearName, yearOnHome } from '../ui/review.ts'
import { colour, ink, see, surface } from '../ui/theme.ts'
import { TopBar } from '../ui/topbar.tsx'
import { AddCategory, CategoryEditor } from './category.tsx'
import { Settings } from './settings.tsx'

// MARK: The top: the whole month, what is left, and today

interface HomeMoney { month: number; /** When the budget starts on another day than the 1st: what was spent on its days. */ own?: { days: string; paise: number; until: string }; today: number; budget: boolean; left: number; over: boolean; share: number; ofLimit?: string }
function homeMoney(person: string | undefined, now: number): HomeMoney {
  const budget = overallBudget(store, person, now), used = budget ? spentOf(store, budget, now) : 0, limit = Math.max(budget?.paise ?? 0, 1), left = limit - used, whose = person ? { person } : {}
  return {
    month: store.spentOn({ range: monthRange(now), ...whose }), ...(budget?.day ? { own: { days: daysOf(budget, now), paise: used, until: limitNote(budget, now) } } : {}), today: store.spentOn({ range: dayRange(now), ...whose }), budget: !!budget, left, over: !!budget && left < 0, share: used / limit,
    // A budget for longer than a month says so.
    ...(budget ? { ofLimit: `of ${money(budget.paise)}${budget.id === togetherID ? ' together' : budget.day ? '' : limitNote(budget, now)}` } : {}),
  }
}
type Part = 'month' | 'left' | 'today'
interface TopProps { money: HomeMoney; name: string; person: string | undefined; now: number; color: string; stir: number; pour: string; open: (part: Part) => void }

/** A name with its amount under it. A small space cannot hold lakhs in full. */
const Figure = ({ name, paise, right, red, max = 77 }: { name: string; paise: number; right?: boolean; red?: boolean; max?: number }) =>
  <span class={cx('col', red && 'red')} style={{ gap: 1, alignItems: right ? 'flex-end' : 'flex-start' }}><span class="small soft">{name}</span><Amount text={Math.abs(paise) < 10_000_000 ? money(paise) : shortMoney(paise)} size={20} max={max} roll /></span>
/** What is left of the budget, how much it is over, or a way to set one. */
const LeftFigure = ({ money: m, onLiquid, max }: { money: HomeMoney; onLiquid?: boolean; max?: number }) => m.budget
  ? <Figure name={m.over ? 'Over' : 'Left'} paise={Math.abs(m.left)} red={m.over && !onLiquid} {...(max ? { max } : {})} />
  : <span class="col" style={{ gap: 3 }}><span class="small soft">Budget</span><span class="b">Set one</span></span>

/** A glass ball that fills as you spend. Over the budget it is full of red. */
function Ball({ money: m, name, color, stir, pour, open }: TopProps) {
  // The smallest screens get a smaller ball, or what stands beside it would not fit.
  const wide = Math.min(document.getElementById('app')!.offsetWidth, innerWidth), size = wide < 350 ? 156 : 186, max = Math.min(77, (wide - size) / 2 - 26.5)
  return <div class="row" style={{ gap: 6, padding: '0 6px', height: 186 }}>
    <Button style={{ flex: 1, minHeight: 80, textAlign: 'left' }} onClick={() => open('left')}><LeftFigure money={m} max={max} /></Button>
    <Button class="glass circle" style={{ width: size, height: size, flex: 'none', overflow: 'hidden' }} onClick={() => open('month')}>
      {m.budget && <Pour h={size} level={Math.min(m.share, 1) * .92} over={m.over} color={color} calm={5} pour={pour} stir={stir} ms={800} />}
      <span class="col center" style={{ position: 'relative', gap: 2, alignItems: 'center', whiteSpace: 'nowrap' }}>
        <span class="small soft s80">{m.own?.days ?? name}</span><Amount paise={m.own?.paise ?? m.month} size={34} max={size - 30} roll />{m.ofLimit && <span class="small soft s80" style={{ fontSize: fit(m.ofLimit, 13.5, size - 36) }}>{m.ofLimit}</span>}
      </span>
    </Button>
    <Button class="row" style={{ flex: 1, minHeight: 80, justifyContent: 'flex-end' }} onClick={() => open('today')}><Figure name="Today" paise={m.today} right max={max} /></Button>
  </div>
}
/** One large glass for the month, and two small ones for what is left and for today. */
function Glasses({ money: m, name, color, stir, pour, open }: TopProps) {
  const small = { height: 81, padding: '0 16px', overflow: 'hidden', width: '100%' }
  return <div class="row" style={{ gap: 10, height: 172 }}>
    <Button class="glass card col grow" style={{ height: 172, padding: 18, gap: 2, whiteSpace: 'nowrap' }} onClick={() => open('month')}>
      <span class="small soft one" style={{ fontSize: fit(m.own?.days ?? `Spent in ${name}`, 13.5, wide.value < 393 ? wide.value - 230 : 999) }}>{m.own?.days ?? `Spent in ${name}`}</span><span class="grow" /><Amount paise={m.own?.paise ?? m.month} size={40} max={across(175)} roll />{m.ofLimit && <span class="small soft one">{m.ofLimit}</span>}
    </Button>
    <div class="col" style={{ gap: 10, width: 138, flex: 'none' }}>
      <Button class="glass card row" style={small} onClick={() => open('left')}>
        {/* What is left. Over the budget there is nothing left, so it is full of red instead. */}
        {m.budget && <Pour h={81} level={m.over ? .86 : 1 - m.share} over={m.over} color={color} pour={pour} stir={stir} ms={800} />}
        <span style={{ position: 'relative' }}><LeftFigure money={m} onLiquid max={106} /></span>
      </Button>
      <Button class="glass card row" style={small} onClick={() => open('today')}><Figure name="Today" paise={m.today} max={106} /></Button>
    </div>
  </div>
}
export const lineHeight = 222
/** This month as a line, always with last month's behind it. */
function LineTop({ money: m, name, person, now, color, pour, open }: TopProps) {
  const r = comparison(store, now, { kind: 'last' }, person, undefined, now), adding = (days: number[]) => { let sum = 0; return days.map(d => sum += d) }
  const mine = adding(r.days), last = r.months ? adding(r.usualDays) : [], top = Math.max(mine.at(-1) ?? 0, last.at(-1) ?? 0, 1), W = 361, H = 72, count = Math.max(last.length, 31)
  const place = (v: number, i: number) => `${(W * i / (count - 1)).toFixed(1)} ${(H - 3 - (H - 14) * v / top).toFixed(1)}`, line = (all: number[]) => all.length ? 'M' + all.map(place).join('L') : '', end = mine.length ? place(mine.at(-1)!, mine.length - 1).split(' ') : undefined
  const before = addMonths(monthRange(now).from, -1), days = `1–${Math.min(dayOf(now), r.usualDays.length)} ${shortMonthName(before)}`, more = Math.abs(r.more)
  const said = more < 100 ? `The same as ${days}` : `${whole(more)} ${r.more > 0 ? 'more' : 'less'} than ${days}`
  const dash = (color: string, left = 0) => <span style={{ width: 14, height: 3, borderRadius: 2, background: color, marginLeft: left, flex: 'none' }} />
  return <div class="glass card col" style={{ height: lineHeight, padding: 18, gap: 3 }}>
    <svg key={pour} class="draw" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, width: '100%', bottom: 40, height: H, overflow: 'visible' }} aria-hidden="true">
      <defs><linearGradient id="under" x1="0" y1="0" x2="0" y2="1"><stop style={{ stopColor: color, stopOpacity: .4 }} /><stop offset="1" style={{ stopColor: color, stopOpacity: .02 }} /></linearGradient></defs>
      <path d={line(last)} fill="none" stroke={ink(.4)} stroke-width="2" stroke-linejoin="round" />
      {end && <><path d={`${line(mine)}L${end[0]} ${H}L0 ${H}Z`} fill="url(#under)" /><path d={line(mine)} fill="none" stroke={color} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /><circle cx={end[0]} cy={end[1]} r="4.5" fill="var(--ink)" /></>}
    </svg>
    <div class="row" style={{ alignItems: 'flex-start', position: 'relative' }}>
      <Button class="col grow" onClick={() => open('month')}><span class="small soft">Spent in {name}</span><Amount paise={m.month} size={42} max={across(230)} roll /></Button>
      <Button onClick={() => open('today')}><Figure name="Today" paise={m.today} right max={90} /></Button>
    </div>
    <Button class="row" style={{ gap: 5, whiteSpace: 'nowrap', position: 'relative' }} onClick={() => open('left')}>{m.ofLimit ? <><span class={cx('b', m.over && 'red')}>{money(Math.abs(m.left))} {m.over ? 'over' : 'left'}</span><span class="small soft one">{m.ofLimit}{m.own?.until}</span></> : <span class="b">Set a budget</span>}</Button>
    <button type="button" aria-hidden="true" tabIndex={-1} class="grow" style={{ position: 'relative' }} onClick={() => open('month')} />
    {r.months > 0 && <div class="row small soft" style={{ gap: 6, whiteSpace: 'nowrap', position: 'relative' }}>{dash(color)}{shortMonthName(now)}{dash(ink(.4), 6)}{shortMonthName(before)}<span class="grow" /><span style={{ color: 'var(--ink)', fontSize: fit(said, 13.5, across(195)) }}>{said}</span></div>}
  </div>
}
/** The top of Home, in the look chosen in Settings. Liquid pours in when it opens or the person changes, and a wave runs through it when you save. */
export function HomeTop({ person, open }: { person: string | undefined; open: (part: Part) => void }) {
  const now = Date.now(), first = useRef(store.revision.value), { m, stir } = useLanded({ m: homeMoney(person, now), stir: store.revision.value - first.current }, String(person)), style = settings.homeTop.value, Look = { Ball, Glasses, Line: LineTop }[style]
  return <Look money={m} name={monthName(now)} person={person} now={now} color={m.over ? 'var(--over)' : colour(hexOfChoice(person))} stir={stir} pour={String(person)} open={open} />
}

/** Only on a phone with nothing on it yet: a new one, or after the app was deleted. */
const Welcome = () => <Button class="glass card row" style={{ gap: 12, minHeight: 64, padding: '0 18px 0 14px', flex: 'none' }} onClick={() => present(close => <Settings close={close} page="account" />)}>
  <IconTile name="restore" hex={0xA9CFFF} /><span class="col grow" style={{ gap: 1 }}><span class="b one">Used Kosh before?</span><span class="small m one">Sign in to get your expenses back</span></span><span class="m"><Sign name="right" size={12} weight={1.7} /></span>
</Button>
/** Signed in on an empty phone: says that the expenses are on their way, so nobody thinks they are lost. */
const Coming = () => <div class="glass card row fade" role="status" style={{ gap: 12, minHeight: 64, padding: '0 18px 0 14px', flex: 'none' }}>
  <IconTile name="restore" hex={0xA9CFFF} /><span class="col grow" style={{ gap: 1 }}><span class="b one">Getting your expenses</span><span class="small m one">{status.value === 'offline' ? 'They come when there is internet' : 'They show here in a moment'}</span></span>
</div>

// MARK: Cards

/** The categories you use most, in their own panel above the normal cards. */
function Suggested({ person, categories, open, onHold }: { person: string | undefined; categories: Category[]; open: (c: Category, origin: Origin) => void; onHold: (c: Category) => void }) {
  // Up to 4 in one row, more in two rows.
  const rows = categories.length > 4 ? 2 : 1, perRow = Math.ceil(categories.length / rows)
  return <div class="glass card col" style={{ padding: '10px 8px 8px', gap: 7, flex: 'none' }}>
    <span class="row small b m" style={{ gap: 7, height: 18, paddingLeft: 6, '--line': 'var(--muted)' } as never}><AppIcon name="suggested" size={16} glow="transparent" />Suggested</span>
    {Array.from({ length: rows }, (_, row) => <div key={row} class="row" style={{ gap: 6, alignItems: 'stretch', marginTop: row ? -1 : 0 }}>
      {categories.slice(row * perRow, (row + 1) * perRow).map(c => <SuggestedCard key={c.id} category={c} person={person} perRow={perRow} open={open} onHold={onHold} />)}
    </div>)}
  </div>
}
function SuggestedCard({ category: c, person, perRow, open, onHold }: { category: Category; person: string | undefined; perRow: number; open: (c: Category, origin: Origin) => void; onHold: (c: Category) => void }) {
  // One or two wide cards have room for the name beside the icon; otherwise it goes below.
  const beside = perRow < 3, budget = useLanded(cardBudget(store, c.id, person), (person ?? '') + c.id), size = beside ? 15 : perRow === 3 ? 13.5 : 11.5, held = useHold(400, () => onHold(c))
  return <Button data-key={c.id} class="inner tile" style={{ flex: '1 1 0', minWidth: 0, minHeight: 48, overflow: 'hidden' }} {...held} onClick={(e: MouseEvent) => open(c, originOf(e.currentTarget as Element, surface(hexOf(c)), 20))}>
    {budget && <Pour h={77} level={budget.level} over={budget.over} color={colour(hexOf(c))} calm={2.5} />}
    <span class={beside ? 'row' : 'col'} style={{ position: 'relative', gap: beside ? 10 : 3, padding: '6px 8px', alignItems: 'center' }}>
      <CategoryIcon category={c} size={beside ? 36 : 32} />
      <span class="col" style={{ minWidth: 0, maxWidth: '100%', alignItems: beside ? 'flex-start' : 'center' }}><span class="b one" style={{ fontSize: size, maxWidth: '100%', lineHeight: 1.19 }}>{c.name}</span>{budget && <CardBudgetNote card={budget} narrow={perRow > 3} />}</span>
    </span>
  </Button>
}

const gap = 5, slim = 62
/** Where each card goes, in reading order from the top left. Leftover cards share the last row; one alone becomes a slim bar. */
export function tileGrid(count: number, columns: number, W: number, H: number) {
  const rows = Math.ceil(count / columns), hasSlim = count % columns === 1, gaps = gap * Math.max(rows - 1, 0) + (hasSlim ? slim : 0), full = rows - (hasSlim ? 1 : 0)
  // Two wide columns also work as low rows with the name beside the icon.
  const least = columns === 2 ? slim : 70
  let tall = Math.min(132, (H - gaps) / Math.max(full, 1))
  if (tall < least) {
    // Not everything fits: half a card shows at the bottom, so you can see there is more.
    const whole = Math.max(1, Math.floor(H / (least + gap) - .5))
    tall = Math.min(132, Math.max(least, (H - whole * gap) / (whole + .5)))
  }
  const frames = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns), inRow = Math.min(columns, count - row * columns), width = Math.max(0, (W - gap * (inRow - 1)) / inRow)
    return { x: i % columns * (width + gap), y: row * (tall + gap), width, height: hasSlim && i === count - 1 ? slim : tall }
  })
  return { frames, height: Math.max(H, full * tall + gaps) }
}

/** On half of a screen there is no room for the cards below the rest, so all of Home scrolls. */
const half = () => room.value < -300
/** The category cards. Tap one to add an expense, hold and drag one to move it, or just hold one for the layout choices. For all they stay in place, and nothing is added. */
function Tiles({ person, cards, open, onHold }: { person: string | undefined; cards: Category[]; open: (c: Category, origin: Origin) => void; onHold: (c: Category) => void }) {
  const area = useRef<HTMLDivElement>(null), [size, setSize] = useState({ width: 0, height: 0 }), columns = settings.perRow.value
  useLayoutEffect(() => {
    const el = area.current!, measure = () => {
      // The keyboard only makes the page smaller for a moment. The cards behind stay where they are.
      if (!document.activeElement?.matches('input:not([type=checkbox])')) setSize(old => old.width === el.clientWidth && old.height === el.clientHeight ? old : { width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const grid = tileGrid(cards.length + (person ? 1 : 0), columns, size.width, size.height), byId = new Map(cards.map(c => [c.id, c])), last = grid.frames.at(-1)!
  const { order, box, bind, put } = useReorder({
    ids: cards.map(c => c.id), frames: grid.frames, fixed: !person, onHold: id => onHold(byId.get(id)!),
    // Cards that are not on this grid keep their place in the full order.
    onDrop: ids => { if (!person) return; const next = ids.values(); store.arrange(person, store.categoriesFor(person).map(c => byId.has(c.id) ? store.category(next.next().value)! : c)) },
  })
  return <div ref={area} class={grid.height > size.height + 1 ? 'scroll' : 'grow'} style={half() ? { flex: 'none', height: Math.ceil((cards.length + (person ? 1 : 0)) / columns) * 95 } : { minHeight: 0 }}>
    <div ref={box} style={{ position: 'relative', height: size.height ? grid.height : 0 }}>
      {size.width > 0 && cards.map(c => {
        const f = grid.frames[order.indexOf(c.id)] ?? last, at = put(c.id, f)
        return <div key={c.id} data-key={c.id} class={at.class} style={{ width: f.width, height: f.height, transform: at.transform }} {...bind(c.id)}><Tile category={c} person={person} width={f.width} height={f.height} open={open} /></div>
      })}
      {size.width > 0 && person && <div data-key="add" class="place" style={{ width: last.width, height: last.height, transform: `translate(${last.x}px, ${last.y}px)` }}>
        <Button label="Add a category" class="pill small b m" style={{ width: '100%', height: '100%', gap: 9 }} onClick={() => present(close => <AddCategory person={person} close={close} />)}>
          <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }} aria-hidden="true"><rect x="1" y="1" width={last.width - 2} height={last.height - 2} rx="25" fill="none" stroke={ink(.22)} stroke-width="1.5" stroke-dasharray="6 5" /></svg>
          <Sign name="plus" size={13} />Add
        </Button>
      </div>}
    </div>
  </div>
}
function Tile({ category: c, person, width, height, open }: { category: Category; person: string | undefined; width: number; height: number; open: (c: Category, origin: Origin) => void }) {
  // Low, wide cards show the name beside the icon; small ones get a smaller icon.
  const beside = height < 88 && width > 150, small = height < 88 && !beside, narrow = width < 100, budget = useLanded(cardBudget(store, c.id, person), (person ?? '') + c.id), radius = small ? 20 : 26, tint = surface(hexOf(c))
  // A long name gets smaller first, and a second line only when that is not enough.
  const size = narrow ? 11.5 : small ? 13.5 : 15, room = width - (small || narrow ? 18 : 24) - (beside ? 58 : 0), long = !small && !beside && !budget && c.name.length * size * .35 > room
  return <Button class="glass rim" style={{ width: '100%', height: '100%', borderRadius: radius, overflow: 'hidden', ...(budget ? {} : { border: '1.5px solid transparent', background: `linear-gradient(${see(tint, .72)}, ${tint}) padding-box, linear-gradient(var(--glass), var(--glass)) border-box` }) }} onClick={(e: MouseEvent) => open(c, originOf(e.currentTarget as Element, tint, radius))}>
    {/* A card with a budget is clear glass, so an empty one looks empty. */}
    {budget && <Pour h={Math.round(height)} level={budget.level} over={budget.over} color={colour(hexOf(c))} calm={2.5} />}
    <span class={beside ? 'row' : 'col'} style={{ position: 'relative', height: '100%', padding: (small || narrow ? 9 : 12) - (budget ? 0 : 1), gap: beside ? 12 : 0, alignItems: beside ? 'center' : 'flex-start', justifyContent: beside ? 'flex-start' : 'space-between' }}>
      <CategoryIcon category={c} size={small ? 30 : beside && height < 72 || budget && height < 112 ? 36 : 46} />
      <span class="col" style={{ minWidth: 0, maxWidth: '100%' }}><span class={cx('b', long ? 'two' : 'one')} style={{ fontSize: fit(c.name, size, room, .7), lineHeight: 1.19 }}>{c.name}</span>
        {/* On the smallest cards the liquid says enough. */}
        {budget && !small && <CardBudgetNote card={budget} narrow={narrow} />}</span>
    </span>
  </Button>
}

// MARK: The page

/** The opening screen: tap a category, then type the amount. The picker at the top right switches the whole page to someone else, or to everyone together. */
export function Home() {
  const person = isAll() ? undefined : someone(), suggested = store.oftenUsed(settings.suggested.value, person), ids = new Set(suggested.map(c => c.id))
  const open = (c: Category, origin: Origin) => person ? add(c.id, person, { origin }) : addFor(c.id, { origin }), hold = (category?: Category) => present(close => <HomeLayoutSheet category={category} close={close} />, { small: true }), held = useHold(500, () => hold()), below = useEnter(person)
  return <div class="page">
    <TopBar extra={<ReviewButton />}><PersonPicker value={person} onPick={show} all /></TopBar>
    <div class={cx('col grow', half() && 'pad')} style={{ gap: 10, padding: '0 16px calc(76px + 4px + var(--bottom))', minHeight: 0 }}>
      <div data-land style={{ flex: 'none' }} {...held}>
        <HomeTop person={person} open={part => { if (part === 'month') screen.value = 'Overview'; else if (part === 'left') screen.value = 'Budgets'; else showExpenses(newFilter({ when: 'day', ...(person ? { person } : {}) })) }} />
      </div>
      {!store.table.size && demo === null && (account.value === undefined ? <Welcome /> : (status.value === 'working' || status.value === 'offline') && <Coming />)}
      <div ref={below} class="col grow" style={{ gap: 10, minHeight: 0 }}>{suggested.length > 0 && <Suggested person={person} categories={suggested} open={open} onHold={hold} />}
      <Tiles key={person ?? ''} person={person} cards={store.categoriesFor(person).filter(c => !ids.has(c.id))} open={open} onHold={hold} /></div>
    </div>
  </div>
}

/** In the first days of a month: last month as a short story. In January also the year; there is one button, and it asks which. */
function ReviewButton() {
  const month = lastMonth(), at = lastYear(), one = reviewOnHome(), all = yearOnHome()
  const open = (el: Element) => { const box = boxOf(el); if (one && all) menu(el, [{ name: String(year(at)), sign: 'play', run: () => openYear(at, box) }, { name: wideMonth(month), sign: 'play', run: () => openReview(month, box) }]); else if (all) openYear(at, box); else openReview(month, box) }
  return <span class="grow">{(one || all) && <Button label={one && all ? 'Reviews' : all ? yearName(at) : reviewName(month)} data-review class="review-button circle" onClick={(e: MouseEvent) => open(e.currentTarget as Element)}><AppIcon name="review" size={22} glow={colour(0xC5B4FF)} /></Button>}</span>
}

// MARK: How Home looks

/** The look of the top of Home, with a live example of the chosen one. */
export const HomeTopOptions = () => <div class="col" style={{ gap: 10 }}>
  <span class="small m">Top of Home</span>
  <div class="col" style={{ height: lineHeight, justifyContent: 'center', pointerEvents: 'none' }}><HomeTop person={store.usable('people')} open={() => {}} /></div>
  <Segments options={homeTops} value={settings.homeTop.value} onPick={v => { settings.homeTop.value = v }} />
</div>
export const HomeLayoutOptions = () => <div class="col small" style={{ gap: 8 }}>
  <span class="m">Cards in a row</span><Segments options={cardsPerRow} value={settings.perRow.value as 3} onPick={v => { settings.perRow.value = v }} />
  <span class="m" style={{ marginTop: 8 }}>Suggested cards on top</span><Segments options={suggestedCounts} title={v => v ? String(v) : 'Off'} value={settings.suggested.value} onPick={v => { settings.suggested.value = v }} />
</div>
function HomeLayoutSheet({ category, close }: { category: Category | undefined; close: () => void }) {
  return <><Glow /><SheetBar title="Home screen" close={close} />
    <div class="scroll" style={{ flex: '0 1 auto' }}><div class="col" style={{ gap: 18, padding: '12px 16px 16px' }}>
      <HomeTopOptions /><HomeLayoutOptions /><span class="small m">{isAll() ? 'To move or change a card, choose one person first.' : 'To move a card, hold it and drag.'}</span>
      {category && !isAll() && <Pill height={52} class="b" onClick={() => { close(); present(done => <CategoryEditor category={category} close={done} />) }}><span class="one">Edit {category.name}</span></Pill>}
    </div></div></>
}
