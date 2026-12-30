import { sweep } from './sweep.ts'
import { signal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Kind } from '../core/insights.ts'
import { money, shortMoney, whole } from '../core/money.ts'
import { hexOf, shortened } from '../core/model.ts'
import { askDelete, boxOf, calm, closeLayer, closePanel, edit, entry, isAll, layers, panel, question, root, settings, store, twice, type Layer, type Panel } from './app.ts'
import { pause, swallowTap, useLeaving } from './motion.ts'
import { colour } from './theme.ts'
import { budgetTitle } from './liquid.tsx'
import { Button, CategoryIcon, cx, fit, Sign } from './parts.tsx'

// Everything that lies over a page: pop-ups, the open drop-down, questions, and what was just saved.

// MARK: Pop-ups

function Sheet({ layer, first }: { layer: Layer; first: boolean }) {
  const sheet = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), close = () => closeLayer(layer.id)
  useLeaving(layer.closing, sheet); useLeaving(layer.closing, dark)
  useEffect(() => {
    // Pull it down to close it, from anywhere that is not scrolled itself.
    const el = sheet.current!
    let y = 0, x = 0, at = 0, state = 0, id = 0, trail: [number, number][] = []
    const shade = el.previousElementSibling as HTMLElement
    // Only the finger that began. Another one, like the thumb that holds the phone, changes nothing.
    const mine = (all: TouchList) => [...all].find(t => t.identifier === id)
    const start = (e: TouchEvent) => { if (state === 2) return; const t = e.touches[0]!; y = t.clientY; x = t.clientX; at = e.timeStamp; id = t.identifier; trail = []; state = e.touches.length === 1 && !(e.target as Element).closest('input, .place') ? 1 : 0 }
    const move = (e: TouchEvent) => {
      const t = mine(e.touches)
      if (!state || !t) return
      const dy = t.clientY - y, dx = t.clientX - x
      if (state === 1) {
        if (Math.hypot(dx, dy) < 8) return
        const scroll = (e.target as Element).closest('.scroll')
        if (dy < Math.abs(dx) * 1.3 || scroll && scroll.scrollTop > 0) { state = 0; return }
        state = 2; el.style.animation = 'none'; el.style.transition = 'none'
      }
      if (e.cancelable) e.preventDefault()
      el.style.transform = `translateY(${Math.max(dy, 0)}px)`
      // It gets lighter behind it the further it is pulled.
      shade.style.animation = 'none'; shade.style.opacity = String(1 - Math.max(dy, 0) / el.offsetHeight)
      trail.push([e.timeStamp, t.clientY]); while (trail[1] && e.timeStamp - trail[1][0] > 80) trail.shift()
      // A quick flick can come as one single step. What was before it counts as 80 ms ago at most.
      trail[0]![0] = Math.max(trail[0]![0], e.timeStamp - 80)
    }
    const end = (e: TouchEvent) => {
      const t = mine(e.changedTouches)
      if (state !== 2 || !t) return
      state = 0
      // How fast the finger was at the end, not on the whole way.
      const dy = t.clientY - y, [then, from] = trail[0] ?? [at, y], speed = (t.clientY - from) / Math.max(e.timeStamp - then, 1), left = el.offsetHeight - dy
      if (speed > -.2 && dy > 130 || dy > 24 && speed > .5) {
        // Goes on as fast as the finger let go of it.
        el.style.setProperty('--fall', `cubic-bezier(.32, ${(.32 * Math.min(Math.max(speed * 300 / left, 0), 2)).toFixed(2)}, .67, .75)`)
        close()
      }
      else { el.style.animation = 'none'; el.style.transition = 'transform calc(.28s * var(--span)) var(--smooth)'; el.style.transform = ''; shade.style.transition = 'opacity calc(.28s * var(--pace))'; shade.style.opacity = '' }
    }
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end) }
  }, [])
  useLayoutEffect(() => { if (!layer.closing) return; sheet.current!.style.animation = sheet.current!.style.transition = dark.current!.style.animation = dark.current!.style.transition = '' }, [layer.closing])
  return <div class={cx('fill', layer.closing && 'closing')} style={{ zIndex: 20 }}>
    {/* The page is dimmed once, however many pop-ups are open. */}
    <div ref={dark} class="shade" style={!first ? { background: 'none' } : layer.instead && !layer.closing ? { animation: 'none' } : {}} onClick={close} />
    <div ref={sheet} class={cx('sheet', layer.small && 'small-sheet')} {...(layer.small ? { 'data-low': true } : {})} role="dialog" aria-modal="true">{layer.draw(close)}</div>
  </div>
}
export const Sheets = () => <>{layers.value.map((l, i) => <Sheet key={l.id} layer={l} first={i === Math.max(layers.value.findIndex(l => !l.closing), 0)} />)}</>

/** What was open a moment ago stays while it fades out. It takes no taps by then. */
function useFading<T>(open: T | undefined): [T | undefined, boolean] {
  const last = useRef(open), [, again] = useState(0)
  if (open) last.current = open
  useEffect(() => { if (open || !last.current) return; const t = setTimeout(() => { last.current = undefined; again(n => n + 1) }, pause(210)); return () => clearTimeout(t) }, [open])
  return [open ?? last.current, !open]
}

// MARK: The open drop-down

/** Next to the button it came from, and never off the screen. */
function OpenPanel({ panel: p, closing }: { panel: Panel; closing: boolean }) {
  const list = useRef<HTMLDivElement>(null), menu = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null)
  useLeaving(closing, menu); useLeaving(closing, dark)
  const size = { width: root().offsetWidth, height: root().offsetHeight }, b = p.box
  // Opens towards the side with more room.
  const below = b.y + b.height / 2 < size.height / 2, right = b.x + b.width > size.width * .75, room = below ? size.height - b.y - b.height : b.y
  const width = Math.min(p.width + 16, size.width - 24), middle = Math.abs(b.x + b.width / 2 - size.width / 2) < 24, x = middle ? b.x + b.width / 2 - width / 2 : right ? b.x + b.width - width : b.x
  useLayoutEffect(() => {
    // A long list scrolls, starting at the chosen one. It fades out where there is more.
    const el = list.current!
    if (el.scrollHeight <= el.clientHeight + 1) return
    el.classList.add('more')
    const on = el.querySelector<HTMLElement>('[aria-pressed=true]')
    if (on) el.scrollTop = on.offsetTop - (el.clientHeight - on.offsetHeight) / 2
  }, [])
  return <div class="fill" style={{ zIndex: 60, pointerEvents: closing ? 'none' : 'auto' }} inert={closing}>
    <div ref={dark} style={{ position: 'absolute', inset: 0, background: 'var(--shade)', animation: closing ? 'out calc(.17s * var(--pace)) forwards' : 'in calc(.2s * var(--pace))' }} onClick={closePanel} />
    {/* The second half of a double tap lands here, on top of the button. */}
    <button type="button" aria-hidden="true" tabIndex={-1} style={{ position: 'absolute', left: b.x, top: b.y, width: b.width, height: b.height }} onClick={() => { closePanel(); if (performance.now() - p.opened < twice) p.twice?.() }} />
    <div ref={menu} class={cx('menu card glass', closing && 'closing')} style={{ background: 'var(--panel)', left: Math.min(Math.max(x, 12), Math.max(12, size.width - width - 12)), width, ...(below ? { top: b.y + b.height + 8 } : { bottom: size.height - b.y + 8 }), // Not into the clock, where there is little room above.
      maxHeight: Math.min(400, Math.max(120, room - (!below && size.height < 852 ? 16 + safeTop.value : 24))), transformOrigin: `${middle ? 50 : right ? 100 : 0}% ${below ? 0 : 100}%` }} role="dialog">
      <div ref={list} class="scroll" style={{ position: 'relative' }}>{p.draw(closePanel)}</div>
    </div>
  </div>
}
export function OpenDropdown() { const [p, closing] = useFading(panel.value); return p ? <OpenPanel key={p.opened} panel={p} closing={closing} /> : null }

// MARK: Questions

export function Ask() {
  const [q, closing] = useFading(question.value), box = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null)
  useLeaving(closing, box); useLeaving(closing, dark)
  if (!q) return null
  const answer = (run?: () => void) => { calm(); question.value = undefined; run?.() }
  return <div class={cx('fill', closing && 'closing')} style={{ zIndex: 70 }} aria-hidden={closing}>
    <div ref={dark} class="shade" style={{ animationDuration: 'calc(.15s * var(--pace))', background: 'rgb(0 0 0 / .35)' }} />
    <div ref={box} class={cx('ask glass', closing && 'closing')} role="alertdialog" aria-label={q.title}>
      <div class="col" style={{ gap: 6, padding: '0 8px 18px', overflowWrap: 'anywhere' }}><span class="heading b">{q.title}</span>{q.text && <span class="m" style={{ lineHeight: 1.3 }}>{q.text.replaceAll('….', '…')}</span>}</div>
      <div class={q.buttons.length === 2 ? 'grid2' : q.buttons.length > 6 ? 'col scroll' : 'col'} style={{ gap: 8, ...(q.buttons.length > 6 ? { maxHeight: 364, flexWrap: 'nowrap' } : {}) }}>
        {q.buttons.map(b => <Button key={b.name} class={cx('pill b', b.red && 'red')} style={{ minHeight: 48, padding: '6px 14px', background: 'color-mix(in srgb, var(--ink) 10%, transparent)' }} onClick={() => answer(b.run)}><span class="center two" style={{ minWidth: 0, maxWidth: '100%' }}>{b.name}</span></Button>)}
      </div>
    </div>
  </div>
}

// MARK: What just happened

/** How much of the top of the screen the clock and camera take. */
export const safeTop = signal(0)
/** The add page is still going away. */
const leaving = signal(false)
/** What was just saved. It grows out of the camera with Edit and Delete, gets small beside it, and goes back in. Swiping up
    makes it small at once, and once more sends it away. It also says when a budget came to its limit. Can be switched off in Settings. */
export function IslandNotice() {
  const undo = store.undo.value, warn = store.notice.value, on = !!undo && settings.message.value && !entry.value && !leaving.value, island = safeTop.value >= 51
  const box = useRef<HTMLDivElement>(null), since = useRef(0), last = useRef({ undo, warn }), y = useRef<number | null>(null), [shrunk, shrink] = useState(false), [again, open] = useState(0), [into, setInto] = useState(false)
  // Keeps its words while it closes.
  if (on) last.current = { undo, warn }
  const said = last.current, e = said.undo?.expense, w = said.warn, deleted = said.undo?.kind === 'deleted', little = on && island && (shrunk || deleted)
  const clear = () => { store.undo.value = undefined; store.notice.value = undefined }
  // Large, then small beside the camera, then gone. Longer when there is something to read.
  useEffect(() => {
    if (!settings.message.value) clear()
    if (!on) { open(0); return }
    since.current = performance.now(); shrink(false)
    if (deleted) { const t = setTimeout(clear, 1700); return () => clearTimeout(t) }
    const large = warn || again ? 3500 : 2000, steps = [setTimeout(() => { island ? shrink(true) : clear() }, large), setTimeout(clear, large + 1600)]
    return () => steps.forEach(clearTimeout)
  }, [undo, warn, on, again])
  // After saving, the add page goes first, and only then this comes. It is saved long before.
  useEffect(() => { let was = entry.value, timer = 0; const stop = entry.subscribe(e => { if (e && e !== was) clear(); if (!e && was) { leaving.value = true; clearTimeout(timer); timer = window.setTimeout(() => { leaving.value = false }, pause(210)) } was = e }); return () => { stop(); clearTimeout(timer) } }, [])
  // Nor over the buttons of a page that opens now.
  useEffect(() => { let had = layers.value.length; return layers.subscribe(l => { if (l.length > had) clear(); had = l.length }) }, [])
  useEffect(() => question.subscribe(q => { if (q) clear() }), [])
  const shape = (name: string) => <span class={name} aria-hidden="true"><i class="wide" /><i class="tall" /><i class="round" /><i class="round right" /><i class="round low" /><i class="round low right" /></span>
  // All of it is there before the first message, or that one would not move.
  if (!e) return <div ref={box} class="island" aria-hidden="true">{shape('edge')}{shape('body')}<div class="said" />{island && <><button type="button" class="open-again" tabIndex={-1} /><span class="near" /><span class="near right small b" /></>}</div>
  const category = store.category(e.categoryID), tint = deleted ? '#ff8f9b' : colour(hexOf(category))
  const head = island ? 42 : 12, wide = root()?.offsetWidth - 22 || 371, high = head + 118, amount = money(e.paise).slice(1), pill = Math.min(wide, 126 + 2 * (18 + Math.max(30, shortMoney(e.paise).length * 9)))
  const who = `${shortened(store.name('categories', e.categoryID), 16)}, ${shortened(store.name('people', e.person), 16)}`, over = w?.kind === Kind.over
  const button = (name: string, run: () => void, red = false) => <Button label={`${name}, ${money(e.paise)}`} class="grow" style={{ height: 46 }} onClick={() => { if (performance.now() - since.current > 350) run() }}><span class="pill small b" style={{ width: '100%', height: 38, padding: '0 15px', background: red ? 'rgb(255 92 108 / .2)' : 'rgb(255 255 255 / .16)', color: red ? '#ff8f9b' : '#fff' }}>{name}</span></Button>
  const buttons = <>{button('Edit', () => {
    // The page comes out of it, so it stays as it is and only fades.
    const from = boxOf(box.current!), number = boxOf(box.current!.querySelector('.said .b')!), all = isAll()
    if (!all) { setInto(true); setTimeout(() => setInto(false), pause(150)) }
    clear(); edit(e, all ? undefined : { ...from, color: '#000', radius: 44, amount: number.y + number.height / 2, size: number.height })
  })}{button('Delete', () => { clear(); askDelete(e, () => sweep(e.id, () => { store.delete(e) })) }, true)}</>
  const number = (size: number, room: number) => <span class="b one" style={{ fontSize: fit(amount, size, room, .5), lineHeight: 1.12, letterSpacing: '-.02em' }}><span style={{ fontSize: '.62em', opacity: .55, marginRight: 2 }}>₹</span>{amount}</span>
  const line = w ? <span class="small" style={{ display: 'flex', maxWidth: '100%', color: over ? '#ff9ca8' : '#ffd98a' }}><span class="one" style={{ minWidth: 0 }}>{budgetTitle(w.categoryID, w.person)}</span><span style={{ flex: 'none', whiteSpace: 'pre' }}>: {whole(w.paise)} {over ? 'over' : 'left'}</span></span> : <span class="small one" style={{ maxWidth: '100%', color: 'rgb(255 255 255 / .65)' }}>{who}</span>
  const pull = (by: number, now = false) => { const { style } = box.current!; style.transition = now ? 'none' : ''; style.translate = by ? `-50% ${by}px` : '' }
  return <div ref={box} class={cx('island', (on || into) && 'on', into && 'into', little && 'little')} role="status" aria-hidden={!on} style={{ top: island ? 11 : safeTop.value + 4, width: wide, height: high, '--W': wide, '--H': high, '--w': little ? pill : wide, '--h': little ? 37 : high, '--r': little ? 18.5 : 44, '--tint': tint }}
    onPointerDown={e => { y.current = e.clientY }} onPointerMove={e => { if (y.current === null) return; const by = e.clientY - y.current; pull(by < 0 ? by * .5 : Math.min(by * .12, 8), true) }}
    onPointerUp={e => { const by = e.clientY - (y.current ?? e.clientY); y.current = null; pull(0); if (by < -8) { swallowTap(); if (little || !island) clear(); else shrink(true) } else if (by > 10 && little && !deleted) open(again + 1) }} onPointerCancel={() => { y.current = null; pull(0) }}>
    {shape('edge')}{shape('body')}
    <div class="said" style={{ width: wide, height: high }}>
      <span class="shine" />
      <div class="col" style={{ position: 'absolute', inset: `${head - 2}px 14px auto`, alignItems: 'center', textAlign: 'center' }}>{number(36, wide - 60)}{line}<div class="row" style={{ gap: 8, alignSelf: 'stretch', marginTop: 8 }}>{buttons}</div></div>
    </div>
    {island && <><button type="button" class="open-again" aria-label={deleted ? 'Deleted' : 'Show Edit and Delete'} tabIndex={little ? 0 : -1} style={{ width: pill + 8, marginLeft: -(pill + 8) / 2 }} onClick={() => { if (!deleted) open(again + 1) }} />
      <span class="near" style={{ left: (wide - pill) / 2 + 7 }}><CategoryIcon category={category} size={25} /></span>
      <span class="near right small b" style={{ right: (wide - pill) / 2 + 13, color: tint }}>{deleted ? <Sign name="trash" size={15} /> : shortMoney(e.paise)}</span></>}
  </div>
}
export { money }
