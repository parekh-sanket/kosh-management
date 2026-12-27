import { flushSync } from 'preact/compat'
import { boxOf, entry, layers, root, type Box } from './app.ts'
import { moves, pause, still } from './motion.ts'

// Something that is deleted is swiped away to the left, and then the others close the gap.

/** Deletes at once, and shows it on whatever has this `data-key`. `change` does the deleting, and may close the page it was asked on.
    What leaves is only a picture by then, so nothing waits for it and nothing can be deleted twice. */
export const sweep = (id: string, change: () => void) => rearrange(change, id)
/** The same without anything leaving: whatever is new comes in, and the others make room. */
export const arrange = (change: () => void) => rearrange(change)
function rearrange(change: () => void, id?: string) {
  const mark = id === undefined ? '[data-key]' : `[data-key="${CSS.escape(id)}"]`, pages = [...root().querySelectorAll<HTMLElement>('.sheet')].reverse()
  // On the top-most page that shows it.
  const page = pages.find(p => p.querySelector(mark)) ?? root().querySelector<HTMLElement>(':scope > .fill')!, target = page.querySelector<HTMLElement>(mark)
  if (still() || id !== undefined && !target?.offsetWidth) { change(); return }
  const all = () => [...page.querySelectorAll<HTMLElement>('[data-key]')], old = new Map(all().map(el => [el.dataset.key!, { el, box: boxOf(el) }]))
  const cards = [...page.querySelectorAll<HTMLElement>('[data-grow]')].map(el => ({ el, height: el.offsetHeight })), editing = !!entry.value
  const picture = id !== undefined && target!.cloneNode(true) as HTMLElement, quiet = [...old.values()].filter(o => o.el.classList.contains('place'))
  for (const { el } of quiet) el.style.transition = 'none'
  flushSync(change)
  // Measured without what is still moving from the last time.
  for (const a of document.getAnimations()) if (a.id === 'arrange') a.cancel()
  const now = all().map(el => ({ el, key: el.dataset.key!, box: boxOf(el) }))
  requestAnimationFrame(() => { for (const { el } of quiet) el.style.transition = '' })
  if (id !== undefined && now.some(n => n.key === id)) return
  // First the page on top gets out of the way.
  const delay = layers.value.some(l => l.closing) ? pause(260) : editing && !entry.value ? pause(170) : 0
  if (picture) leave(picture, old.get(id!)!.box, page.classList.contains('sheet') ? 25 : 5, delay)

  const slide = { ...moves(300, .15), delay: delay + (picture ? pause(150) : 0), fill: 'backwards' as const }, named = { ...slide, id: 'arrange' }, moved = new Map<Element, { x: number; y: number }>()
  // The card around a line gets smaller. What is below it follows by itself.
  let shrinks = false
  for (const { el, height } of cards) if (el.isConnected && Math.abs(el.offsetHeight - height) > 1) { shrinks = true; el.animate([{ height: `${height}px` }, { height: `${el.offsetHeight}px` }], named) }
  for (const { el, key, box } of now) {
    const was = old.get(key)?.box, outer = el.parentElement!.closest('[data-key]'), by = (outer && moved.get(outer)) ?? { x: 0, y: 0 }
    if (!was) { if (!outer || old.has(outer.getAttribute('data-key')!)) el.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], named); continue }
    const x = was.x - box.x, y = was.y - box.y
    moved.set(el, { x, y })
    if (shrinks && el.querySelector('[data-grow]')) continue
    if (Math.hypot(x - by.x, y - by.y) > .5) el.animate([{ translate: `${x - by.x}px ${y - by.y}px` }, { translate: '0px 0px' }], named)
    if (el.classList.contains('place') && Math.hypot(was.width - box.width, was.height - box.height) > 1) el.animate([{ width: `${was.width}px`, height: `${was.height}px` }, { width: `${box.width}px`, height: `${box.height}px` }], named)
  }
}

function leave(picture: HTMLElement, at: Box, zIndex: number, delay: number) {
  const frame = document.createElement('div')
  Object.assign(frame.style, { position: 'absolute', left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px`, zIndex: String(zIndex), pointerEvents: 'none' })
  frame.className = 'leaving'; frame.inert = true; frame.setAttribute('aria-hidden', 'true')
  picture.removeAttribute('data-key')
  Object.assign(picture.style, { transform: 'none', width: '100%', height: '100%' })
  frame.append(picture); root().append(frame)
  const ms = pause(340)
  frame.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .45 }, { transform: `translateX(${-at.x - at.width}px)`, opacity: 0 }], { duration: ms, delay, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'both' })
  // By the clock, so the picture is gone also when the phone showed something else meanwhile.
  setTimeout(() => frame.remove(), delay + ms + 20)
}
