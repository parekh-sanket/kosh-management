import { stretch } from './flow.ts'
import { moves, pause, still } from './motion.ts'
import { useSignal, type Signal } from '@preact/signals'
import { memo } from 'preact/compat'
import type { ButtonHTMLAttributes, ComponentChildren, CSSProperties, HTMLAttributes, RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { choiceIcon, grey, hexOf, nameLimit, noteLimit, shortened, type Category, type Choice } from '../core/model.ts'
import { money } from '../core/money.ts'
import { across, iPhone, store, twice, wide } from './app.ts'
import { art, path, signs } from './art.ts'
import { colour, ink, see, useGlow } from './theme.ts'

// The small pieces every page is made of. Each thing exists once.

type Style = CSSProperties
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')

// MARK: Icons

/** The colour behind an icon runs out towards the bottom right, like light. Each colour is made once. */
const paints = new Map<string, string>()
let defs: SVGSVGElement | undefined
function paint(glow: string) {
  const known = paints.get(glow)
  if (known) return known
  const svg = 'http://www.w3.org/2000/svg', id = `glow${paints.size}`, one = document.createElementNS(svg, 'linearGradient')
  if (!defs) { defs = document.createElementNS(svg, 'svg'); defs.setAttribute('style', 'position:absolute;width:0;height:0'); document.body.append(defs) }
  one.id = id; one.setAttribute('x2', '1'); one.setAttribute('y2', '1')
  for (const [at, part] of [['0', '1'], ['1', '.35']] as const) { const stop = document.createElementNS(svg, 'stop'); stop.setAttribute('offset', at); stop.style.stopColor = glow; stop.style.stopOpacity = part; one.append(stop) }
  defs.append(one)
  paints.set(glow, `url(#${id})`)
  return `url(#${id})`
}

/** The one way icons are drawn: a fine line in the text colour with a softly glowing shape behind it. */
export const AppIcon = memo(function AppIcon({ name, size = 24, glow = ink(.3) }: { name: string; size?: number; glow?: string }) {
  const [back, line, solid] = (Object.hasOwn(art, name.replace(/\.fill$/, '')) ? art[name.replace(/\.fill$/, '')] : undefined) ?? art.questionmark!
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {back ? <path d={path(back)} fill={paint(glow)} /> : <circle cx="15.9" cy="15.4" r="6.7" fill={paint(glow)} />}
    {solid && <path d={path(solid)} fill="var(--line, var(--ink))" />}
    <path d={path(line)} fill="none" stroke="var(--line, var(--ink))" stroke-width={Math.max(1.2, size / 24 * 1.55) * 24 / size} stroke-linecap="round" stroke-linejoin="round" />
  </svg>
})
/** A small sign on a button: arrows, a cross, a plus. */
export const Sign = ({ name, size = 16, weight = 1.9, class: c }: { name: string; size?: number; weight?: number; class?: string }) =>
  <svg class={c} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={path(signs[name]!)} fill="none" stroke="currentColor" stroke-width={weight * 24 / size} stroke-linecap="round" stroke-linejoin="round" /></svg>
export const Chevron = ({ open = false, size = 11 }: { open?: boolean; size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform var(--quick)' }}><path d={path(signs.down!)} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
export const Tick = ({ size = 17 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3.8 13 9.6 18.5 20.4 6.2" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" /></svg>

/** An icon on a small glassy tile, glowing in its colour. */
export const IconTile = memo(({ name, hex, size = 40 }: { name: string; hex: number; size?: number }) =>
  <span class="inner circle" style={{ width: size, height: size, borderRadius: size * .32, flex: 'none' }}><AppIcon name={name} size={size * .66} glow={colour(hex)} /></span>)
export const CategoryIcon = ({ category, size = 40 }: { category: Category | undefined; size?: number }) => <IconTile name={category?.icon ?? 'questionmark'} hex={hexOf(category)} size={size} />

const colors = [0xA9CFFF, 0xA6EBC3, 0xFFB0D2, 0xFFDF8C, 0xC5B4FF, 0x9EE4E2, 0xFFC2A0, 0xE6BBFB, 0xFFA9A6]
/** People and ways to pay get their colours in the order of their list. */
export function hexOfChoice(id: string | undefined) {
  void store.revision.value
  const i = Math.max(store.data.people.findIndex(p => p.id === id), store.data.payments.findIndex(p => p.id === id))
  return i < 0 ? grey : colors[i % colors.length]!
}
/** The colour the next one will get. */
export const nextHex = (list: 'people' | 'payments') => colors[store.data[list].length % colors.length]!
/** A person's or a way to pay's icon. Without one it means everyone. */
export function ChoiceIcon({ choice, size = 40 }: { choice: Choice | undefined; size?: number }) {
  const payment = !!choice && store.data.payments.some(p => p.id === choice.id)
  return <IconTile name={choice ? choiceIcon(choice, payment) : 'family'} hex={hexOfChoice(choice?.id)} size={size} />
}
/** The category of a budget, or else the person it is for. */
export const BudgetPicture = ({ categoryID, person, size = 38 }: { categoryID?: string | undefined; person?: string | undefined; size?: number }) =>
  categoryID ? <CategoryIcon category={store.category(categoryID)} size={size} /> : <ChoiceIcon choice={store.item('people', person)} size={size} />

// MARK: Text

/** The rupee sign and the paise stay quiet, so the rupees are what you read. With `roll`, digits that change roll in. With `typed`, each one turns into place like a wheel while you type. */
export function Amount({ text, paise, size, max, roll, typed: wheel, class: c, style }: { text?: string; paise?: number; size: number; max?: number; roll?: boolean; typed?: boolean; class?: string; style?: Style }) {
  const all = text ?? money(paise ?? 0), minus = all.startsWith('-'), [rupees = '', ...rest] = all.replace(/^-?₹/, '').split('.')
  const isPaise = rest.length > 0 && /^\d*$/.test(rest.join('.')), main = isPaise || !rest.length ? rupees : `${rupees}.${rest.join('.')}`, fraction = isPaise ? '.' + rest.join('') : ''
  // About how wide it will be, so a long amount gets smaller letters instead of being cut.
  const letters = [...main + fraction].reduce((sum, l) => sum + (/[,.]/.test(l) ? .28 : .61), .55 + (minus ? .4 : 0)), at = max ? Math.min(size, Math.max(size * .4, max / letters)) : size
  const digits = (word: string, muted?: boolean) => roll ? [...word].map((l, i) => <span key={`${word.length - i}${l}`} class={cx('roll', muted && 'm')}>{l}</span>) : muted ? <span class="m">{word}</span> : word
  const look = { fontSize: at, lineHeight: 1.19, whiteSpace: 'nowrap', letterSpacing: at > 30 ? -at * .02 : at > 18 ? -.3 : 0, ...style }, sign = <>{minus && '-'}<span class="m" style={{ fontSize: '.68em', marginRight: '.13em' }}>₹</span></>
  if (wheel) return <Wheels class={cx('b', c)} all={all} size={at} style={look} sign={sign} main={main} fraction={fraction} />
  return <span class={cx('b', c)} aria-label={all} style={look}>{sign}{digits(main)}{fraction && digits(fraction, true)}</span>
}
/** The digits before this one, which pass by on the wheel. */
const passing = (l: string) => [3, 2, 1].map(by => (Number(l) + 10 - by) % 10).join('\n')
/** Only turns when it is new. What was there when the page opened stands still. */
function Wheel({ digit, muted, turns }: { digit: string; muted: boolean | undefined; turns: boolean }) {
  const [turn] = useState(turns)
  return <span class={cx('wheel', muted && 'm')}><span class={turn ? 'turn' : ''} data-passing={turn ? passing(digit) : undefined}>{digit}</span></span>
}
/** An amount while it is typed. A new digit turns into place, a deleted one drops out, and the rest makes room. The amount itself is right at once. */
function Wheels({ all, size, sign, main, fraction, style, class: c }: { all: string; size: number; sign: ComponentChildren; main: string; fraction: string; style: Style; class: string }) {
  const box = useRef<HTMLSpanElement>(null), last = useRef<{ all: string; width: number; size: number }>(undefined), running = useRef<Animation>(undefined)
  useLayoutEffect(() => {
    const el = box.current!, old = last.current, width = el.offsetWidth
    last.current = { all, width, size }
    if (!old || old.all === all || still()) return
    // It stays in the middle, so what is there already glides aside, from wherever it is right now.
    const now = running.current?.playState === 'running' ? new DOMMatrix(getComputedStyle(el).transform) : new DOMMatrix(), scale = old.size / size * now.a, x = (width * scale - old.width * now.a) / 2 + now.e
    running.current?.cancel()
    running.current = el.animate([{ transform: `translateX(${x}px) scale(${scale})` }, { transform: 'none' }], moves(150))
    const plain = (text: string) => text.replace(/[^\d.]/g, ''), was = plain(old.all), is = plain(all)
    if (was.length !== is.length + 1 || !was.startsWith(is)) return
    const gone = document.createElement('span')
    gone.className = 'gone'; gone.dataset.digit = was.at(-1)!; gone.style.left = `${width}px`
    el.append(gone)
    gone.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(.5em)', opacity: 0 }], { duration: pause(170), easing: 'ease-in', fill: 'forwards' })
    setTimeout(() => gone.remove(), pause(170))
  }, [all, size])
  // Counted from the left, where typing starts, so a digit keeps its wheel when a comma comes in between.
  let n = 0
  const wheels = (word: string, muted?: boolean) => [...word].map((l, i) => /\d/.test(l) ? <Wheel key={`${n++}${l}`} digit={l} muted={muted} turns={!!last.current} /> : <span key={`${muted ? 'p' : ''}${l}${word.length - i}`} class={cx(muted && 'm')}>{l}</span>)
  return <span ref={box} class={c} aria-label={all} style={{ position: 'relative', display: 'inline-block', ...style }}>{sign}{wheels(main)}{fraction && wheels(fraction, true)}</span>
}
/** The size a line of text needs to fit, for words that must never be cut. */
export const fit = (text: string, size: number, width: number, least = .65) => Math.max(size * least, Math.min(size, width / (text.length * .5)))

export const EmptyNote = ({ title, text }: { title: string; text: string }) =>
  <div class="col center" style={{ gap: 6 }}><span class="heading b">{title}</span><span class="m">{text}</span></div>

// MARK: Buttons

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> & { style?: Style; label?: string; disabled?: boolean }
export const Button = ({ label, class: c, ...more }: ButtonProps) => <button type="button" aria-label={label} class={cx('press', c as string)} {...more} />
export const IconButton = ({ name, sign, icon, red, onClick }: { name: string; sign?: string; icon?: string; red?: boolean; onClick: () => void }) =>
  <Button label={name} class={cx('frost circle', red && 'red')} style={{ width: 44, height: 44, flex: 'none' }} onClick={onClick}>{icon ? <AppIcon name={icon} size={21} /> : <Sign name={sign!} size={17} />}</Button>
export const MainButton = ({ title, enabled = true, onClick }: { title: string; enabled?: boolean; onClick: () => void }) =>
  <Button disabled={!enabled} class={cx('frost pill b heading', !enabled && 'm')} style={{ width: '100%', height: 58 }} onClick={onClick}>
    <span class="pill" style={{ position: 'absolute', inset: 2, padding: '0 16px', ...(enabled ? { background: ink(.92), color: 'var(--background)' } : {}) }}><span class="one">{title}</span></span>
  </Button>
export const Pill = ({ children, height = 40, active, onClick, class: c, style, label }: { children: ComponentChildren; height?: number; active?: boolean; onClick?: () => void; class?: string; style?: Style; label?: string }) =>
  <Button {...(label ? { label } : {})} class={cx('pill', active ? 'on' : 'glass', c)} style={{ minHeight: height, padding: '0 18px', gap: 7, ...style }} {...(onClick ? { onClick } : {})}>{children}</Button>
export const RemoveButton = ({ title, onClick }: { title: string; onClick: () => void }) => <Button class="red center" style={{ width: '100%', minHeight: 44 }} onClick={onClick}>{title}</Button>
/** Goes one month, or whatever is shown, back or on. */
export const StepButton = ({ later, onClick }: { later?: boolean; onClick: (() => void) | undefined }) =>
  <Button label={later ? 'Later' : 'Earlier'} disabled={!onClick} class="circle" style={{ width: 48, height: 40, flex: 'none', opacity: onClick ? 1 : .2 }} {...(onClick ? { onClick } : {})}><Sign name={later ? 'right' : 'left'} size={15} weight={2} /></Button>
/** Does something only on two quick taps. */
export function useTwice(run: () => void) { const last = useRef(-twice); return () => { const now = performance.now(); if (now - last.current < twice) run(); last.current = now } }

// MARK: Choosing one of a few

/** The black (or white) shape behind the chosen one. It slides from one to the next. */
export function useSlider(row: RefObject<HTMLDivElement | null>, chosen: unknown) {
  const last = useRef<{ x: number; width: number; places: number[] }>(undefined)
  useLayoutEffect(() => {
    const box = row.current, back = box?.querySelector<HTMLElement>(':scope > .slider'), on = box?.querySelector<HTMLElement>(':scope > [aria-pressed=true]')
    if (!box || !back || !on) return
    const items = [...box.querySelectorAll<HTMLElement>(':scope > button')], places = items.map(i => i.offsetLeft), old = last.current, x = on.offsetLeft, width = on.offsetWidth
    // Where it is by now, when it is still on its way from the choice before.
    const from = getComputedStyle(back).transform, moved = items.map(i => new DOMMatrix(getComputedStyle(i).transform).e), wide = new DOMMatrix(from).a * (old?.width ?? width)
    back.style.transform = `translateX(${x}px)`; back.style.transformOrigin = '0 0'; back.style.width = `${width}px`
    const ease = moves(180, .15)
    if (old && old.x !== x) {
      // Place and width in one movement, so they can never come apart.
      back.animate([{ transform: `translateX(${new DOMMatrix(from).e}px) scaleX(${wide / width})` }, { transform: `translateX(${x}px) scaleX(1)` }], ease)
      items.forEach((item, i) => { const by = (old.places[i] ?? places[i]!) + moved[i]! - places[i]!; if (by && item !== on) item.animate([{ transform: `translateX(${by}px)` }, { transform: 'none' }], ease) })
    }
    last.current = { x, width, places }
  })
  void chosen
}
/** Pill switch. Every choice gets the width its name needs; when they do not all fit, it scrolls. */
export function Segments<T extends string | number>({ options, title = String, value, onPick }: { options: readonly T[]; title?: (v: T) => string; value: T; onPick: (v: T) => void }) {
  const row = useRef<HTMLDivElement>(null)
  useSlider(row, value)
  useEffect(() => { const at = row.current!.querySelector<HTMLElement>('[aria-pressed=true]'); if (at) row.current!.scrollLeft = at.offsetLeft - (row.current!.clientWidth - at.offsetWidth) / 2 }, [])
  return <div class="glass grow" style={{ borderRadius: 99, padding: 4 }}>
    <div ref={row} class="row side" style={{ borderRadius: 99, position: 'relative' }}>
      <span class="slider" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, background: 'var(--ink)' }} />
      {options.map(o => <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} class="b pill" style={{ position: 'relative', flex: '1 0 0', minWidth: 'max-content', padding: wide.value < 393 ? '0 8px' : '0 12px', height: 44, color: o === value ? 'var(--background)' : 'var(--ink)', transition: 'color calc(.15s * var(--pace))' }}>
        <span class="one" style={{ minWidth: 0, maxWidth: across(176) }}>{title(o)}</span>
      </button>)}
    </div>
  </div>
}

/** One of several, with its picture: a category, or a person (nobody means all). */
export type Badge = { category: Category } | { person: Choice | undefined }
export interface Option<T> { value: T; title: string; badge?: Badge }
export const BadgeIcon = ({ badge, size }: { badge: Badge | undefined; size: number }) => !badge ? null : 'category' in badge ? <CategoryIcon category={badge.category} size={size} /> : <ChoiceIcon choice={badge.person} size={size} />
export const categoryOptions = (all: Category[]): Option<string>[] => all.map(c => ({ value: c.id, title: c.name, badge: { category: c } }))
export const peopleOptions = (people: Choice[], all?: boolean): Option<string | undefined>[] => [...(all ? [{ value: undefined, title: 'All', badge: { person: undefined } }] : []), ...people.map(p => ({ value: p.id, title: p.name, badge: { person: p } }))]

/** Choices in one row to swipe through: one tap instead of opening a menu. The chosen one is always in view. */
export function ChipRow<T>({ options, value, onPick, reset, fade }: { options: Option<T>[]; value: T; onPick: (v: T) => void; reset?: { to: T }; fade?: boolean }) {
  const row = useRef<HTMLDivElement>(null), first = useRef(true)
  useLayoutEffect(() => {
    const at = row.current!.querySelector<HTMLElement>('[aria-pressed=true]')
    if (at) row.current!.scrollTo({ left: at.offsetLeft - (row.current!.clientWidth - at.offsetWidth) / 2, behavior: first.current ? 'instant' : 'smooth' })
    first.current = false
  }, [value])
  const mask = fade ? { WebkitMaskImage: 'linear-gradient(90deg,#000 calc(100% - 18px),transparent)', maskImage: 'linear-gradient(90deg,#000 calc(100% - 18px),transparent)', paddingRight: 18, marginRight: 0 } : {}
  return <div ref={row} class="row side" style={{ gap: 6, margin: '-1px -16px', padding: '1px 16px', position: 'relative', flex: 'none', ...mask }}>
    {options.map(o => {
      const on = o.value === value
      return <Button key={String(o.value)} aria-pressed={on} class={cx('inner small b row', on && 'lit')} style={{ flex: 'none', gap: 7, height: 40, borderRadius: on ? 20 : 20, padding: o.badge ? '0 13px 0 7px' : '0 15px' }} onClick={() => onPick(on && reset ? reset.to : o.value)}>
        <BadgeIcon badge={o.badge} size={27} />{shortened(o.title, 22)}
      </Button>
    })}
  </div>
}
/** Any number of people. None means everyone. */
export function PeopleChips({ value, onPick }: { value: string[]; onPick: (v: string[]) => void }) {
  const people = store.active('people'), chosen = people.map(p => p.id).filter(id => value.includes(id))
  const chip = (person: Choice | undefined, on: boolean, next: string[]) => <Button key={person?.id ?? ''} aria-pressed={on} class={cx('glass pill small b', on && 'lit')} style={{ gap: 8, height: 44, padding: '0 15px 0 7px', maxWidth: '100%' }} onClick={() => onPick(next)}>
    <ChoiceIcon choice={person} size={30} /><span class="one">{person?.name ?? 'All'}</span></Button>
  return <div class="row" style={{ flexWrap: 'wrap', gap: 6 }}>
    {chip(undefined, !chosen.length, [])}
    {people.map(p => { const on = chosen.includes(p.id), next = on ? chosen.filter(id => id !== p.id) : [...chosen, p.id]; return chip(p, on, next.length === people.length ? [] : next) })}
  </div>
}

// MARK: Typing

/** Keeps the keyboard's own correction and its suggestions away from places where they get in the way. */
const plain = { autocorrect: 'off', autocapitalize: 'off', spellcheck: false } as object
export const typed = (e: Event) => (e.currentTarget as HTMLInputElement).value
const enter = (run: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.isComposing) { (e.currentTarget as HTMLElement).blur(); run() } }

/** A glass text field with an icon and a clear button, for notes and searching. */
export function InputField({ sign, prompt, value, onType, height = 52, search, done, focused, input, label }: {
  sign: string; prompt: string; value: string; onType: (v: string) => void; height?: number
  /** For searching: no corrections. */
  search?: boolean
  /** Shows a tick while typing, to put the keyboard away. */
  done?: boolean
  focused?: Signal<boolean>; input?: RefObject<HTMLInputElement | null>; label?: string
}) {
  const own = useRef<HTMLInputElement>(null), field = input ?? own, on = useSignal(false), typing = focused ?? on
  return <div class="glass row" style={{ height, borderRadius: 99, gap: 10, paddingRight: value || done ? 4 : 18, flex: 'none' }}>
    <span class="m row" style={{ paddingLeft: 18, height: '100%' }} onClick={() => field.current!.focus()}><Sign name={sign} size={18} weight={1.7} /></span>
    <input ref={field} class="grow" style={{ height: '100%', fontSize: 16 }} type="text" maxlength={noteLimit} inputmode={search ? 'search' : 'text'} enterkeyhint={search ? 'search' : 'done'} aria-label={label ?? prompt} placeholder={prompt} value={value} autocomplete="off" {...(search ? plain : {})}
      onInput={e => onType(typed(e))} onKeyDown={enter(() => {})} onFocus={() => { typing.value = true }} onBlur={() => { typing.value = false }} />
    {value && <Button label="Clear" class={cx('circle', done && 'beside-tick', typing.value && 'on-now')} style={{ width: 44, height: 44, flex: 'none' }} onPointerDown={(e: Event) => e.preventDefault()} onClick={() => onType('')}><span class="circle" style={{ width: 18, height: 18, background: 'var(--muted)', color: 'var(--background)' }}><Sign name="close" size={9} weight={2} /></span></Button>}
    {done && <Button label="Finish note" class={cx('circle finish', typing.value && 'on-now')} tabIndex={typing.value ? 0 : -1} onClick={() => field.current!.blur()}><span class="circle on" style={{ width: 36, height: 36 }}><Tick size={16} /></span></Button>}
  </div>
}
export function NameField({ value, onType, focus, onDone }: { value: string; onType: (v: string) => void; focus?: boolean; onDone?: () => void }) {
  const field = useRef<HTMLInputElement>(null)
  // Not on an iPhone: it would not open its keyboard for this, only for a tap.
  useEffect(() => { if (focus && !iPhone) field.current!.focus({ preventScroll: true }) }, [])
  return <div class="glass" style={{ borderRadius: 99, width: '100%' }}><input ref={field} class="heading b" style={{ width: '100%', height: 50, padding: '0 18px' }} aria-label="Name" placeholder="Name" value={value} autocomplete="off" enterkeyhint="done" maxlength={nameLimit} onInput={e => onType(typed(e))} onKeyDown={enter(() => onDone?.())} /></div>
}
/** For a button used while typing. Else the keyboard goes first, the page moves, and the finger is no longer on the button. */
export const keepTyping = (e: Event) => e.preventDefault()
/** Icons to pick from, five in a row. */
export const IconGrid = memo(({ title, icons, selected, hex, onPick }: { title: string; icons: string[]; selected: string; hex: number; onPick: (icon: string) => void }) =>
  <div class="col" style={{ gap: 10 }}>
    <span class="small b m one" style={{ paddingLeft: 4 }}>{title}</span>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
      {icons.map(icon => <Button key={icon} label={icon.replaceAll('.', ' ')} aria-pressed={icon === selected} class={cx('inner tile circle', icon === selected && 'lit')} style={{ height: 64, borderRadius: 20 }} onMouseDown={keepTyping} onClick={() => onPick(icon)}><AppIcon name={icon} size={32} glow={colour(hex)} /></Button>)}
    </div>
  </div>)

// MARK: Pages

/** The still light behind a page. A category lets it glow in its colour. */
export const Glow = ({ hex }: { hex?: number }) => <canvas ref={useGlow(hex)} class="glow" aria-hidden="true" />

/** What scrolls, under a bar that turns solid once something is beneath it. Tells how far it is scrolled in three steps. */
export function Scroll({ top, bottom, children, style, onStep, scroller, blur = true }: {
  top: ComponentChildren; bottom?: ComponentChildren; children: ComponentChildren; style?: Style
  /** 0 at the top, 1 when something is under the bar, 2 when the big total has gone. */
  onStep?: (step: number) => void; scroller?: RefObject<HTMLDivElement>; blur?: boolean
}) {
  const [under, setUnder] = useState(false), step = useRef(0), own = useRef<HTMLDivElement>(null), at = scroller ?? own, head = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null)
  const moved = () => {
    // The page can be gone before its last movement is told.
    if (!at.current) return
    const y = at.current.scrollTop, next = y > 84 ? 2 : y > 4 ? 1 : 0
    if (next === step.current) return
    step.current = next; setUnder(next > 0); onStep?.(next)
  }
  useLayoutEffect(() => {
    // The content starts below the bar and ends above the lower one, and passes underneath both.
    const fitBars = () => { at.current!.style.paddingTop = `${head.current!.offsetHeight}px`; at.current!.style.paddingBottom = `${foot.current?.offsetHeight ?? 0}px` }
    fitBars()
    const watch = new ResizeObserver(fitBars)
    watch.observe(head.current!); if (foot.current) watch.observe(foot.current)
    return () => watch.disconnect()
  }, [])
  return <>
    <div ref={at} class="scroll fill" onScroll={moved} style={style}>{children}</div>
    <div ref={head} style={{ position: 'absolute', top: 0, left: 0, right: 0, isolation: 'isolate' }}><div class={cx('blur top', under && 'on')} />{top}</div>
    {bottom && <div ref={foot} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, isolation: 'isolate' }}>{blur && <div class="blur bottom" />}{bottom}</div>}
  </>
}
/** Title row used by every pop-up. */
export const SheetBar = ({ title, back, close }: { title: string; back?: (() => void) | undefined; close: () => void }) =>
  <div class="row" style={{ gap: 12, padding: '20px 16px 6px' }}>
    {back && <IconButton name="Back" sign="left" onClick={back} />}
    <span class="title b one grow" style={wide.value < 393 ? { fontSize: fit(title, 22, wide.value - (back ? 144 : 88), .75) } : undefined}>{title}</span>
    <IconButton name="Close" sign="close" onClick={close} />
  </div>
export const BottomBar = ({ children }: { children: ComponentChildren }) => <div data-low style={{ padding: `6px 16px calc(max(var(--bottom), 14px) + 6px)` }}>{children}</div>

/** A page to add or change one thing: its title on top, Save under the thumb, and everything between scrolls. */
export const EditorPage = ({ title, hex, ready, close, save, children }: { title: string; hex: number; ready: boolean; close: () => void; save: () => void; children: ComponentChildren }) => <>
  <Glow hex={hex} />
  <Scroll top={<SheetBar title={title} close={close} />} bottom={<BottomBar><MainButton title="Save" enabled={ready} onClick={save} /></BottomBar>}>
    <div class="col" style={{ gap: 20, padding: '6px 18px 14px' }}>{children}</div>
  </Scroll>
</>

/** A glass card with an optional title. With `open`, the title has an arrow to a page with more. */
export const Card = ({ title, open, children, gap = 10, ...more }: { title?: string; open?: () => void; children: ComponentChildren; gap?: number } & Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'open'>) =>
  <div class="glass card col" style={{ padding: 18, gap }} {...more}>
    {title && (open ? <Button class="row" style={{ width: '100%' }} onClick={open}><span class="heading b grow one">{title}</span><span class="inner circle" style={{ width: 40, height: 40 }}><Sign name="forward" size={16} /></span></Button> : <span class="heading b one">{title}</span>)}
    {children}
  </div>
/** Under a list that starts short. */
export const ShowAll = ({ all, onClick, pill }: { all: boolean; onClick: () => void; pill?: boolean }) =>
  <Button class={cx('small b pill', pill && 'glass')} style={pill ? { height: 40, padding: '0 18px', gap: 6, alignSelf: 'center' } : { width: '100%', height: 40, gap: 6 }} onClick={(e: MouseEvent) => stretch((e.currentTarget as HTMLElement).parentElement, onClick)}>{all ? 'Show less' : 'Show all'}<Chevron open={all} /></Button>
export { see }
