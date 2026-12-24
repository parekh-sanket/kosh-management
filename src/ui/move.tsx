import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { root } from './app.ts'
import { pause, swallowTap } from './motion.ts'
import { Sign } from './parts.tsx'

// Moving things with a finger: hold and drag to another place, and swipe a line to the left for its buttons.

export interface Frame { x: number; y: number; width: number; height: number }
let lifting = false
const phoneScale = () => root().getBoundingClientRect().width / root().offsetWidth || 1

/** Hold something and drag it to another place. `frames` says where each place is. */
export function useReorder({ ids, frames, onDrop, onHold, wait = 300 }: { ids: string[]; frames: Frame[]; onDrop: (ids: string[]) => void; onHold?: (id: string) => void; wait?: number }) {
  const [order, setOrder] = useState<string[]>(), box = useRef<HTMLDivElement>(null), now = useRef({ order: ids, frames, onDrop, onHold, ids })
  now.current = { order: order ?? ids, frames, onDrop, onHold, ids }
  const held = useRef<{ id: string; el: HTMLElement; x: number; y: number; from: Frame; dx: number; dy: number; scale: number; pointer: number }>(undefined), timer = useRef(0), dropped = useRef(0)
  useEffect(() => {
    // While something is lifted the page must not scroll.
    const el = box.current!, stop = (e: TouchEvent) => { if (held.current) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => { el.removeEventListener('touchmove', stop); clearTimeout(timer.current); if (held.current) lifting = false }
  }, [])
  const place = () => { const h = held.current!; h.el.style.transform = `translate(${h.from.x + h.dx}px, ${h.from.y + h.dy}px) scale(1.05)` }
  const drop = () => {
    clearTimeout(timer.current)
    const h = held.current
    if (!h) return
    held.current = undefined; lifting = false; dropped.current = performance.now(); swallowTap()
    h.el.classList.remove('lifted')
    const { order, ids, onDrop, onHold } = now.current, frame = now.current.frames[order.indexOf(h.id)]!
    h.el.style.transform = `translate(${frame.x}px, ${frame.y}px)`
    const changed = order.some((id, i) => id !== ids[i])
    setOrder(undefined)
    if (changed) onDrop(order); else if (Math.hypot(h.dx, h.dy) < 12) onHold?.(h.id)
  }
  const bind = (id: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button || held.current) return
      const el = e.currentTarget as HTMLElement, x = e.clientX, y = e.clientY, pointer = e.pointerId
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        held.current = { id, el, x, y, from: now.current.frames[now.current.order.indexOf(id)]!, dx: 0, dy: 0, scale: phoneScale(), pointer }
        lifting = true
        try { el.setPointerCapture(pointer) } catch { /* It was let go just now. */ }
        el.classList.add('lifted'); setOrder(now.current.ids); place()
      }, wait)
      held.current = undefined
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
    onPointerUp: drop, onPointerCancel: drop,
    onContextMenu: (e: Event) => e.preventDefault(),
    // Letting go after holding is not a tap.
    onClickCapture: (e: Event) => { if (held.current || performance.now() - dropped.current < 300) { e.stopPropagation(); e.preventDefault() } },
  })
  return { order: order ?? ids, lifted: held.current?.id, box, bind }
}

/** A list of equally high rows that can be put in another order. */
export function ReorderList({ ids, height, draw, onDrop }: { ids: string[]; height: number; draw: (id: string) => ComponentChildren; onDrop: (ids: string[]) => void }) {
  const [width, setWidth] = useState(361), frames = ids.map((_, i) => ({ x: 0, y: i * height, width, height })), { order, lifted, box, bind } = useReorder({ ids, frames, onDrop, wait: 350 })
  useEffect(() => setWidth(box.current!.offsetWidth), [])
  // Drawn in the order they started in, so a row keeps its element while it moves.
  return <div ref={box} style={{ position: 'relative', height: ids.length * height }}>
    {ids.map(id => <div key={id} class={lifted === id ? 'place lifted' : 'place'} style={{ width: '100%', height, ...(lifted === id ? {} : { transform: `translate(0px, ${order.indexOf(id) * height}px)` }) }} {...bind(id)}>{draw(id)}</div>)}
  </div>
}

// MARK: Swiping a line

let closeOpen: (() => void) | undefined
/** Closes the line that is swiped open, if any. */
export const closeSwiped = () => closeOpen?.()
export interface Action { name: string; sign: string; red?: boolean; run: () => void }

/** Swipe to the left for its buttons. A tap somewhere else puts it back. */
export function Swipe({ actions, children }: { actions: () => Action[]; children: ComponentChildren }) {
  const row = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), at = useRef({ x: 0, y: 0, from: 0, now: 0, on: false, off: true, moved: 0 }), [open, setOpen] = useState(false)
  const settle = (to: number) => {
    const el = front.current
    if (!el) return
    el.style.transition = 'transform calc(.26s * var(--span)) var(--smooth)'; el.style.transform = to ? `translateX(${to}px)` : ''
    at.current.now = to
    if (to) closeOpen = close; else { if (closeOpen === close) closeOpen = undefined; setTimeout(() => { if (!at.current.now && !at.current.on) setOpen(false) }, pause(300)) }
  }
  const close = () => settle(0), width = () => actions().length * 60 + 16
  useEffect(() => () => { if (closeOpen === close) closeOpen = undefined }, [])
  return <div ref={row} class={open ? 'swipe open' : 'swipe'}
    onPointerDown={e => { if (closeOpen && closeOpen !== close) closeOpen(); Object.assign(at.current, { x: e.clientX, y: e.clientY, from: at.current.now, on: false, off: e.button !== 0 }) }}
    onPointerMove={e => {
      const s = at.current, dx = (e.clientX - s.x) / phoneScale(), dy = e.clientY - s.y
      if (s.off || lifting || !e.buttons) return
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
    onPointerUp={() => { const s = at.current; if (s.on) { s.on = false; s.moved = performance.now(); settle(s.now < (s.from ? -width() * .75 : -width() * .35) ? -width() : 0) } }}
    onPointerCancel={() => { if (at.current.on) { at.current.on = false; settle(at.current.from) } }}
    onClickCapture={e => { const inside = front.current!.contains(e.target as Node); if (inside && (performance.now() - at.current.moved < 300 || at.current.now)) { e.stopPropagation(); e.preventDefault(); if (performance.now() - at.current.moved >= 300) close() } }}>
    {open && <div class="behind">{actions().map(a => <button key={a.name} type="button" aria-label={a.name} class="press circle" style={{ width: 52, height: 44, borderRadius: 22, background: a.red ? '#e5484d' : 'color-mix(in srgb, var(--ink) 22%, transparent)', color: a.red ? '#fff' : 'var(--ink)' }} onClick={() => { close(); a.run() }}><Sign name={a.sign} size={18} /></button>)}</div>}
    <div ref={front} class="front">{children}</div>
  </div>
}
