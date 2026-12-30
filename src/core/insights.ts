import {
  addDays, addMonths, dayOf, dayRange, daysBetween, daysInMonth, inRange, monthRange, monthsBetween, startOfDay, weekdayOf, weekRange, yearRange, type Range,
} from './dates.ts'
import { floorRupee } from './money.ts'
import { blockAt, budgetRange, counting, inForce, nextChange, startIn } from './plan.ts'
import type { Budget, Category, CategoryTotal, Choice, Expense, Query } from './model.ts'
import type { Store } from './store.ts'

// All the working out behind the pages. Every answer is kept by the store until something changes.

// MARK: How a budget is going

/** What was spent by each day, against spending the same amount every day. */
export interface Pace {
  limit: number; range: Range
  /** Total spent by the end of each day so far. The last one is today. */
  soFar: number[]
  days: number
  /** Where the total should be today when spending evenly. */
  expected: number
  /** Where the period is likely to end, if the coming days are like the usual ones. */
  projected: number
  spent: number; left: number
  /** Including today. */
  daysLeft: number
  /** What can be spent on each day that is left, in whole rupees. */
  aDay: number
  state: 'onTrack' | 'fast' | 'over'
}

export function paceOf(store: Store, limit: number, range: Range, q: Query, now = Date.now()): Pace {
  return store.ask(`pace ${limit} ${startOfDay(now)}` + JSON.stringify([q, range]), () => {
    const days = daysBetween(range.from, range.to), today = Math.min(Math.max(daysBetween(range.from, now), 0), days - 1)
    const each = Array<number>(today + 1).fill(0), starts = each.map((_, i) => addDays(range.from, i))
    let i = 0
    store.table.each({ ...q, range: { from: range.from, to: addDays(range.from, today + 1) } }, r => { while (i < today && r.date >= starts[i + 1]!) i++; each[i]! += r.paise })
    let total = 0
    const soFar = each.map(paise => total += paise)
    // The biggest days, such as rent, are left out: they do not happen again every day.
    const usual = [...each].sort((a, b) => a - b).slice(0, each.length - (each.length < 4 ? 0 : Math.max(1, Math.trunc(each.length / 10))))
    const projected = total + (usual.length ? Math.trunc(usual.reduce((a, b) => a + b, 0) / usual.length) * (days - today - 1) : 0)
    const expected = Math.trunc(limit * (today + 1) / days), left = limit - total, daysLeft = days - soFar.length + 1
    return {
      limit, range, soFar, days, expected, projected, spent: total, left, daysLeft, aDay: Math.max(0, floorRupee(Math.trunc(left / daysLeft))),
      state: total > limit ? 'over' : total > expected * 1.05 ? 'fast' : 'onTrack',
    }
  })
}
const of = (b: Budget): Query => ({ ...(b.person ? { person: b.person } : {}), ...(b.categoryID ? { categoryID: b.categoryID } : {}) })
export const budgetPace = (store: Store, b: Budget, now = Date.now()) => paceOf(store, b.paise, budgetRange(b, now), of(b), now)
export const spentOf = (store: Store, b: Budget, now = Date.now()) => store.spentOn({ ...of(b), range: budgetRange(b, now) })

// MARK: Budgets and what they are compared with

/** One for its own dates comes after those that repeat. */
const long = (b: Budget) => b.period || 13
export const shortest = (all: Budget[]) => all.reduce<Budget | undefined>((a, b) => !a || long(b) < long(a) ? b : a, undefined)

/** The budget for all of someone's spending; undefined is everyone together. The shortest period wins. */
export function overallBudget(store: Store, person?: string, now = Date.now()) {
  // With only one person, a budget for that person and one for all are the same thing.
  const people = store.active('people'), alone = people.length === 1 ? people[0]!.id : undefined
  return shortest(budgetsFor(store, undefined, now).filter(b => !b.categoryID && (b.person === person || alone !== undefined && [undefined, alone].includes(person) && [undefined, alone].includes(b.person)))) ?? (person ? undefined : together(store, undefined, now))
}
/** Stands for everyone's own budgets added up. It is only shown, never saved. */
export const togetherID = 'together'
/** Without a budget for all: everyone's own monthly ones added up, for all spending or for one category. Only when everyone who can spend on
    it has one. Else someone's spending would count without their limit, and it would look like too much. */
function together(store: Store, categoryID: string | undefined, now: number): Budget | undefined {
  const category = store.category(categoryID), people = store.active('people').filter(p => !category || store.belongs(category, p.id)), all = budgetsFor(store, undefined, now).filter(b => b.period === 1 && b.categoryID === categoryID)
  const found = people.map(p => all.find(b => b.person === p.id)), own = found.map(b => b?.paise ?? 0), day = found[0]?.day
  return store.active('people').length > 1 && own.length && own.every(paise => paise > 0) ? { id: togetherID, period: 1, ...(day && found.every(b => b?.day === day) ? { day } : {}), paise: own.reduce((a, b) => a + b, 0), ...(categoryID ? { categoryID } : {}) } : undefined
}

/** Whether a month was written down from (almost) its first day. */
export const isWhole = (month: Range, first?: number) => first !== undefined && first < addDays(month.from, 3)
/** Days of a month before the very first expense: they say nothing about what you spend. */
export const unusedDays = (month: Range, first?: number) => first !== undefined && inRange(month, first) ? dayOf(first) - 1 : 0

/** How many months long it is. Its own dates are a part of one, or more. */
export const monthsOf = (b: Pick<Budget, 'period' | 'first' | 'last'>) => b.period || (b.first && b.last ? (r => daysBetween(r.from, r.to) / 30.4)(budgetRange(b as Budget, 0)) : 1)

/** What this budget would usually need, from up to 3 full months before this one. */
export function usualFor(store: Store, b: Pick<Budget, 'period' | 'person' | 'categoryID' | 'first' | 'last'>, now = Date.now()): { last: number; average: number } | undefined {
  const current = monthRange(now).from, first = store.firstDate
  if (first === undefined) return undefined
  // A first month that was started in the middle says too little.
  const begun = monthRange(first), start = isWhole(begun, first) ? begun.from : begun.to, months = Math.min(3, monthsBetween(start, current))
  if (months <= 0) return undefined
  const spent = (back: number) => store.spentOn({ ...of(b as Budget), range: { from: addMonths(current, -back), to: current } })
  const long = monthsOf(b), average = Math.trunc(Math.trunc(spent(months) / months) * long)
  return average > 0 ? { last: Math.trunc(spent(1) * long), average } : undefined
}

/** Up to the next ₹100, so it is a number you would pick yourself. */
export const upToHundred = (paise: number) => Math.trunc((paise + 9_999) / 10_000) * 10_000

/** The categories that cost most and have no budget of this person yet, with their usual month. */
export function budgetIdeas(store: Store, person?: string, count = 3, now = Date.now()): { category: Category; paise: number }[] {
  const taken = new Set(store.data.budgets.filter(b => b.person === person && (inForce(b, now) || nextChange(b, now)?.paise)).map(b => b.categoryID))
  return (person ? store.categoriesFor(person) : store.active('categories')).filter(c => !taken.has(c.id)).flatMap(category => {
    const usual = usualFor(store, { period: 1, categoryID: category.id, ...(person ? { person } : {}) }, now)
    // Small ones are not worth a budget.
    return !usual || usual.average < 50_000 ? [] : [{ category, paise: upToHundred(usual.average) }]
  }).sort((a, b) => b.paise - a.paise).slice(0, count)
}

/** What was spent in each of the last months on what a budget covers, oldest first, ending with this month. */
export function pastMonths(store: Store, b: Budget, count = 6, now = Date.now()) {
  const month = b.day ? blockAt(b, now) : 0, current = b.day ? startIn(b, month) : monthRange(now).from
  const ranges = Array.from({ length: count }, (_, i) => b.day ? { from: startIn(b, month + i - count + 1), to: startIn(b, month + i - count + 2) } : monthRange(addMonths(current, i - count + 1)))
  const sums = store.ask(`past ${count} ${current} ${b.day ?? 1}` + JSON.stringify(of(b)), () => store.table.sums(of(b), ranges))
  return ranges.map((r, i) => ({ start: r.from, paise: sums[i]! }))
}

/** The budget of a category card on Home. */
export interface CardBudget { budget: Budget; left: number; over: boolean; level: number }
/** The person's own budget for a category, or else the one for all. When only the one for all is over, that one: there is nothing left to spend. */
export function cardBudget(store: Store, category: string, person: string | undefined, now = Date.now()): CardBudget | undefined {
  const found = budgetsFor(store, undefined, now).filter(b => b.categoryID === category), look = (budget?: Budget): CardBudget | undefined => {
    if (!budget) return undefined
    const left = budget.paise - spentOf(store, budget, now)
    return { budget, left, over: left < 0, level: Math.max(left, 0) / Math.max(budget.paise, 1) }
  }
  if (!person) return look(shortest(found.filter(b => !b.person)) ?? together(store, category, now))
  const own = look(shortest(found.filter(b => b.person === person))), all = look(shortest(found.filter(b => !b.person)))
  return own && (own.over || !all?.over) ? own : all
}

// MARK: Warnings

/** Worst first: over, near, heading over, much more than usual. */
export const Kind = { over: 0, near: 1, heading: 2, unusual: 3 } as const
export type Kind = typeof Kind[keyof typeof Kind]
/** Something to know before you spend more. */
export interface Warning {
  kind: Kind; budget?: Budget; categoryID?: string; person?: string
  /** Over: how much too much. Near: what is left. Heading: how much it may go over. Unusual: how much more than usual. */
  paise: number
  /** How much of the budget is used. */
  percent: number
  /** Unusual: what these days usually cost. */
  usual: number
}
const about = (b: Budget) => ({ budget: b, ...of(b) })

/** Over or near its limit, or nothing. */
export function warning(store: Store, b: Budget, percent: number, now = Date.now()): Warning | undefined {
  const spent = spentOf(store, b, now)
  if (spent <= b.paise && !(percent > 0 && spent * 100 >= b.paise * percent)) return undefined
  return { kind: spent > b.paise ? Kind.over : Kind.near, ...about(b), paise: Math.abs(b.paise - spent), percent: Math.trunc(spent * 100 / Math.max(b.paise, 1)), usual: 0 }
}
/** The budgets that count at a moment, with the amount they have then. All people together sees every budget; they are never added up. */
export const budgetsFor = (store: Store, person?: string, now = Date.now()) => { void store.revision.value; return counting(store.data.budgets.flatMap(b => (!person || b.person === person) && inForce(b, now) || []), now) }

/** The budgets for all people that are over or nearly used up, for someone who looks only at their own. Worst first. */
export function sharedWarnings(store: Store, person: string | undefined, percent: number, now = Date.now()): Warning[] {
  if (!person) return []
  return budgetsFor(store, undefined, now).filter(b => !b.person && (!b.categoryID || store.belongs(store.category(b.categoryID)!, person))).flatMap(b => warning(store, b, percent, now) ?? []).sort((a, b) => a.kind - b.kind || b.percent - a.percent)
}
/**
 * Two limits that cannot both be used up: one person may spend more than all people together. Gives the other one:
 * for someone's budget the one for all, for all the biggest one of a person.
 */
export function clashing(store: Store, b: Budget, paise: number, now = Date.now()): Budget | undefined {
  if (!b.period) return undefined
  const same = budgetsFor(store, undefined, now).filter(o => o.id !== b.id && o.categoryID === b.categoryID && o.period === b.period)
  return b.person ? same.find(o => !o.person && paise > o.paise) : paise > 0 ? same.filter(o => o.person && o.paise > paise).sort((x, y) => y.paise - x.paise)[0] : undefined
}

/** Everything worth knowing, worst first. */
export function warnings(store: Store, person: string | undefined, percent: number, now = Date.now()): Warning[] {
  const found = budgetsFor(store, person, now).flatMap((b): Warning[] => {
    const known = warning(store, b, percent, now)
    if (known) return [known]
    const pace = budgetPace(store, b, now)
    // The first days say too little about the rest.
    return percent > 0 && pace.soFar.length >= 5 && pace.projected > Math.trunc(b.paise * 102 / 100) ? [{ kind: Kind.heading, ...about(b), paise: pace.projected - b.paise, percent: 0, usual: 0 }] : []
  })
  if (percent > 0) {
    const warned = new Set(found.filter(w => w.person === person).map(w => w.categoryID))
    found.push(...unusual(store, person, now).filter(w => !warned.has(w.categoryID)))
  }
  return found.sort((a, b) => a.kind - b.kind || b.paise - a.paise)
}
/** Categories with much more spending than in the same days of earlier months. At most 2. */
function unusual(store: Store, person: string | undefined, now: number): Warning[] {
  const month = monthRange(now), who = person ? { person } : {}, before = new Map<string, number>()
  let months = 0
  for (let back = 1; back <= 3; back++) {
    const start = addMonths(month.from, -back), totals = store.totals({ ...who, range: { from: start, to: Math.min(addDays(start, dayOf(now)), addMonths(start, 1)) } })
    if (totals.length) months++
    for (const t of totals) before.set(t.id, (before.get(t.id) ?? 0) + t.paise)
  }
  if (months < 2) return []
  return store.totals({ ...who, range: { from: month.from, to: dayRange(now).to } }).flatMap((t): Warning[] => {
    const usual = Math.trunc((before.get(t.id) ?? 0) / months), more = t.paise - usual
    return usual > 0 && t.paise * 2 >= usual * 3 && more >= 50_000 ? [{ kind: Kind.unusual, categoryID: t.id, ...who, paise: more, percent: 0, usual }] : []
  }).sort((a, b) => b.paise - a.paise).slice(0, 2)
}

// MARK: The Overview

export interface MonthSum { start: number; paise: number }
export interface Insights {
  /** Oldest first, always ending with the current month. */
  months: MonthSum[]
  /** Categories in the chosen month, biggest first. Not narrowed by a category. */
  parts: CategoryTotal[]
  days: number[]
  total: number
  /** Last month's spending, for the current month only up to the same day, so the comparison is fair. */
  previous: number
}
const who = (person?: string, categoryID?: string): Query => ({ ...(person ? { person } : {}), ...(categoryID ? { categoryID } : {}) })

export function insights(store: Store, month: number, person?: string, categoryID?: string, now = Date.now()): Insights {
  return store.ask(`insights ${month} ${person} ${categoryID} ${startOfDay(now)}`, () => {
    const range = monthRange(month), current = monthRange(now).from, q = who(person, categoryID)
    // At least 6 months, and back to the first one. 20 years at most, in case of a date typed wrong.
    const count = Math.min(Math.max(monthsBetween(store.firstDate ?? now, current), 5), 239) + 1
    const ranges = Array.from({ length: count }, (_, i) => monthRange(addMonths(current, i - count + 1))), sums = store.table.sums(q, ranges)
    const days = store.bars(q, range, 'day'), before = addMonths(range.from, -1)
    return {
      months: ranges.map((r, i) => ({ start: r.from, paise: sums[i]! })), parts: store.totals({ ...who(person), range }), days, total: days.reduce((a, b) => a + b, 0),
      previous: store.spentOn({ ...q, range: { from: before, to: range.from === current ? Math.min(addDays(before, dayOf(now)), range.from) : range.from } }),
    }
  })
}

export interface Figures { today: number; week: number; month: number; lastMonth: number; year: number; average: number; biggest?: Expense; weekRange: Range }
export function figures(store: Store, person?: string, now = Date.now()): Figures {
  return store.ask(`figures ${person} ${startOfDay(now)}`, () => {
    const spent = (range: Range) => store.spentOn({ ...who(person), range }), month = monthRange(now), total = spent(month), weekOf = weekRange(now), biggest = store.table.biggest({ ...who(person), range: month })
    return {
      today: spent(dayRange(now)), week: spent(weekOf), month: total, lastMonth: spent(monthRange(addMonths(month.from, -1))), year: spent(yearRange(now)),
      average: Math.trunc(total / Math.max(dayOf(now) - unusedDays(month, store.firstDate), 1)), ...(biggest ? { biggest } : {}), weekRange: weekOf,
    }
  })
}

// MARK: One month next to another

/** What a month is held against: the one before it, the average of some months before it, or one you picked. */
export type Against = { kind: 'last' } | { kind: 'average'; count: number } | { kind: 'month'; month: number }
export interface Delta { id: string; now: number; before: number; more: number }
export interface Comparison {
  now: number; before: number; more: number
  /** How many months `before` is the average of. 0 when there is nothing to compare with. */
  months: number
  /** The day both sides stop at, for a month that is still running. */
  upTo?: number
  /** Biggest change first. Not narrowed by a category. */
  categories: Delta[]; people: Delta[]
  /** Spending on each day so far, and what `before` spent on each day of the whole month. */
  days: number[]; usualDays: number[]
  /** The average for each day of the week that has passed, from Sunday. */
  weekdays: number[]
}

/** A month that is still running is compared only up to the same day, so the first week never looks cheap. */
export function comparison(store: Store, month: number, against: Against, person?: string, categoryID?: string, now = Date.now()): Comparison {
  return store.ask(`comparison ${month} ${JSON.stringify(against)} ${person} ${categoryID} ${startOfDay(now)}`, () => {
    const main = monthRange(month), isCurrent = inRange(main, now), today = dayOf(now), first = store.firstDate
    // Also when an older month is held against the one still running.
    const running = isCurrent || against.kind === 'month' && inRange(monthRange(against.month), now)
    const cut = (r: Range): Range => running ? { from: r.from, to: Math.min(addDays(r.from, today), r.to) } : r
    const earlier = (count: number) => Array.from({ length: count }, (_, i) => monthRange(addMonths(main.from, -i - 1)))
    const wanted = against.kind === 'last' ? earlier(1) : against.kind === 'average' ? earlier(Math.max(against.count, 1)) : [monthRange(against.month)]
    // Months from before you started would make the average too low. So would a first month that you
    // started in the middle of, unless it is all there is.
    const some = wanted.filter(r => first !== undefined && r.to > first), full = some.filter(r => isWhole(r, first)), others = full.length ? full : some
    const average = (sum: number) => others.length ? Math.round(sum / others.length) : 0
    const delta = (id: string, now: number, sum: number): Delta[] => { const before = average(sum); return now === 0 && sum === 0 ? [] : [{ id, now, before, more: now - before }] }
    const sorted = (list: Delta[]) => list.sort((a, b) => Math.abs(b.more) - Math.abs(a.more) || (a.id < b.id ? 1 : -1))
    const q = who(person, categoryID), sum = (q: Query, ranges: Range[]) => ranges.reduce((all, r) => all + store.spentOn({ ...q, range: cut(r) }), 0)

    const old = new Map<string, number>()
    for (const r of others) for (const t of store.totals({ ...who(person), range: cut(r) })) old.set(t.id, (old.get(t.id) ?? 0) + t.paise)
    const fresh = new Map(store.totals({ ...who(person), range: cut(main) }).map(t => [t.id, t.paise]))
    const byDay = (r: Range) => { const days = store.bars(q, r, 'day'); return Array.from({ length: 31 }, (_, i) => days[i] ?? 0) }
    const days = store.bars(q, main, 'day').slice(0, isCurrent ? today : daysInMonth(main.from)), usual = others.map(byDay)
    const sums = Array<number>(7).fill(0), count = Array<number>(7).fill(0), unused = unusedDays(main, first), start = weekdayOf(main.from)
    days.forEach((paise, i) => { if (i >= unused) { const d = (start + i) % 7; sums[d]! += paise; count[d]!++ } })
    const spent = sum(q, [main]), before = average(sum(q, others))
    return {
      now: spent, before, more: spent - before, months: others.length, ...(running ? { upTo: today } : {}),
      categories: sorted([...new Set([...old.keys(), ...fresh.keys()])].flatMap(id => delta(id, fresh.get(id) ?? 0, old.get(id) ?? 0))),
      people: person ? [] : sorted(store.data.people.flatMap(p => { const q = who(p.id, categoryID); return delta(p.id, sum(q, [main]), sum(q, others)) })),
      days, usualDays: Array.from({ length: 31 }, (_, i) => average(usual.reduce((all, d) => all + d[i]!, 0))),
      weekdays: sums.map((s, i) => count[i] ? Math.trunc(s / count[i]!) : 0),
    }
  })
}

// MARK: Can I buy it?

/** What a budget would look like after buying something. */
export interface AfterBuying {
  budget: Budget; left: number; after: number
  /** Until the budget starts again, with today. */
  daysLeft: number
  /** It fits, but the days that are left then need less spending than you are used to, or nothing stays for them. */
  slow: boolean
  aDay: number; usualDay: number
}
export interface Buying {
  paise: number
  /** The person's own budgets and the ones for all. The one with the least room is first. */
  budgets: AfterBuying[]
  /** When it is for all: whose own budgets have the most room left after it. */
  people: { person: Choice; after: number }[]
  /** The highest price that every budget still has room for. */
  most: number
  /** The budget the answer is about. */
  decides?: AfterBuying
  answer: 'noBudget' | 'yes' | 'slow' | 'no' | 'alreadyOver'
}

/** For someone, their own budgets and the ones for all both count. For all, only the ones for all decide. */
export function buying(store: Store, paise: number, categoryID: string | undefined, person?: string, now = Date.now()): Buying {
  const people = store.active('people'), mine = person ?? (people.length === 1 ? people[0]!.id : undefined), category = store.category(categoryID)
  const after = (all: Budget[]): AfterBuying[] => all.filter(b => !b.categoryID || b.categoryID === categoryID).map(budget => {
    const pace = budgetPace(store, budget, now), { daysLeft, left } = pace, after = left - paise
    // The first days of a month say little, so then it is what earlier months cost.
    const rest = pace.soFar.length >= 5 ? pace.projected - pace.spent : Math.trunc((usualFor(store, budget, now)?.average ?? 0) * daysLeft / Math.max(pace.days, 1))
    const usual = Math.max(rest, 0), daily = (all: number) => floorRupee(Math.trunc(all / daysLeft))
    return { budget, left, after, daysLeft, slow: after === 0 || after > 0 && after < usual, aDay: daily(Math.max(after, 0)), usualDay: daily(usual) }
  }).sort((a, b) => a.after - b.after)
  const budgets = after(budgetsFor(store, undefined, now).filter(b => !b.person || b.person === mine))
  const decides = budgets.find(b => b.left < 0) ?? budgets.find(b => b.after < 0) ?? budgets.find(b => b.slow) ?? budgets[0]
  const rooms = mine ? [] : people.flatMap(p => {
    if (category && !store.belongs(category, p.id)) return []
    const one = after(budgetsFor(store, p.id, now))[0]
    return one ? [{ person: p, after: one.after }] : []
  }).sort((a, b) => b.after - a.after)
  return {
    paise, budgets, people: rooms, most: budgets.length ? Math.max(Math.min(...budgets.map(b => b.left)), 0) : 0, ...(decides ? { decides } : {}),
    answer: !decides ? 'noBudget' : decides.left < 0 ? 'alreadyOver' : decides.after < 0 ? 'no' : decides.slow ? 'slow' : 'yes',
  }
}
