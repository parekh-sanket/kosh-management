import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { panel, root } from './app.ts'
import { pause, swallowTap } from './motion.ts'
import { Sign } from './parts.tsx'

// Moving things with a finger: hold and drag to another place, and swipe a line to the left for its buttons.

export interface Frame { x: number; y: number; width: number; height: number }
let lifting = false
const phoneScale = () => root().getBoundingClientRect().width / root().offsetWidth || 1

/** Hold something and drag it to another place. `frames` says where each place is. */
export function useReorder({ ids, frames, onDrop, onHold, fixed, wait = 300 }: { ids: string[]; frames: Frame[]; /** Nothing can be moved, only held. */ fixed?: boolean; onDrop: (ids: string[]) => void; onHold?: (id: string) => void; wait?: number }) {
  const [kept, setOrder] = useState<string[]>(), box = useRef<HTMLDivElement>(null), now = useRef({ order: ids, frames, onDrop, onHold, ids })
  // Something can be added or removed while a finger holds something else.
  const order = kept && kept.length === ids.length && kept.every(id => ids.includes(id)) ? kept : ids
  now.current = { order, frames, onDrop, onHold, ids }
  const held = useRef<{ id: string; el: HTMLElement; x: number; y: number; from: Frame; dx: number; dy: number; scale: number; pointer: number }>(undefined), timer = useRef(0), wasHeld = useRef(false), forget = useRef(() => {})
  useEffect(() => {
    // While something is lifted the page must not scroll.
    const el = box.current!, stop = (e: TouchEvent) => { if (held.current) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => { el.removeEventListener('touchmove', stop); clearTimeout(timer.current); forget.current(); if (held.current) lifting = false }
  }, [])
  const where = () => { const h = held.current!; return `translate(${h.from.x + h.dx}px, ${h.from.y + h.dy}px) scale(1.05)` }, place = () => { held.current!.el.style.transform = where() }
  const drop = (given = true) => {
    clearTimeout(timer.current); forget.current()
    const h = held.current
    if (!h) return
    held.current = undefined; lifting = false; swallowTap()
    h.el.classList.remove('lifted')
    const { order, ids, onDrop, onHold } = now.current, frame = now.current.frames[order.indexOf(h.id)]
    if (frame) h.el.style.transform = `translate(${frame.x}px, ${frame.y}px)`
    const changed = order.some((id, i) => id !== ids[i])
    setOrder(undefined)
    if (!frame) return
    if (changed) onDrop(order); else if (given && Math.hypot(h.dx, h.dy) < 12) onHold?.(h.id)
  }
  // The phone can forget to tell the card that the finger is gone. The window always hears of it, so a card never stays lifted.
  const listen = (pointer: number) => {
    forget.current()
    const over = (e: Event) => { if (e instanceof PointerEvent ? e.pointerId === pointer : !(e as TouchEvent).touches?.length) drop(e.type === 'pointerup' || e.type === 'touchend') }, away = () => drop(false)
    const ends = ['pointerup', 'pointercancel', 'touchend', 'touchcancel']
    for (const kind of ends) addEventListener(kind, over)
    addEventListener('blur', away); document.addEventListener('visibilitychange', away)
    forget.current = () => { for (const kind of ends) removeEventListener(kind, over); removeEventListener('blur', away); document.removeEventListener('visibilitychange', away); forget.current = () => {} }
  }
  const bind = (id: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button || held.current && !e.isPrimary) return
      drop(false); wasHeld.current = false
      const el = e.currentTarget as HTMLElement, x = e.clientX, y = e.clientY, pointer = e.pointerId
      listen(pointer)
      timer.current = window.setTimeout(() => {
        if (fixed) { wasHeld.current = true; forget.current(); swallowTap(); onHold?.(id); return }
        held.current = { id, el, x, y, from: now.current.frames[now.current.order.indexOf(id)]!, dx: 0, dy: 0, scale: phoneScale(), pointer }
        lifting = true; wasHeld.current = true
        try { el.setPointerCapture(pointer) } catch { /* It was let go just now. */ }
        el.classList.add('lifted'); setOrder(now.current.ids); place()
      }, wait)
      el.dataset.x = String(x); el.dataset.y = String(y)
    },
    onPointerMove: (e: PointerEvent) => {
      const h = held.current, el = e.currentTarget as HTMLElement
      if (!h) { if (Math.hypot(e.clientX - Number(el.dataset.x), e.clientY - Number(el.dataset.y)) > 9) clearTimeout(timer.current); return }
      if (h.id !== id || e.pointerId !== h.pointer) return
      h.dx = (e.clientX - h.x) / h.scale; h.dy = (e.clientY - h.y) / h.scale
      place()
      const { frames, order } = now.current, cx = h.from.x + h.dx + h.from.width / 2, cy = h.from.y + h.dy + h.from.height / 2
      const to = frames.findIndex(f => cx >= f.x && cx < f.x + f.width && cy >= f.y && cy < f.y + f.height), at = order.indexOf(id)
      if (to >= 0 && to < order.length && to !== at) { const next = order.filter(o => o !== id); next.splice(to, 0, id); now.current.order = next; setOrder(next) }
    },
    onContextMenu: (e: Event) => e.preventDefault(),
    // Letting go after holding is not a tap.
    onClickCapture: (e: Event) => { if (held.current || wasHeld.current && (e as MouseEvent).detail) { e.stopPropagation(); e.preventDefault() } },
  })
  /** How one of them is drawn: at its place, or under the finger. */
  const put = (id: string, { x, y }: { x: number; y: number }) => { const up = held.current?.id === id; return { class: up ? 'place lifted' : 'place', transform: up ? where() : `translate(${x}px, ${y}px)` } }
  return { order, box, bind, put }
}

/** A list of equally high rows that can be put in another order. */
export function ReorderList({ ids, height, draw, onDrop }: { ids: string[]; height: number; draw: (id: string) => ComponentChildren; onDrop: (ids: string[]) => void }) {
  const [width, setWidth] = useState(361), frames = ids.map((_, i) => ({ x: 0, y: i * height, width, height })), { order, box, bind, put } = useReorder({ ids, frames, onDrop, wait: 350 })
  useEffect(() => setWidth(box.current!.offsetWidth), [])
  // Drawn in the order they started in, so a row keeps its element while it moves.
  return <div ref={box} style={{ position: 'relative', height: ids.length * height }}>
    {ids.map(id => { const at = put(id, { x: 0, y: order.indexOf(id) * height }); return <div key={id} data-key={id} class={at.class} style={{ width: '100%', height, transform: at.transform }} {...bind(id)}>{draw(id)}</div> })}
  </div>
}

// MARK: Swiping a line

let closeOpen: (() => void) | undefined
/** Closes the line that is swiped open, if any. */
export const closeSwiped = () => closeOpen?.()
export interface Action { name: string; sign: string; red?: boolean; run: () => void }

/** Swipe to the left for its buttons. A tap somewhere else puts it back. */
export function Swipe({ id, actions, children }: { id?: string; actions: () => Action[]; children: ComponentChildren }) {
  const row = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), at = useRef({ x: 0, y: 0, from: 0, now: 0, on: false, off: true, moved: 0 }), [open, setOpen] = useState(false)
  const settle = (to: number) => {
    const el = front.current
    if (!el) return
    el.style.transition = 'transform calc(.26s * var(--span)) var(--smooth)'; el.style.transform = to ? `translateX(${to}px)` : ''
    at.current.now = to
    if (to) closeOpen = close; else { if (closeOpen === close) closeOpen = undefined; setTimeout(() => { if (!at.current.now && !at.current.on) setOpen(false) }, pause(300)) }
  }
  const close = () => settle(0), width = () => actions().length * 60 + 16
  const letGo = () => { const s = at.current; if (s.on) { s.on = false; s.moved = performance.now(); settle(s.now < (s.from ? -width() * .75 : -width() * .35) ? -width() : 0) } }
  useEffect(() => () => { if (closeOpen === close) closeOpen = undefined }, [])
  return <div ref={row} data-key={id} class={open ? 'swipe open' : 'swipe'}
    onPointerDown={e => { if (closeOpen && closeOpen !== close) closeOpen(); Object.assign(at.current, { x: e.clientX, y: e.clientY, from: at.current.now, on: false, off: e.button !== 0 }) }}
    onPointerMove={e => {
      const s = at.current, dx = (e.clientX - s.x) / phoneScale(), dy = e.clientY - s.y
      if (s.off || lifting || panel.value || !e.buttons) return
      if (!s.on) {
        if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { s.off = true; return }
        if (Math.abs(dx) < 9 || !s.from && dx > 0) return
        s.on = true; setOpen(true); try { front.current!.setPointerCapture(e.pointerId) } catch { /* Let go. */ }
        front.current!.style.transition = 'none'
      }
      const most = -width(), x = Math.min(0, s.from + dx)
      s.now = x < most ? most + (x - most) * .3 : x
      front.current!.style.transform = `translateX(${s.now}px)`
    }}
    onPointerUp={letGo} onLostPointerCapture={letGo}
    onPointerCancel={() => { if (at.current.on) { at.current.on = false; settle(at.current.from) } }}
    onClickCapture={e => { const inside = front.current!.contains(e.target as Node); if (inside && (performance.now() - at.current.moved < 300 || at.current.now)) { e.stopPropagation(); e.preventDefault(); if (performance.now() - at.current.moved >= 300) close() } }}>
    {open && <div class="behind">{actions().map(a => <button key={a.name} type="button" aria-label={a.name} class="press circle" style={{ width: 52, height: 44, borderRadius: 22, background: a.red ? '#e5484d' : 'color-mix(in srgb, var(--ink) 22%, transparent)', color: a.red ? '#fff' : 'var(--ink)' }} onClick={() => { close(); a.run() }}><Sign name={a.sign} size={18} /></button>)}</div>}
    <div ref={front} class="front">{children}</div>
  </div>
}
