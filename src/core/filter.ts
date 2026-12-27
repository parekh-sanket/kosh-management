import { addDays, addMonths, dayMonth, dayRange, dayTitle, monthName, monthRange, sameDay, sameMonth, sameYear, startOfDay, year, yearRange, type Range } from './dates.ts'
import type { Query } from './model.ts'
import type { Store } from './store.ts'

/** What History shows. */
export interface Filter {
  when: 'day' | 'month' | 'year' | 'all' | 'custom'
  /** Any moment in the day, month or year being shown, or the first of the custom dates. */
  from: number
  /** Only for custom dates. */
  to: number
  person?: string; categoryID?: string; payment?: string
  text: string
  /** Only this exact note, when it was tapped somewhere. Typing goes back to searching. */
  wholeNote?: boolean
}
export const newFilter = (more: Partial<Filter> = {}): Filter => ({ when: 'month', from: Date.now(), to: Date.now(), text: '', ...more })
/** Whose expenses these are does not count: someone is always chosen. */
export const isNarrowed = (f: Filter) => !!(f.categoryID || f.payment || f.text)

export function filterRange(f: Filter): Range | undefined {
  switch (f.when) {
    case 'all': return undefined
    case 'day': return dayRange(f.from)
    case 'month': return monthRange(f.from)
    case 'year': return yearRange(f.from)
    // Works whichever way round the two dates were picked, and includes the whole last day.
    case 'custom': return { from: startOfDay(Math.min(f.from, f.to)), to: addDays(startOfDay(Math.max(f.from, f.to)), 1) }
  }
}
export function filterQuery(f: Filter, text = true): Query {
  const range = filterRange(f), q: Query = {}
  if (range) q.range = range
  if (f.person) q.person = f.person
  if (f.categoryID) q.categoryID = f.categoryID
  if (f.payment) q.payment = f.payment
  if (text && f.text.trim()) { q.text = f.text.trim(); if (f.wholeNote) q.wholeNote = true }
  return q
}
/** The next or previous day, month or year. Nothing when there is none, or it is still to come. */
export function moved(f: Filter, step: 1 | -1, now = Date.now()): Filter | undefined {
  if (f.when === 'all' || f.when === 'custom') return undefined
  // From the start of it, so the 31st does not skip a short month.
  const start = filterRange(f)!.from, from = f.when === 'day' ? addDays(start, step) : addMonths(start, f.when === 'month' ? step : step * 12)
  return from <= now ? { ...f, from } : undefined
}
export function filterTitle(f: Filter, now = Date.now()) {
  switch (f.when) {
    case 'day': return dayTitle(f.from)
    case 'month': return monthName(f.from)
    case 'year': return String(year(f.from))
    case 'all': return 'All time'
    case 'custom': {
      const first = Math.min(f.from, f.to), last = Math.max(f.from, f.to)
      // One day is named once, and the year is there unless both are in this one.
      if (sameDay(first, last)) return dayTitle(first)
      const short = sameYear(first, now) && sameYear(last, now)
      return [first, last].map(d => dayMonth(d) + (short ? '' : ` ${year(d)}`)).join(' to ')
    }
  }
}
/** The day, month or year that was the current one stays the current one after midnight. */
export function follow(f: Filter, last: number, now: number): Filter {
  const was = f.when === 'day' ? sameDay(f.from, last) : f.when === 'month' ? sameMonth(f.from, last) : f.when === 'year' && sameYear(f.from, last)
  return was ? { ...f, from: now } : f
}
/** Without choices that are not there at all any more. The same one when nothing changed. */
export function existing(f: Filter, store: Store): Filter {
  const pay = !f.payment || store.item('payments', f.payment), category = !f.categoryID || store.category(f.categoryID)
  if (pay && category) return f
  const next = { ...f }
  if (!pay) delete next.payment
  if (!category) delete next.categoryID
  return next
}
/** Clears choices that were deleted in Settings, and a category this person does not have. */
export function tidy(f: Filter, store: Store, person: string | undefined): Filter {
  const next = { ...f }
  if (f.payment && !store.item('payments', f.payment)) delete next.payment
  if (f.categoryID && !store.categoryChoices(person).some(c => c.id === f.categoryID)) delete next.categoryID
  return next
}
