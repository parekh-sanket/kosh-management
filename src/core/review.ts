import { addMonths, dayOf, monthRange, weekdayOf } from './dates.ts'
import { budgetsFor, comparison, isWhole, overallBudget, spentOf, unusedDays, type Delta } from './insights.ts'
import type { Budget } from './model.ts'
import type { Store } from './store.ts'

/** The first days of a month, in which the month before is shown. */
export const reviewDays = 5
/** How many earlier months "usual" is made of. */
const back = 3
/** Less than this is not worth a word. */
const least = 100_00

/** What the review of a month tells. What there is nothing to say about is left out. */
export interface Review {
  month: number; total: number
  /** The limit for all spending, or else what is usual. */
  limit?: number; usual?: number
  top: { id: string; paise: number }[]
  up?: Delta; down?: Delta
  days: number[]; weekday?: { day: number; paise: number }; note?: { note: string; paise: number }
  good?: { id: string | undefined; paise: number; kept: boolean }
  /** Where to begin next month: far above usual, or else the biggest. */
  next?: { id: string; paise: number; above: boolean; budget?: Budget }
}

export function monthReview(store: Store, month: number, person?: string, now = Date.now()): Review {
  const range = monthRange(month), q = person ? { person } : {}, moment = range.to - 1, first = store.firstDate
  const c = comparison(store, range.from, { kind: 'average', count: back }, person, undefined, now)
  // "Usual" needs at least one month from beginning to end.
  const known = Array.from({ length: back }, (_, i) => monthRange(addMonths(range.from, -i - 1))).some(r => first !== undefined && r.to > first && isWhole(r, first))
  const top = store.totals({ ...q, range }).slice(0, 3).map(t => ({ id: t.id, paise: t.paise })), days = store.bars(q, range, 'day')
  const main = overallBudget(store, person, moment), limit = main?.period === 1 && !main.day ? main.paise : undefined, changes = known ? c.categories.filter(d => Math.abs(d.more) >= least) : []
  const up = changes.find(d => d.more > 0), down = changes.find(d => d.more < 0)
  // A day of the week counts by its average, so a month with five Sundays is not unfair.
  const unused = unusedDays(range, first), seen = days.length - unused >= 14, weekday = c.weekdays.reduce((best, paise, day) => paise > best.paise ? { day, paise } : best, { day: 0, paise: 0 })
  const [note] = store.noteTotals({ ...q, range }, 1)
  const own = budgetsFor(store, undefined, moment).filter(b => b.period === 1 && !b.day && b.person === person), kept = own.flatMap(b => { const spent = spentOf(store, b, moment); return spent > 0 && spent <= b.paise ? [{ id: b.categoryID, paise: b.paise - spent, part: spent / b.paise }] : [] })
  // The whole budget first, then the one that was hardest to keep.
  const best = kept.find(k => !k.id) ?? kept.sort((a, b) => b.part - a.part)[0]
  const good = best ? { id: best.id, paise: best.paise, kept: true } : down ? { id: down.id, paise: -down.more, kept: false } : undefined
  const far = up && up.more > up.before * .1 ? up : undefined, id = far?.id ?? top[0]?.id, budget = own.find(b => b.categoryID === id)
  return {
    month: range.from, total: days.reduce((a, b) => a + b, 0), top, days, ...(limit ? { limit } : {}), ...(known ? { usual: c.before } : {}), ...(up ? { up } : {}), ...(down ? { down } : {}),
    ...(seen && weekday.paise > 0 ? { weekday } : {}), ...(note ? { note: { note: note.note, paise: note.paise } } : {}), ...(good ? { good } : {}),
    ...(id ? { next: { id, paise: far?.more ?? top[0]!.paise, above: !!far, ...(budget ? { budget } : {}) } } : {}),
  }
}

/** Whether a month has something to tell. One without spending does too, but only for who spent in the months before: not for someone new,
    and not for ever for someone who has no expenses here. */
export const hasReview = (store: Store, month: number, person?: string) => Array.from({ length: back + 1 }, (_, i) => monthRange(addMonths(month, -i))).some(range => store.spentOn({ ...(person ? { person } : {}), range }) > 0)

/** What this phone remembers: which month was shown by itself, how often, and when. */
export interface Shown { month: number; times: number; at: number }
/** The month to show by itself now, if any. */
export function dueReview(store: Store, shown: Shown | undefined, most: number, person: string | undefined, now = Date.now()): number | undefined {
  if (!most || dayOf(now) > reviewDays) return undefined
  const range = monthRange(addMonths(monthRange(now).from, -1)), same = shown?.month === range.from
  // Not again within the hour: the app is often opened a few times in a row.
  if (same && (shown.times >= most || Math.abs(now - shown.at) < 3_600_000)) return undefined
  return hasReview(store, range.from, person) ? range.from : undefined
}
/** How many empty places a calendar has before the 1st. */
export const placesBefore = (month: number, firstDay: number) => (weekdayOf(month) - firstDay + 7) % 7
