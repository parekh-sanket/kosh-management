import { effect } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { calm, closeLayer, closePanel, entry, iPhone, layers, panel, question, screen, touch } from './app.ts'
import { pause } from './motion.ts'

// The back button of an Android, and its swipe from the edge: it closes what was opened last, then goes to Home, and only from there it
// leaves the app. The browser gets one step for everything that is open, made when it opens: Android skips steps that are made without a tap.

interface Step { key: string; close: () => void }
let steps: Step[] = [], at = 0, going = 0, waiting = 0, planned = false
const used = touch && !iPhone, inside = new Set<string>()

/** The browser gets as many steps as there are things open. A new one at once, because it only counts just after a tap. Taking one away waits until
    nothing moves any more: it holds up the page for a moment, and often the next thing opens and needs that step again. */
function match(still = false) {
  planned = false
  if (going) return
  clearTimeout(waiting)
  if (steps.length < at) {
    if (!still) { waiting = window.setTimeout(match, pause(450), true); return }
    // Should the browser never answer, it goes on from where it is. It never goes back twice.
    going = window.setTimeout(() => { going = 0; at = Math.min(place(), steps.length); match() }, 2_000); history.go(steps.length - at)
  } else while (at < steps.length) history.pushState({ back: ++at }, '')
}
const place = () => Number((history.state as { back?: number } | null)?.back ?? 0)
const plan = () => { if (!planned) { planned = true; setTimeout(match) } }
/** The same thing closed and another one opened at once needs no new step. */
function set(key: string, close: (() => void) | undefined, first = false) {
  const known = steps.find(s => s.key === key)
  if (known && close) { known.close = close; return }
  if (!known && !close) return
  steps = known ? steps.filter(s => s !== known) : first ? [{ key, close: close! }, ...steps] : [...steps, { key, close: close! }]
  plan()
}

export function startBack() {
  if (!used) return
  at = place(); if (at) plan()
  addEventListener('popstate', () => {
    // Back only took a step of something that was already closed: what is open now closes too.
    const own = going, open = !own && at > steps.length ? steps.length - 1 : undefined
    clearTimeout(going); going = 0; at = place()
    // What it closes is taken out first, so closing it makes no step of its own.
    if (!own) while (steps.length > Math.max(open ?? at, 0)) { const last = steps.at(-1)!; steps = steps.slice(0, -1); last.close() }
    match()
  })
  effect(() => { set('tab', screen.value === 'Home' ? undefined : () => { screen.value = 'Home' }, true) })
  effect(() => {
    const now = layers.value.filter(l => !l.closing)
    for (const s of steps) if (s.key.startsWith('layer ') && !now.some(l => `layer ${l.id}` === s.key)) {
      // What was open inside it goes with it, also while it still slides away.
      for (let next = steps[steps.indexOf(s) + 1]; next && inside.has(next.key); next = steps[steps.indexOf(s) + 1]) set(next.key, undefined)
      set(s.key, undefined)
    }
    for (const l of now) set(`layer ${l.id}`, () => closeLayer(l.id))
  })
  effect(() => { set('entry', entry.value && (() => { (document.activeElement as HTMLElement | null)?.blur(); calm(); entry.value = undefined })) })
  effect(() => { set('list', panel.value && closePanel) })
  // The same as its Cancel button.
  effect(() => { const q = question.value; set('question', q && (() => { calm(); question.value = undefined; q.buttons.find(b => /^(Cancel|Close|OK)$/.test(b.name))?.run?.() })) })
}
/** For something open that only its own page knows about, like a page inside Settings. */
export function useBack(key: string, close: (() => void) | undefined) {
  const last = useRef(close), on = !!close
  last.current = close
  useEffect(() => { if (!used || !on) return; inside.add(key); set(key, () => last.current?.()); return () => set(key, undefined) }, [key, on])
}
