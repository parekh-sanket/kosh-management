import { arrange } from './sweep.ts'
import { signal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Kind } from '../core/insights.ts'
import { money, whole } from '../core/money.ts'
import { shortened } from '../core/model.ts'
import { undoMessage } from '../core/store.ts'
import { calm, closeLayer, closePanel, edit, entry, layers, panel, question, root, screen, show, store, twice, type Layer, type Panel } from './app.ts'
import { pause, useLeaving } from './motion.ts'
import { budgetTitle } from './liquid.tsx'
import { BudgetPicture, Button, CategoryIcon, cx } from './parts.tsx'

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
    <div ref={menu} class={cx('menu card glass', closing && 'closing')} style={{ background: 'var(--panel)', left: Math.min(Math.max(x, 12), Math.max(12, size.width - width - 12)), width, ...(below ? { top: b.y + b.height + 8 } : { bottom: size.height - b.y + 8 }), maxHeight: Math.min(400, Math.max(120, room - 24)), transformOrigin: `${middle ? 50 : right ? 100 : 0}% ${below ? 0 : 100}%` }} role="dialog">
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
      <div class="col" style={{ gap: 6, padding: '0 8px 18px', overflowWrap: 'anywhere' }}><span class="heading b">{q.title}</span>{q.text && <span class="m" style={{ lineHeight: 1.3 }}>{q.text}</span>}</div>
      <div class={q.buttons.length === 2 ? 'grid2' : 'col'} style={{ gap: 8 }}>
        {q.buttons.map(b => <Button key={b.name} class={cx('pill b', b.red && 'red')} style={{ minHeight: 48, padding: '6px 14px', background: 'color-mix(in srgb, var(--ink) 10%, transparent)' }} onClick={() => answer(b.run)}><span class="center">{b.name}</span></Button>)}
      </div>
    </div>
  </div>
}

// MARK: What just happened

/** How much of the top of the screen the clock and camera take. */
export const safeTop = signal(0)
/** Grows out of the camera area: what was saved, small Edit and Undo buttons, and a warning when that took a budget to its limit. */
export function IslandNotice() {
  const undo = store.undo.value, warn = store.notice.value, on = !!undo || !!warn, island = safeTop.value >= 51, since = useRef(0), last = useRef({ undo, warn }), y = useRef(0)
  // Keeps its words while it closes.
  if (on) last.current = { undo, warn }
  const clear = () => { store.undo.value = undefined; store.notice.value = undefined }
  useEffect(() => { if (!on) return; since.current = performance.now(); const t = setTimeout(clear, warn ? 6000 : 4000); return () => clearTimeout(t) }, [undo, warn])
  // On the next expense it would lie over that page's buttons, and Undo over the person.
  useEffect(() => entry.subscribe(e => { if (e) clear() }), [])
  const said = last.current, e = said.undo?.expense, w = said.warn, head = island ? 34 : 6
  // A tap meant for what was here a moment ago does nothing.
  const small = (name: string, run: () => void, label = name) => <Button label={label} style={{ height: 44 }} onClick={() => { if (performance.now() - since.current > 500) run() }}><span class="pill small b" style={{ height: 34, padding: '0 12px', background: 'rgb(255 255 255 / .18)' }}>{name}</span></Button>
  const title = said.undo ? undoMessage(said.undo) : w ? `${budgetTitle(w.categoryID, w.person)} budget` : ''
  const detail = w ? `${said.undo ? `${budgetTitle(w.categoryID, w.person)}: ` : ''}${whole(w.paise)} ${w.kind === Kind.over ? 'over' : 'left'}` : e ? `${shortened(store.name('categories', e.categoryID), 16)}, ${store.name('people', e.person)}` : ''
  return <div class={on ? 'island on' : 'island'} role="status" aria-hidden={!on} style={{ top: island ? 11 : safeTop.value + 4, height: head + 66 }}
    onPointerDown={e => { y.current = e.clientY }} onPointerUp={e => { if (e.clientY - y.current < -8) clear() }}>
    <div class="row" style={{ position: 'absolute', top: head, left: '50%', width: Math.min(361, root()?.offsetWidth - 24 || 361), translate: '-50% 0', height: 60, gap: 11, padding: '0 14px 0 16px' }}>
      <button type="button" class="row grow" style={{ gap: 11 }} onClick={() => { if (!w || !on) return; show(w.person); screen.value = 'Budgets'; clear() }}>
        {e ? <CategoryIcon category={store.category(e.categoryID)} size={36} /> : w && <BudgetPicture categoryID={w.categoryID} person={w.person} size={36} />}
        <span class="col grow" style={{ gap: 1 }}><span class="b one">{title}</span><span class="small one" style={{ color: !w ? 'rgb(255 255 255 / .65)' : w.kind === Kind.over ? '#ff9ca8' : '#ffd98a' }}>{detail}</span></span>
      </button>
      {said.undo && <span class="row" style={{ gap: 6 }}>
        {/* Something deleted has to come back before it can be changed. */}
        {said.undo.kind !== 'deleted' && small('Edit', () => { clear(); edit(e!) })}{small('Undo', () => arrange(() => { store.performUndo() }), `Undo, ${title}`)}</span>}
    </div>
  </div>
}
export { money }
