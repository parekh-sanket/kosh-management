import { signal } from '@preact/signals'
import { addMonths, dayOf, monthRange, wideMonth } from '../core/dates.ts'
import { dueReview, hasReview, reviewDays, type Shown } from '../core/review.ts'
import { boxOf, calm, demo, entry, layers, panel, question, settings, space, store, who, type Box } from './app.ts'

// The review of a month: when it opens, and what the phone remembers of it. What it looks like is in src/pages/review.tsx.

export interface Showing { month: number; person: string | undefined; from: Box | undefined }
export const showing = signal<Showing | undefined>(undefined)
const key = `${space}.review`
const read = (): Shown | undefined => { try { const s = JSON.parse(localStorage.getItem(key) ?? 'null') as Shown | null; return s && [s.month, s.times, s.at].every(Number.isFinite) ? s : undefined } catch { return undefined } }

export const lastMonth = (now = Date.now()) => addMonths(monthRange(now).from, -1)
/** Whether Home has a button for it: in the first days of the month, or always in the demo that shows it. */
const inDemo = demo !== null && new URLSearchParams(location.search).has('review')
export const reviewOnHome = (now = Date.now()) => (inDemo || dayOf(now) <= reviewDays) && settings.review.value !== 0 && hasReview(store, lastMonth(now), who())
export const reviewName = (month: number) => `${wideMonth(month)} review`
export function openReview(month: number, from?: Box) { panel.value = undefined; calm(250); showing.value = { month, person: who(), from } }

/** Never over something you are doing. */
const busy = () => !!(entry.value || layers.value.length || panel.value || question.value || showing.value || document.hidden)
function look() {
  if (busy() || !settings.review.value || demo !== null && !inDemo) return
  const now = Date.now(), was = read(), month = inDemo ? lastMonth(now) : dueReview(store, was, settings.review.value, who(), now)
  if (month === undefined) return
  if (!inDemo) try { localStorage.setItem(key, JSON.stringify({ month, times: was?.month === month ? was.times + 1 : 1, at: now })) } catch { return }
  const button = document.querySelector('[data-review]')
  openReview(month, button ? boxOf(button) : undefined)
}
export function startReview() {
  // First Home is there and can be used, then this comes.
  setTimeout(look, 900)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !inDemo) setTimeout(look, 700) })
}
