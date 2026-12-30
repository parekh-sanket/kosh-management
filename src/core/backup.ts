import type { Deletion, Saved, Times } from './disk.ts'
import type { Budget, Category, Choice, Expense, Lists } from './model.ts'
import { goodBudget } from './plan.ts'
import { defaultPayments, defaultPeople, freshLists } from './model.ts'
import type { Store } from './store.ts'

// A backup file is plain JSON, exactly the same as the one of the iPhone app written in Swift, so a
// file from one opens in the other: times like "2026-12-24T08:30:00.000Z", money in paise.

const pairs = <T>(rows: { id: string; made: number; changed: number }[], f: (r: { id: string; made: number; changed: number }) => T) => Object.fromEntries(rows.map(r => [r.id, f(r)]))

export function backupText(store: Store) {
  const { people, payments, categories, orders, budgets } = store.data, rows = store.table.all
  return JSON.stringify({
    version: 5, people, payments, categories, orders, budgets,
    expenses: rows.map(({ made: _, changed: __, date, ...e }) => ({ ...e, date: new Date(date).toISOString() })),
    times: { ...store.times, expenses: pairs(rows as never, r => [r.made, r.changed]) }, deletions: store.deletions,
  })
}

const text = (v: unknown): string => { if (typeof v !== 'string' || /\p{Surrogate}/u.test(v)) throw new Error('Not a text'); return v }
const number = (v: unknown): number => { if (typeof v !== 'number' || !Number.isSafeInteger(v)) throw new Error('Not a number'); return v }
const list = (v: unknown): Record<string, unknown>[] => { if (!Array.isArray(v)) throw new Error('Not a list'); return v }
/** Files from before version 5 have seconds since 2001. */
function time(v: unknown) {
  const at = typeof v === 'number' ? Math.round((v + 978_307_200) * 1000) : Date.parse(text(v))
  // Nothing real is this far away.
  if (!Number.isFinite(at) || Math.abs(at) > 8e15) throw new Error('A date in this file is wrong.')
  return at
}

/** Throws when it is not a backup, before anything is replaced. */
export function readBackup(json: string, now = Date.now()): Saved {
  const box = JSON.parse(json) as Record<string, unknown>, version = number(box.version)
  if (version < 1 || version > 5) throw new Error('Not a backup of this app')
  const choice = (c: Record<string, unknown>): Choice => ({ id: text(c.id), name: text(c.name), archived: c.archived === true, ...(typeof c.icon === 'string' ? { icon: c.icon } : {}) })
  const people = version > 1 ? list(box.people).map(choice) : defaultPeople(), payments = version > 1 ? list(box.payments).map(choice) : defaultPayments()
  const categories = list(box.categories).map((c): Category => ({
    id: text(c.id).toUpperCase(), name: text(c.name), icon: text(c.icon), archived: c.archived === true,
    ...(typeof c.color === 'number' ? { color: c.color } : {}), people: Array.isArray(c.people) ? c.people.map(text) : [],
  }))
  const expenses = list(box.expenses).map((e): Expense => {
    const paise = number(e.paise)
    if (paise <= 0) throw new Error('An amount in this file is wrong.')
    return { id: text(e.id).toUpperCase(), paise, categoryID: text(e.categoryID).toUpperCase(), person: text(e.person), payment: text(e.payment), date: time(e.date), note: typeof e.note === 'string' ? e.note : '' }
  })
  const budgets = list(box.budgets).map((b): Budget => {
    // Only a monthly budget has a day.
    if (b.period !== 1) delete b.day
    if (!goodBudget(b)) throw new Error('A budget in this file is wrong.')
    return { id: text(b.id).toUpperCase(), paise: b.paise, period: b.period, ...(b.day ? { day: b.day } : {}), ...(b.amounts ? { amounts: b.amounts.map(({ from, paise }) => ({ from, paise })) } : {}), ...(b.period ? {} : { first: b.first!, last: b.last! }), ...(typeof b.person === 'string' ? { person: b.person } : {}), ...(typeof b.categoryID === 'string' ? { categoryID: b.categoryID.toUpperCase() } : {}) }
  })
  for (const all of [people, payments, categories, expenses, budgets]) if (new Set(all.map(i => i.id)).size !== all.length) throw new Error('Something is in this file twice.')

  // Every expense and budget must point at things that exist.
  const missing = (ids: (string | undefined)[], from: { id: string }[]) => { const known = new Set(from.map(i => i.id)); return [...new Set(ids)].filter((id): id is string => id !== undefined && !known.has(id)) }
  categories.push(...missing([...expenses.map(e => e.categoryID), ...budgets.map(b => b.categoryID)], categories).map(id => ({ id, name: 'Unknown', icon: 'square.grid.2x2', archived: true, people: [] })))
  people.push(...missing([...expenses.map(e => e.person), ...budgets.map(b => b.person), ...categories.flatMap(c => c.people)], people).map(id => ({ id, name: 'Unknown', archived: true })))
  payments.push(...missing(expenses.map(e => e.payment), payments).map(id => ({ id, name: 'Unknown', archived: true })))
  // The app needs at least one of each that is not hidden.
  for (const [all, usual] of [[people, defaultPeople()], [payments, defaultPayments()], [categories, freshLists().categories]] as [Choice[], Choice[]][]) if (!all.some(i => !i.archived)) { if (all[0]) all[0] = { ...all[0], archived: false }; else all.push(usual[0]!) }
  const known = new Set(categories.map(c => c.id)), persons = new Set(people.map(p => p.id))
  const orders = Object.fromEntries(Object.entries((box.orders ?? {}) as Record<string, string[]>).filter(([p]) => persons.has(p)).map(([p, ids]) => [p, ids.map(id => text(id).toUpperCase()).filter(id => known.has(id))]))

  const times = (box.times ?? {}) as Times, both = (t: unknown): [number, number] => Array.isArray(t) && t.length === 2 && t.every(n => Number.isSafeInteger(n) && n > 0 && n < 8e15) ? [t[0], t[1]] : [now, now]
  const lists: Lists = { people, payments, categories, orders, budgets }, kept: Times = {}
  for (const kind of ['people', 'payments', 'categories', 'budgets'] as const) kept[kind] = Object.fromEntries((lists[kind] as { id: string }[]).map(i => [i.id, both(times[kind]?.[i.id])]))
  const rows = expenses.map(e => { const [made, changed] = both(times.expenses?.[e.id]); return { ...e, made, changed } })
  const here = new Set([...rows, ...people, ...payments, ...categories, ...budgets].map(i => i.id))
  const deletions = (Array.isArray(box.deletions) ? box.deletions as Deletion[] : []).filter(d => d && typeof d.id === 'string' && !/\p{Surrogate}/u.test(d.id) && !here.has(d.id) && [d.deletedAt, d.createdAt].every(n => Number.isSafeInteger(n) && n > 0))
  return { lists, times: kept, deletions, rows }
}

/** For Excel. A note that starts like a formula stays a text. The first character tells it that Gujarati and Hindi letters are in here. */
export function spreadsheet(store: Store) {
  const two = (n: number) => String(n).padStart(2, '0'), quoted = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" : '') + s.replaceAll('"', '""')}"`
  const names = (['categories', 'people', 'payments'] as const).map(l => new Map(store.data[l].map(i => [i.id, quoted(i.name)])))
  return '\uFEFF' + ['Date,Amount,Category,For,Paid by,Note', ...store.table.all.map(e => {
    const d = new Date(e.date)
    return [`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`, `${Math.trunc(e.paise / 100)}.${two(e.paise % 100)}`,
      names[0]!.get(e.categoryID), names[1]!.get(e.person), names[2]!.get(e.payment), quoted(e.note)].join(',')
  })].join('\n') + '\n'
}
