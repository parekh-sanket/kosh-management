import { addDays, addMonths, dayOf, monthOf, monthRange, monthsBetween, weekdayOf, yearRange, type Range } from './dates.ts'
import { budgetsFor, comparison, isWhole, overallBudget, spentOf, unusedDays, type Delta } from './insights.ts'
import type { Budget } from './model.ts'
import type { Store } from './store.ts'

/** The first days of a month, in which the month before is shown. */
export const reviewDays = 5
/** How many earlier months "usual" is made of. */
const back = 3
/** Less than this is not worth a word. */
const little = 100_00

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
  const main = overallBudget(store, person, moment), limit = main?.period === 1 && !main.day ? main.paise : undefined, changes = known ? c.categories.filter(d => Math.abs(d.more) >= little) : []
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

// MARK: A year

/** What the review of a year tells. Amounts "a month" are averages of months that are over and were written down from their first day. */
export interface YearReview {
  /** When the year begins. */
  year: number; total: number
  /** The year is still running. */
  soFar: boolean
  /** A budget for the whole year, if there is one. */
  limit?: number
  /** All of the year before, only when both are complete. */
  before?: number
  aMonth?: number
  /** What each month cost, from January. `most` and `least` only when it is one month, and `least` only without months that cost nothing. */
  months: number[]; most?: { month: number; paise: number }; least?: { month: number; paise: number }
  top: { id: string; paise: number }[]
  /** A month on average, next to the same months of the year before, or else next to the first three months. */
  against?: 'year' | 'start'; up?: Delta; down?: Delta
  day?: { at: number; paise: number; days: number[] }; note?: { note: string; paise: number }
  /** In how many months the budget was kept. */
  kept?: { months: number; of: number }
  /** `biggest`: nothing cost more, also not something that was removed since. */
  next?: { id: string; paise: number; above: boolean; monthly: boolean; biggest: boolean; budget?: Budget }
}

/** The first expense of someone, or of everyone. */
const firstOf = (store: Store, person?: string): number | undefined => person ? store.ask(`first ${person}`, () => { let first: number | undefined; store.table.each({ person }, r => { if (first === undefined || r.date < first) first = r.date }); return first }) : store.firstDate
/** The months of a year that can be compared: complete ones, from the first that was written down from its beginning. */
function steady(range: Range, first: number | undefined, now: number): { from: number; to: number; count: number } | undefined {
  if (first === undefined) return undefined
  const begun = monthRange(first), from = Math.max(range.from, isWhole(begun, first) ? begun.from : begun.to), to = Math.min(range.to, monthRange(now).from)
  return to > from ? { from, to, count: monthsBetween(from, to) } : undefined
}

export function yearReview(store: Store, at: number, person?: string, now = Date.now()): YearReview {
  const range = yearRange(at), q = person ? { person } : {}, first = firstOf(store, person), soFar = range.to > now, months = store.bars(q, range, 'month'), total = months.reduce((a, b) => a + b, 0)
  const own = steady(range, first, now), old = steady(yearRange(addMonths(range.from, -1)), first, now), spent = (r: Range) => store.spentOn({ ...q, range: r })
  const used = months.flatMap((paise, month) => paise > 0 ? [{ month, paise }] : []), sorted = [...used].sort((a, b) => b.paise - a.paise), whole = own ? used.filter(u => { const start = addMonths(range.from, u.month); return start >= own.from && start < own.to }) : []
  const most = sorted.length > 1 && sorted[0]!.paise > sorted[1]!.paise ? sorted[0] : undefined, low = whole.length > 2 && whole.length === own!.count ? [...whole].sort((a, b) => a.paise - b.paise) : [], least = low[0] && low[0].paise < low[1]!.paise ? low[0] : undefined
  // The same months of both years, so a festival or a holiday is in both or in neither.
  const from = own && old && Math.max(own.from, addMonths(old.from, 12)), same = own && from && own.to > from ? { from, to: own.to, count: monthsBetween(from, own.to) } : undefined
  const pair = same && same.count >= 3 ? { now: same, then: { from: addMonths(same.from, -12), to: addMonths(same.to, -12) }, count: same.count, against: 'year' as const }
    : own && own.count >= 6 ? { now: { from: addMonths(own.to, -3), to: own.to }, then: { from: own.from, to: addMonths(own.from, 3) }, count: 3, against: 'start' as const } : undefined
  const each = (r: Range) => new Map(store.totals({ ...q, range: r }).map(t => [t.id, t.paise])), a = pair && each(pair.now), b = pair && each(pair.then)
  const changes: Delta[] = pair ? [...new Set([...a!.keys(), ...b!.keys()])].map(id => { const paise = Math.round((a!.get(id) ?? 0) / pair.count), before = Math.round((b!.get(id) ?? 0) / pair.count); return { id, now: paise, before, more: paise - before } }).filter(d => Math.abs(d.more) >= little).sort((x, y) => Math.abs(y.more) - Math.abs(x.more)) : []
  const up = changes.find(d => d.more > 0), down = changes.find(d => d.more < 0), totals = store.totals({ ...q, range }), top = totals.slice(0, 3).map(t => ({ id: t.id, paise: t.paise }))
  // The costliest day, with the month it was in. Not when another day cost as much, or when there was only one.
  let day: YearReview['day'], ties = 0, seen = 0
  for (const { month } of used) { const start = addMonths(range.from, month), days = store.bars(q, monthRange(start), 'day'); days.forEach((paise, i) => { if (!paise) return; seen++; if (paise === day?.paise) ties++; else if (paise > (day?.paise ?? 0)) { day = { at: addDays(start, i), paise, days }; ties = 0 } }) }
  if (ties || seen < 2) day = undefined
  const [note] = store.noteTotals({ ...q, range }, 1), main = overallBudget(store, person, Math.min(range.to - 1, now))
  const limits = own ? Array.from({ length: own.count }, (_, i) => monthRange(addMonths(own.from, i))).flatMap(r => { const m = overallBudget(store, person, r.to - 1); return m?.period === 1 && !m.day ? [spent(r) <= m.paise] : [] }) : [], kept = limits.filter(Boolean).length
  // Only what someone can still choose is worth a budget.
  const usable = (id: string) => { const c = store.category(id); return !!c && !c.archived && (!person || store.belongs(c, person)) }, far = changes.find(d => d.more > d.before * .1 && usable(d.id)), big = totals.find(t => usable(t.id)), id = far?.id ?? big?.id
  const usual = id && own ? Math.round(store.spentOn({ ...q, categoryID: id, range: { from: own.from, to: own.to } }) / own.count) : 0, budget = budgetsFor(store, undefined, now).find(x => x.period === 1 && x.person === person && x.categoryID === id)
  return {
    year: range.from, total, soFar, months, top, ...(main?.period === 12 ? { limit: main.paise } : {}), ...(own?.count === 12 && old?.count === 12 ? { before: spent(old) } : {}), ...(own && own.count > 1 ? { aMonth: Math.round(spent(own) / own.count) } : {}),
    ...(most ? { most } : {}), ...(least && least.month !== most?.month ? { least } : {}), ...(pair && (up || down) ? { against: pair.against } : {}), ...(up ? { up } : {}), ...(down ? { down } : {}), ...(day ? { day } : {}), ...(note ? { note: { note: note.note, paise: note.paise } } : {}),
    ...(limits.length > 1 && kept * 2 >= limits.length ? { kept: { months: kept, of: limits.length } } : {}),
    ...(id ? { next: { id, paise: far?.more ?? (usual || big!.paise), above: !!far, monthly: !!far || usual > 0, biggest: id === totals[0]!.id, ...(budget ? { budget } : {}) } } : {}),
  }
}

export const hasYear = (store: Store, at: number, person?: string) => store.spentOn({ ...(person ? { person } : {}), range: yearRange(at) }) > 0
/** The years with something to tell, the newest first. */
export function yearsOf(store: Store, person?: string, now = Date.now()): number[] {
  const first = firstOf(store, person), all: number[] = []
  if (first !== undefined) for (let at = yearRange(now).from; at >= yearRange(first).from; at = addMonths(at, -12)) if (hasYear(store, at, person)) all.push(at)
  return all
}
/** An hour between two reviews, so there are never two in a row. */
const rest = 3_600_000
/** The year to show by itself now: once, in January. A year with a single month says the same as the review of that month. */
export function dueYear(store: Store, on: boolean, shown: { year: number } | undefined, month: Shown | undefined, person: string | undefined, now = Date.now()): number | undefined {
  if (!on || monthOf(now) !== 0) return undefined
  const { from } = yearRange(addMonths(yearRange(now).from, -1))
  if (shown?.year === from || month && Math.abs(now - month.at) < rest) return undefined
  return store.bars(person ? { person } : {}, yearRange(from), 'month').filter(paise => paise > 0).length > 1 ? from : undefined
}

// MARK: When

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
