import type { RefObject } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'

// Everything moves with the springs of the iPhone app, and takes as long as it does there. One number,
// from Settings, makes all of it faster or slower. Times are written as in the iPhone app.

/** 1 is the speed of the iPhone app, 2 takes twice as long, 0 does not move at all. */
let pace = 1
export const still = () => pace === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches
/** How long to wait for something to be out of sight, in milliseconds. */
export const pause = (ms: number) => still() ? 0 : ms * pace
/** A spring is where it should be after its time, and takes a little longer to come to rest. */
const rest = 1.6
/** The spring of SwiftUI. With `bounce` it goes a little too far and comes back. */
const spring = (bounce = 0) => (t: number) => {
  const turn = 2 * Math.PI * rest * t, hold = 1 - bounce
  if (t >= 1) return 1
  if (!bounce) return 1 - (1 + turn) * Math.exp(-turn)
  const swing = Math.sqrt(1 - hold * hold)
  return 1 - Math.exp(-hold * turn) * (Math.cos(swing * turn) + hold / swing * Math.sin(swing * turn))
}
/** The same springs for CSS, as curves of four numbers. Not as linear() with many points: an iPhone then moves things itself, by
    hand, and they stop whenever the app has something else to do. These it hands over, and they stay smooth whatever happens. */
const springs = { smooth: 'cubic-bezier(.262, .563, .044, 1)', snappy: 'cubic-bezier(.268, .493, .001, 1.16)', lively: 'cubic-bezier(.292, .614, 0, 1.175)', springy: 'cubic-bezier(.354, .956, 0, 1.174)' }
export function setPace(to: number) {
  pace = to
  const { style } = document.documentElement
  style.setProperty('--pace', String(to)); style.setProperty('--span', String(to * rest))
  for (const [name, line] of Object.entries(springs)) style.setProperty(`--${name}`, line)
}
/** For `animate`: a spring that takes `ms`. */
export const moves = (ms: number, bounce = 0) => ({ duration: ms * rest * pace, easing: bounce ? springs.snappy : springs.smooth })
/** Where something is right now, also in the middle of a movement. */
export const place = (el: Element) => { const { transform, opacity } = getComputedStyle(el); return { transform, opacity } }
/** Something that is closed while it still opens leaves from where it is by then, instead of jumping to its place first.
    Looks in the moment before it is drawn as closing. */
export function useLeaving(closing: boolean, ref: RefObject<HTMLElement | null>) {
  const was = useRef<ReturnType<typeof place>>(undefined)
  if (closing && !was.current && ref.current) was.current = place(ref.current)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (!closing) { if (was.current) { was.current = undefined; el.style.transform = ''; el.style.opacity = '' } return }
    if (!was.current) return
    el.style.transform = was.current.transform; el.style.opacity = was.current.opacity
  }, [closing])
}
const easeOut = (t: number) => 1 - (1 - t) ** 3

/** Numbers that glide to a new value. One clock drives them all, and it stands still when nothing moves. */
interface Glide { from: number; to: number; start: number; ms: number; ease: (t: number) => number; set: (v: number) => void }
const moving = new Set<Glide>()
let running = false
function tick(now: number) {
  for (const g of moving) {
    const t = Math.min(Math.max((now - g.start) / g.ms, 0), 1)
    if (t === 1) moving.delete(g)
    g.set(g.from + (g.to - g.from) * (t === 1 ? 1 : g.ease(t)))
  }
  running = moving.size > 0
  if (running) requestAnimationFrame(tick)
}
export function glide(from: number, to: number, ms: number, set: (v: number) => void, bounce = 0): () => void {
  return run(from, to, ms * rest * pace, set, spring(bounce))
}
/** Straight away and always as fast, for what answers a tap. */
export const dash = (from: number, to: number, ms: number, set: (v: number) => void) => run(from, to, ms, set, easeOut)
function run(from: number, to: number, ms: number, set: (v: number) => void, ease: (t: number) => number): () => void {
  if (still() || from === to) { set(to); return () => {} }
  const g: Glide = { from, to, start: performance.now(), ms, ease, set }
  moving.add(g)
  if (!running) { running = true; requestAnimationFrame(tick) }
  return () => { moving.delete(g) }
}

// MARK: Holding

/** After holding, the phone still sends a tap to whatever is under the finger by then. That one does nothing. */
export function swallowTap() {
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  addEventListener('click', stop, { capture: true, once: true })
  setTimeout(() => removeEventListener('click', stop, true), 80)
}
/** Runs when a finger stays on something. Letting go afterwards is not a tap. */
export function hold(ms: number, run: (at: HTMLElement) => void) {
  let timer = 0, x = 0, y = 0, held = false
  const stop = () => clearTimeout(timer)
  return {
    onPointerDown: (e: PointerEvent) => { if (e.button) return; held = false; x = e.clientX; y = e.clientY; const at = e.currentTarget as HTMLElement; stop(); timer = window.setTimeout(() => { held = true; run(at) }, ms) },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 9) stop() },
    onPointerUp: () => { stop(); if (held) { held = false; swallowTap() } }, onPointerCancel: stop, onPointerLeave: stop,
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); if (matchMedia('(pointer: fine)').matches) { stop(); run(e.currentTarget as HTMLElement) } },
  }
}
/** The same, kept while a page is drawn again. */
export function useHold(ms: number, run: (at: HTMLElement) => void) {
  const last = useRef(run)
  last.current = run
  const made = useRef<ReturnType<typeof hold>>(undefined)
  return made.current ??= hold(ms, at => last.current(at))
}
