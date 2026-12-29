import { signal } from '@preact/signals'
import { flushSync } from 'preact/compat'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { boxOf, layers, root, type Box, type Origin } from './app.ts'
import { moves, pause, place, still } from './motion.ts'

// Small movements that show where something comes from and where it goes. All of them only show what has happened already:
// nothing waits for them, and nothing is under them that takes a tap.

// MARK: Coming in

/** What this is put on comes in softly each time `key` changes, but not when the page opens. `way` says from which side: 1 from the right, -1 from the left. */
export function useEnter<K>(key: K, way: (old: K, now: K) => number = () => 0, far = 18) {
  const ref = useRef<HTMLDivElement>(null), last = useRef(key)
  useLayoutEffect(() => {
    const old = last.current
    last.current = key
    if (old === key || still()) return
    const side = Math.sign(way(old, key))
    // Not from nothing, or the whole page would blink. Changed again halfway, it goes on from how much of it is seen.
    const el = ref.current
    if (!el) return
    const half = el.getAnimations().length ? place(el) : undefined, start = side ? `translateX(${side * far}px)` : 'translateY(8px)'
    el.animate([{ opacity: half ? Math.min(Math.max(Number(half.opacity), .35), .8) : .35, transform: half ? half.transform : start }, { opacity: 1, transform: 'none' }], moves(230))
  }, [key])
  return ref
}
/** A card that gets longer or shorter does so smoothly, and what is below it follows. */
export function stretch(el: HTMLElement | null, change: () => void) {
  if (!el || still()) { change(); return }
  const old = el.offsetHeight
  flushSync(change)
  for (const a of el.getAnimations()) if (a.id === 'stretch') a.cancel()
  if (Math.abs(el.offsetHeight - old) > 1) el.animate([{ height: `${old}px`, overflow: 'hidden' }, { height: `${el.offsetHeight}px`, overflow: 'hidden' }], moves(260)).id = 'stretch'
}
/** Glides from an old place to where it is now, on top of any other movement it is in. */
const glideFrom = (el: HTMLElement, y: number, time: KeyframeAnimationOptions = moves(220)) => {
  const by = y - boxOf(el).y
  if (Math.abs(by) >= 1 && !still()) el.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { ...time, composite: 'add' }).id = 'glide'
}
const stop = (el: HTMLElement) => { for (const a of el.getAnimations()) if (a.id === 'glide') a.cancel() }
/** What is marked with data-low makes room for the keyboard, and glides there from wherever it is right now. */
export function glide(change: () => void) {
  const all = [...root().querySelectorAll<HTMLElement>('[data-low]')].filter(el => !el.parentElement!.closest('[data-low]')).map(el => ({ el, y: boxOf(el).y }))
  change()
  // As long as the keyboard of an iPhone takes, and in the same way, so they move as one.
  for (const { el, y } of all) { stop(el); glideFrom(el, y, { duration: pause(250), easing: 'cubic-bezier(.38, .7, .125, 1)' }) }
}
/** The same for one thing that gets another place because `key` changes. */
export function useGlide<K>(ref: { current: HTMLElement | null }, key: K) {
  const last = useRef(key), y = useRef<number | undefined>(undefined)
  if (last.current !== key && ref.current) y.current = boxOf(ref.current).y
  last.current = key
  useLayoutEffect(() => { const el = ref.current, from = y.current; y.current = undefined; if (el && from !== undefined) { stop(el); glideFrom(el, from) } }, [key])
}

// MARK: Saving

/** Says "here it is": a small bounce and a flash of light. */
export function land(el: Element | null | undefined, delay = 0) {
  if (!el || still()) return
  el.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: 1.045, filter: 'brightness(1.45)', offset: .3 }, { scale: 1, filter: 'brightness(1)' }], { ...moves(300), easing: 'ease-in-out', delay })
}
const page = () => root().querySelector<HTMLElement>(':scope > .fill')!, named = (id: string) => `[data-key="${CSS.escape(id)}"]`
/** On the screen, and not under the bars. */
const inSight = (el: HTMLElement) => { const b = boxOf(el), y = b.y + b.height / 2; return b.width > 0 && y > 70 && y < root().offsetHeight - 100 }
/** Something saved in a pop-up shows itself on the page below, once the pop-up is out of the way. */
export function arrive(id: string, isNew: boolean) {
  if (still()) return
  requestAnimationFrame(() => {
    const open = [...root().querySelectorAll<HTMLElement>('.fill:not(.closing) > .sheet')].reverse(), el = [...open, page()].map(p => p.querySelector<HTMLElement>(named(id))).find(e => e)
    const delay = layers.value.some(l => l.closing) ? pause(260) : 0
    if (!el) return
    if (isNew) el.animate([{ opacity: 0, scale: .86 }, { opacity: 1, scale: 1 }], { ...moves(300, .2), delay, fill: 'backwards' }); else land(el, delay)
  })
}

/** While a saved amount is on its way, the totals wait for it. */
export const onItsWay = signal(false)
/** The value from before, until the amount has landed. `of` says whose value it is: someone else's is shown at once. */
export function useLanded<T>(value: T, of: string): T {
  const kept = useRef({ value, of })
  if (!onItsWay.value || kept.current.of !== of) kept.current = { value, of }
  return kept.current.value
}
const flight = 380
let landing = 0
/** From the tap on Done on. It ends by itself, whatever happens to the page. */
export function setOff(wait: number) { if (still()) return; onItsWay.value = true; clearTimeout(landing); landing = window.setTimeout(() => { onItsWay.value = false }, wait + pause(flight)) }
/** The amount flies from the page where it was typed to where it now counts: its line, its category, or else the total. Answers where that is. */
export function fly(from: Element | null | undefined, ids: string[]): Box | undefined {
  if (still() || !from) return
  const all = ids.map(id => page().querySelector<HTMLElement>(named(id))), to = [...all, page().querySelector<HTMLElement>('[data-land]')].find(e => e && inSight(e))
  if (!to) return
  const a = boxOf(from), b = boxOf(to), x = b.x + b.width / 2 - a.x - a.width / 2, y = b.y + b.height / 2 - a.y - a.height / 2, time = { duration: pause(flight), fill: 'both' as const }
  // Sideways and down at their own pace, which makes the way a curve.
  const across = document.createElement('div'), down = document.createElement('div'), word = from.cloneNode(true) as HTMLElement
  Object.assign(across.style, { position: 'absolute', left: `${a.x}px`, top: `${a.y}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: '15', pointerEvents: 'none' })
  for (const e of word.querySelectorAll('.turn')) e.classList.remove('turn')
  across.className = 'flying'; across.setAttribute('aria-hidden', 'true'); (from as HTMLElement).style.visibility = 'hidden'
  down.append(word); across.append(down); root().append(across)
  across.animate([{ transform: 'none' }, { transform: `translateX(${x}px)` }], { ...time, easing: 'cubic-bezier(.35, 0, .3, 1)' })
  down.animate([{ transform: 'none' }, { transform: `translateY(${y}px)` }], { ...time, easing: 'cubic-bezier(.55, -.12, .45, 1)' })
  word.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.36)', opacity: 1, offset: .82 }, { transform: 'scale(.2)', opacity: 0 }], { ...time, easing: 'ease-in-out' })
  setTimeout(() => across.remove(), pause(flight) + 20)
  land(to, pause(flight - 50))
  return b
}
/** The page then closes into that place too. */
export const into = (box: Box, color: string, radius: number): Origin => ({ ...box, color, radius })
