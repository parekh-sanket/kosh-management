import { signal } from '@preact/signals'
import { addMonths, dayOf, monthOf, monthRange, wideMonth, year, yearRange } from '../core/dates.ts'
import { dueReview, dueYear, hasReview, hasYear, reviewDays, type Shown } from '../core/review.ts'
import { boxOf, calm, demo, entry, layers, panel, question, settings, space, store, who, type Box } from './app.ts'

// The review of a month and of a year: when it opens, and what the phone remembers of it. What it looks like is in src/pages/review.tsx.

/** With `year` it is about the whole year that `month` begins. */
export interface Showing { month: number; year?: boolean; person: string | undefined; from: Box | undefined }
export const showing = signal<Showing | undefined>(undefined)
const key = `${space}.review`, yearKey = `${space}.yearShown`
const read = (): Shown | undefined => { try { const s = JSON.parse(localStorage.getItem(key) ?? 'null') as Shown | null; return s && [s.month, s.times, s.at].every(Number.isFinite) ? s : undefined } catch { return undefined } }

const readYear = () => { try { const s = JSON.parse(localStorage.getItem(yearKey) ?? 'null') as { year: number; at: number } | null; return s && [s.year, s.at].every(Number.isFinite) ? s : undefined } catch { return undefined } }

export const lastMonth = (now = Date.now()) => addMonths(monthRange(now).from, -1)
/** The year that is over, or this one when there is nothing from before it. */
export const lastYear = (now = Date.now()) => { const { from } = yearRange(now), old = addMonths(from, -12); return hasYear(store, old, who()) ? old : from }
/** The demo that shows it on any day: ?demo&review for a month, and ?demo=24&review=year for a year as well. */
const wanted = demo === null ? null : new URLSearchParams(location.search).get('review'), inDemo = wanted !== null, yearDemo = wanted === 'year'
/** Whether Home has a button for it: in the first days of the month, or always in the demo. */
export const reviewOnHome = (now = Date.now()) => (inDemo || dayOf(now) <= reviewDays) && settings.review.value !== 0 && hasReview(store, lastMonth(now), who())
export const yearOnHome = (now = Date.now()) => (yearDemo || !inDemo && monthOf(now) === 0 && dayOf(now) <= reviewDays && lastYear(now) < yearRange(now).from) && settings.yearReview.value && hasYear(store, lastYear(now), who())
export const yearName = (at: number) => `${year(at)} review`
export const reviewName = (month: number) => `${wideMonth(month)} review`
export function openReview(month: number, from?: Box) { panel.value = undefined; calm(250); showing.value = { month, person: who(), from } }
export function openYear(at: number, from?: Box) { panel.value = undefined; calm(250); showing.value = { month: at, year: true, person: who(), from } }
/** Holding +: last month, or in January the year when only that one is switched on. */
export function holdReview(from: Box) {
  const month = lastMonth()
  if (settings.review.value > 0 && hasReview(store, month, who())) openReview(month, from); else if (yearOnHome() || settings.yearReview.value && monthOf(Date.now()) === 0 && hasYear(store, lastYear(), who())) openYear(lastYear(), from)
}

const monthText = (at: number) => `${year(at)}-${String(monthOf(at) + 1).padStart(2, '0')}`
/** The last page was there, so it has done its work. Only for what is over: the year so far comes again when it is complete. */
export function seen({ month, year: whole }: Pick<Showing, 'month' | 'year'>, now = Date.now()) {
  if (whole) { if (yearRange(month).to <= now) settings.yearSeen.value = Math.max(settings.yearSeen.value, year(month)) }
  else if (monthRange(month).to <= now && monthText(month) > settings.monthSeen.value) settings.monthSeen.value = monthText(month)
}

/** Never over something you are doing. */
const busy = () => !!(entry.value || layers.value.length || panel.value || question.value || showing.value || document.hidden)
function look() {
  if (busy() || demo !== null && !inDemo) return
  const now = Date.now(), was = read(), wasYear = readYear(), button = document.querySelector('[data-review]'), box = button ? boxOf(button) : undefined
  // The year first, once. The month comes an hour later or more, so there are never two in a row.
  const due = yearDemo && settings.yearReview.value && hasYear(store, lastYear(now), who()) ? lastYear(now) : inDemo ? undefined : dueYear(store, settings.yearReview.value, wasYear, was, who(), now)
  if (due !== undefined && (inDemo || year(due) > settings.yearSeen.value)) {
    if (!inDemo) try { localStorage.setItem(yearKey, JSON.stringify({ year: due, at: now })) } catch { return }
    openYear(due, box); return
  }
  if (!settings.review.value || wasYear && Math.abs(now - wasYear.at) < 3_600_000) return
  const month = inDemo ? lastMonth(now) : dueReview(store, was, settings.review.value, who(), now)
  if (month === undefined || !inDemo && monthText(month) <= settings.monthSeen.value) return
  if (!inDemo) try { localStorage.setItem(key, JSON.stringify({ month, times: was?.month === month ? was.times + 1 : 1, at: now })) } catch { return }
  openReview(month, box)
}
export function startReview() {
  // First Home is there and can be used, then this comes.
  setTimeout(look, 900)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !inDemo) setTimeout(look, 700) })
}
