import { addDays, dayMonth, dayName, daysInMonth, inRange, monthName, monthOf, MONTHS, monthRange, sameYear, year, type Range } from './dates.ts'
import { periods, periodTitle, type Budget, type Period } from './model.ts'

// Which amount a budget has when. A new amount starts in a month and never changes the months before it.
// Months are counted from the year 0 and days written as 20261225, so another time zone never moves them.

export const monthNumber = (at: number) => year(at) * 12 + monthOf(at)
export const monthStart = (n: number) => new Date(Math.floor(n / 12), n % 12, 1).getTime()
export const dayNumber = (at: number) => { const d = new Date(at); return d.getFullYear() * 10_000 + (d.getMonth() + 1) * 100 + d.getDate() }
export const dayStart = (n: number) => new Date(Math.floor(n / 10_000), Math.floor(n / 100) % 100 - 1, n % 100).getTime()

/** When a budget starts in a month: the 1st, or its own day. The 31st is the last day of a shorter month. */
export const startIn = (b: Pick<Budget, 'day'>, month: number) => { const first = monthStart(month); return b.day ? new Date(Math.floor(month / 12), month % 12, Math.min(b.day, daysInMonth(first))).getTime() : first }
/** The days a budget counts together: a block of the calendar, a month from its own day, or its own dates. */
export function budgetRange(b: Budget, at: number): Range {
  if (!b.period) return { from: dayStart(b.first!), to: addDays(dayStart(b.last!), 1) }
  if (!b.day) return monthRange(at, b.period)
  const month = monthNumber(at), n = at < startIn(b, month) ? month - 1 : month
  return { from: startIn(b, n), to: startIn(b, n + 1) }
}
/** The month in which the days it counts at a moment began. Its amounts go by this one. */
export const blockAt = (b: Budget, at: number) => monthNumber(b.period ? budgetRange(b, at).from : at)

/** From this month on, this amount. 0 is no budget. Month 0 is always. */
export interface Step { from: number; paise: number }
const stepsOf = (b: Budget): Step[] => b.amounts ?? [{ from: 0, paise: b.paise }]
const at = (steps: Step[], month: number) => steps.reduce((now, s) => s.from <= month ? s.paise : now, 0)
/** The amount in a month, 0 when there is none. Only for budgets that repeat. */
export const amountIn = (b: Budget, month: number) => at(stepsOf(b), month)

/** The budget as it is at a moment, with the amount of that moment, or nothing. */
export function inForce(b: Budget, moment: number): Budget | undefined {
  if (!b.period) return inRange(budgetRange(b, moment), moment) ? b : undefined
  if (!b.amounts) return b
  const paise = amountIn(b, blockAt(b, moment))
  return paise > 0 ? { ...b, paise } : undefined
}

/** Another amount from a month on, or only until one (which is no longer part of it). Afterwards it is again what it was. Nothing when no amount is left. */
export function withAmount(b: Budget, isNew: boolean, from: number, until: number | undefined, paise: number): Budget | undefined {
  const old = isNew ? [] : stepsOf(b), all = [...old.filter(s => s.from < from), { from, paise }, ...(until === undefined ? [] : [{ from: until, paise: at(old, until) }, ...old.filter(s => s.from > until)])]
  let last = 0
  const steps = all.filter(s => { const other = s.paise !== last; last = s.paise; return other }), kept = steps.findLast(s => s.paise > 0), { amounts: _, first: __, last: ___, ...rest } = b
  if (!kept) return undefined
  return { ...rest, paise: kept.paise, ...(steps.length === 1 && steps[0]!.from === 0 ? {} : { amounts: steps }) }
}

/** The old one until this month, and the new one from then on. */
export function continued(old: Budget, fresh: Budget, month: number): Budget {
  const now = withAmount(old, false, month, undefined, amountIn(fresh, month)) ?? old
  return stepsOf(fresh).filter(s => s.from > month).reduce((b, s) => withAmount(b, false, s.from, undefined, s.paise) ?? b, now)
}

/** The next time something changes: it starts, gets another amount, or (0) ends. */
export function nextChange(b: Budget, now: number): { at: number; paise: number } | undefined {
  if (!b.period) return dayStart(b.first!) > now ? { at: dayStart(b.first!), paise: b.paise } : undefined
  const next = b.amounts?.find(s => s.from > blockAt(b, now))
  return next && { at: startIn(b, next.from), paise: next.paise }
}
/** The last moment of a budget that is over and does not come back. */
export function endedAt(b: Budget, now: number): number | undefined {
  if (inForce(b, now) || nextChange(b, now)) return undefined
  return b.period ? startIn(b, b.amounts!.at(-1)!.from) - 1 : budgetRange(b, now).to - 1
}
/** Whether it counts in this month or a later one. */
export const countsAfter = (b: Budget, month: number) => amountIn(b, month) > 0 || !!b.amounts?.some(s => s.from > month && s.paise > 0)
/** The month its amount changes next after this one, or nothing. */
export const stepAfter = (b: Budget, month: number) => b.amounts?.find(s => s.from > month)?.from
/** For the same person and category, and as long. They may start on another day. */
export const sameUse = (a: Budget, b: Budget) => a.person === b.person && a.categoryID === b.categoryID && a.period === b.period
/** For the same person, category and length, from the same day. */
export const sameKind = (a: Budget, b: Budget) => sameUse(a, b) && (a.day ?? 1) === (b.day ?? 1)
/** Whether it starts later in the month than the other one. */
export const later = (a: Budget, b: Budget) => (a.day ?? 1) > (b.day ?? 1)
/** When the day it starts on was changed, the last days of the old one can lie under the new one. Then only the one that began last counts. */
export const counting = (all: Budget[], now: number) => { const start = (b: Budget) => budgetRange(b, now).from; return all.some(b => b.day) ? all.filter(b => b.period !== 1 || !all.some(o => o !== b && sameUse(o, b) && (start(o) > start(b) || start(o) === start(b) && o.id > b.id))) : all }
/** Two of the same kind cannot both count. */
export const sameBudget = (a: Budget, b: Budget) => sameKind(a, b) && (a.period !== 0 || a.first! <= b.last! && b.first! <= a.last!)

/** Two of the same use from another day, made on two phones: the newest counts, and the older one not in those months. Undefined when they already
    fit. In the first month of the one that starts later in the month both count, because the other one goes on until that day. */
export function givenWay(old: Budget, newest: Budget, now: number): Budget | 'gone' | undefined {
  const here = Math.max(blockAt(old, now), blockAt(newest, now)), months = [here, ...[...stepsOf(old), ...stepsOf(newest)].flatMap(s => [s.from, s.from + 1])].filter(m => m >= here).sort((a, b) => a - b)
  let less = old, changed = false
  for (const m of months) if (amountIn(less, m) > 0 && amountIn(newest, m) > 0 && !(later(newest, old) ? !amountIn(newest, m - 1) : !amountIn(less, m - 1) && !(amountIn(less, m + 1) && amountIn(newest, m + 1)))) {
    const next = withAmount(less, false, m, newest.amounts?.find(s => s.from > m && !s.paise)?.from, 0)
    if (!next) return 'gone'
    less = next; changed = true
  }
  return changed ? less : undefined
}

/** Whether what came from a file or from online is a budget the app can count with. */
export function goodBudget(v: unknown): v is Budget {
  const b = v as Budget, count = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
  if (!b || !count(b.paise) || !b.paise || !periods.includes(b.period)) return false
  if (b.day !== undefined && !(b.period === 1 && count(b.day) && b.day > 1 && b.day < 32)) return false
  if (!b.period) return b.amounts === undefined && [b.first, b.last].every(n => count(n) && n > 10_000_000 && n < 100_000_000 && dayNumber(dayStart(n)) === n) && b.first! <= b.last!
  if (b.amounts === undefined) return true
  return Array.isArray(b.amounts) && b.amounts.length > 0 && b.amounts.length < 2_000 && b.amounts.every((s, i, all) => s && count(s.from) && s.from < 120_000 && count(s.paise) && (!i || s.from > all[i - 1]!.from)) && b.amounts.some(s => s.paise > 0)
}

// MARK: In words

/** January, Jan to Feb, Jan to Jun 2027, or 2027. */
export function blockName(start: number, period: Period) {
  if (period === 12) return String(year(start))
  if (period <= 1) return monthName(start)
  return `${MONTHS[monthOf(start)]!.slice(0, 3)} to ${MONTHS[monthOf(start) + period - 1]!.slice(0, 3)}${sameYear(start, Date.now()) ? '' : ` ${year(start)}`}`
}
/** 10 to 25 Jan, or 28 Dec to 5 Jan. */
export function datesName(b: Budget) {
  const from = dayStart(b.first!), to = dayStart(b.last!), end = `${dayMonth(to)}${sameYear(to, Date.now()) ? '' : ` ${year(to)}`}`
  return b.first === b.last ? end : Math.floor(b.first! / 100) === Math.floor(b.last! / 100) ? `${b.first! % 100} to ${end}` : `${dayMonth(from)} to ${end}`
}
/** How long a budget counts, for under its amount. */
export const lengthName = (b: Budget) => b.day ? `Monthly from ${dayName(b.day)}` : b.period ? periodTitle[b.period] : datesName(b)
/** The days a month from another day than the 1st counts: 5 Dec to 4 Jan. */
export const daysOf = (b: Budget, at: number) => { const r = budgetRange(b, at); return `${dayMonth(r.from)} to ${dayMonth(addDays(r.to, -1))}` }
/** What stands behind the limit: nothing for a whole month, "until 4 Jan" when it starts on another day, or how long it is. */
export const limitNote = (b: Budget, at: number) => b.day ? `, until ${dayMonth(addDays(budgetRange(b, at).to, -1))}` : b.period === 1 ? '' : `, ${b.period ? lengthName(b).toLowerCase() : lengthName(b)}`
