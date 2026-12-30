import { blockAt, continued, givenWay, goodBudget, sameBudget, sameKind, sameUse } from './plan.ts'
import { freshLists, type Budget, type Category, type Choice, type Expense, type Lists } from './model.ts'
import type { Deletion, Times } from './disk.ts'
import type { Store } from './store.ts'
import type { Row } from './table.ts'

// The copy online. The phone is always first: a change is saved here, and later copied online in small
// parts. Every expense, category and so on is one small document there. For each of them the phone
// remembers which version was last the same on both sides, so it knows who changed it since. When both
// did, the newest change stays.

const listKinds = ['people', 'payments', 'categories', 'budgets'] as const
type ListKind = typeof listKinds[number]
/** One document. `version` is when it was last changed, or deleted. */
export interface Doc { key: string; version: number; gone: boolean; made: number; data: string }
export interface Cursor { at: string; key: string; /** Something may still have been on its way, so the last seconds are read again. */ again?: boolean }
export interface Cloud {
  /** What changed online after this point, oldest first. */
  pull(after: Cursor | undefined, limit: number): Promise<{ docs: Doc[]; cursor: Cursor | undefined }>
  /** Gives the keys that were not accepted. */
  push(docs: Doc[]): Promise<string[] | void>
  get(key: string): Promise<Doc | undefined>
}
/** What the phone remembers about the copy. Below zero is a version that was deleted. */
export interface SyncState { uid: string; email: string; seen: Record<string, number>; orders: Record<string, string>; cursor?: Cursor | undefined; /** Knows budgets from any day (see `outside`). */ days?: true }
/** The settings, each by its name. They are small, so they are compared as text. */
export interface Prefs { read(): Record<string, string>; write(name: string, text: string): void; usual?(name: string): string | undefined }
export const newState = (uid: string, email: string): SyncState => ({ uid, email, seen: {}, orders: {}, days: true })

export const keyOf = (kind: string, id: string) => `${kind}.${encodeURIComponent(id)}`
const split = (key: string) => { const at = key.indexOf('.'); return { kind: key.slice(0, at), id: decodeURIComponent(key.slice(at + 1)) } }
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const pageSize = 300, partSize = 200

const isText = (v: unknown): v is string => typeof v === 'string', maybe = (v: unknown) => v === undefined || isText(v), texts = (v: unknown) => Array.isArray(v) && v.every(isText)
const whole = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0
/** Whether the app can use a document. One that is damaged, or from a newer version, is left alone. */
function usable(d: Doc) {
  try {
    const { kind, id } = split(d.key)
    if (!whole(d.version) || !Number.isSafeInteger(d.made) || !id || keyOf(kind, id) !== d.key) return false
    if (kind === 'expenses' || (listKinds as readonly string[]).includes(kind)) { if (d.gone) return true } else if (d.gone) return false
    const v = JSON.parse(d.data)
    if (kind === 'look') return true
    if (kind === 'own') return texts(v)
    if (kind === 'order') return ['people', 'payments', 'categories'].includes(id) && texts(v)
    if (v?.id !== id) return false
    if (kind === 'expenses') return whole(v.paise) && [v.categoryID, v.person, v.payment, v.note].every(isText) && Number.isFinite(v.date) && Math.abs(v.date) < 8e15
    if (kind === 'budgets') return goodBudget(v) && maybe(v.person) && maybe(v.categoryID)
    return (kind === 'people' || kind === 'payments' || kind === 'categories') && isText(v.name) && typeof v.archived === 'boolean' && (kind === 'categories' ? isText(v.icon) && texts(v.people) && (v.color === undefined || Number.isSafeInteger(v.color)) : maybe(v.icon))
  } catch { return false }
}

/** A budget from another day than the 1st is online as a kind that versions before 30 December 2026 leave alone. They do not know the day,
    would take it for a second one of the same budget, and delete it on every phone. */
const outside = (d: Doc): Doc => { if (d.gone || !d.key.startsWith('budgets.')) return d; const b = JSON.parse(d.data) as Budget; return b.day ? { ...d, data: JSON.stringify({ ...b, period: 'day' }) } : d }
const inside = (d: Doc): Doc => {
  if (d.gone || !d.key.startsWith('budgets.')) return d
  try { const b = JSON.parse(d.data) as Omit<Budget, 'period'> & { period: unknown }; return b.period === 'day' ? { ...d, data: JSON.stringify({ ...b, period: 1 }) } : d } catch { return d }
}

/** The version of everything on this phone. Kept until something changes: with years of expenses this is the longest part of a sync. */
const known = new WeakMap<Store, { at: number; all: ReadonlyMap<string, number> }>()
function versions(store: Store) {
  const at = store.revision.peek(), last = known.get(store), all = new Map<string, number>()
  if (last?.at === at) return last.all
  known.set(store, { at, all })
  // Only what was really deleted counts as deleted, never something that is just missing.
  for (const d of store.deletions) all.set(keyOf(d.kind, d.id), -d.deletedAt)
  for (const kind of listKinds) for (const i of store.data[kind]) all.set(keyOf(kind, i.id), store.times[kind]?.[i.id]?.[1] ?? 1)
  for (const r of store.table.all) all.set(keyOf('expenses', r.id), r.changed)
  return all
}
/** The order of each list, which is kept apart from what is in it. */
function ordersOf(lists: Lists, prefs?: Prefs) {
  const all: Record<string, string> = {}
  for (const [name, text] of Object.entries(prefs?.read() ?? {})) all[keyOf('look', name)] = text
  for (const kind of ['people', 'payments', 'categories'] as const) all[keyOf('order', kind)] = JSON.stringify(lists[kind].map(i => i.id))
  for (const [person, ids] of Object.entries(lists.orders)) all[keyOf('own', person)] = JSON.stringify(ids)
  return all
}
function docOf(store: Store, key: string, version: number): Doc {
  const { kind, id } = split(key)
  if (version < 0) return { key, version: -version, gone: true, made: store.deletions.find(d => d.id === id && d.kind === kind)?.createdAt ?? -version, data: '' }
  if (kind === 'expenses') { const { made, changed: _, ...e } = store.table.get(id)!; return { key, version, gone: false, made, data: JSON.stringify(e) } }
  return { key, version, gone: false, made: store.times[kind]?.[id]?.[0] ?? 1, data: JSON.stringify((store.data[kind as ListKind] as { id: string }[]).find(i => i.id === id)) }
}

/** What is not online yet. */
export function waiting(store: Store, state: SyncState, prefs?: Prefs) {
  const items = [...versions(store)].filter(([key, v]) => v !== state.seen[key] && (v > 0 || state.seen[key] !== undefined))
  // Lists first, so an expense never comes before its category. Then the newest expenses.
  const last = (key: string) => key.startsWith('expenses.') ? 1 : 0
  items.sort((a, b) => last(a[0]) - last(b[0]) || Math.abs(b[1]) - Math.abs(a[1]))
  return { items, // A setting nobody ever touched here is not worth telling the other phones.
    orders: Object.entries(ordersOf(store.data, prefs)).filter(([key, text]) => text !== state.orders[key] && !(key.startsWith('look.') && state.orders[key] === undefined && prefs?.usual?.(split(key).id) === text)) }
}

/** Nothing was done here yet, so there is nothing to keep. */
function untouched(store: Store) {
  const fresh = freshLists(), names = (l: Lists) => JSON.stringify([l.people, l.payments, l.categories].map(a => a.map(i => i.name + i.archived)))
  return !store.table.size && !store.data.budgets.length && !Object.keys(store.data.orders).length && names(store.data) === names(fresh)
}

/** Puts what changed online into the app, all at once. */
async function take(store: Store, cloud: Cloud, state: SyncState, docs: Doc[], first: boolean, prefs?: Prefs) {
  // Something needed here can have been deleted on another phone. It is looked up before anything changes, because nothing may wait in between.
  const found = new Map<string, Doc | undefined>(), incoming = new Set(docs.filter(d => !d.gone).map(d => d.key))
  for (const d of docs) if (!d.gone && d.key.startsWith('expenses.')) {
    const e = JSON.parse(d.data) as Expense
    for (const key of [keyOf('categories', e.categoryID), keyOf('people', e.person), keyOf('payments', e.payment)]) {
      const { kind, id } = split(key)
      if (!incoming.has(key) && !found.has(key) && !(store.data[kind as ListKind] as { id: string }[]).some(i => i.id === id)) { const d = await cloud.get(key); found.set(key, d && d.data && usable({ ...d, gone: false }) ? d : undefined) }
    }
  }

  const clean = first && ['people', 'payments', 'categories'].every(k => docs.some(d => !d.gone && d.key.startsWith(k + '.'))) && untouched(store), local = new Map(clean ? [] : versions(store)), seen = { ...state.seen }, orders = { ...state.orders }, taken: Doc[] = [], now = Date.now()
  // Every phone starts with the same people and ways to pay. Removing one before signing in says nothing about the other phones.
  if (first) for (const [key, v] of local) if (v < 0 && !key.startsWith('expenses.')) local.delete(key)
  for (const d of docs) {
    const { kind } = split(d.key)
    if (kind === 'order' || kind === 'own' || kind === 'look') continue
    const theirs = d.gone ? -d.version : d.version, ours = local.get(d.key)
    if (seen[d.key] !== theirs && (ours !== theirs || !d.gone && docOf(store, d.key, ours).data !== d.data) && (ours === undefined || d.version >= Math.abs(ours))) taken.push(d)
    seen[d.key] = theirs
  }
  const lists: Lists = clean ? { people: [], payments: [], categories: [], orders: {}, budgets: [] } : { ...store.data, orders: { ...store.data.orders } }
  const times: Times = {}, before = store.data, put = new Map<string, Row>(), drop = new Set<string>(), gone = new Map<string, Deletion>(), back = new Set<string>()
  for (const kind of listKinds) times[kind] = clean ? {} : { ...store.times[kind] }
  const set = (kind: ListKind, item: Choice | Category | Budget, made: number, version: number) => {
    const all = lists[kind] as { id: string }[]
    ;(lists as unknown as Record<string, unknown>)[kind] = all.some(i => i.id === item.id) ? all.map(i => i.id === item.id ? item : i) : [...all, item]
    times[kind]![item.id] = [made, version]
  }
  const remove = (kind: ListKind, id: string) => { (lists as unknown as Record<string, unknown>)[kind] = (lists[kind] as { id: string }[]).filter(i => i.id !== id); delete times[kind]![id] }

  // The first time, Food here and Food online become one category. The same for people and ways to pay.
  const now1 = new Map<string, string>(), revive: [ListKind, string][] = [], swap = (id: string) => now1.get(id) ?? id
  if (first && !clean) for (const kind of ['people', 'payments', 'categories'] as const) {
    const online = docs.filter(d => !d.gone && split(d.key).kind === kind).map(d => JSON.parse(d.data) as Choice), ids = new Set(online.map(i => i.id))
    for (const mine of lists[kind] as Choice[]) {
      const same = ids.has(mine.id) ? [] : online.filter(o => fold(o.name) === fold(mine.name)), twin = same.find(o => !o.archived) ?? same[0]
      if (!twin) continue
      // Added again on purpose here, and hidden online: it is shown again. One that only came with the app says nothing.
      if (twin.archived && !mine.archived && (store.times[kind]?.[mine.id]?.[1] ?? 1) > 1) revive.push([kind, twin.id])
      now1.set(mine.id, twin.id); remove(kind, mine.id)
    }
  }
  // What every phone starts with, but is not online, was removed there before the first copy. If it is not used here either, it stays away.
  if (first && !clean && (['people', 'payments', 'categories'] as const).every(k => docs.some(d => !d.gone && split(d.key).kind === k))) {
    const online = new Set(docs.map(d => d.key)), standard = freshLists(), used = new Set([...store.table.all.flatMap(r => [r.categoryID, r.person, r.payment]), ...lists.budgets.flatMap(b => [b.categoryID, b.person]), ...lists.categories.flatMap(c => c.people)])
    for (const kind of ['people', 'payments', 'categories'] as const) for (const { id } of standard[kind]) if (!online.has(keyOf(kind, id)) && !used.has(id) && (store.times[kind]?.[id]?.[1] ?? 1) <= 1) remove(kind, id)
    lists.orders = Object.fromEntries(Object.entries(lists.orders).map(([p, ids]) => [p, ids.filter(i => lists.categories.some(c => c.id === i) || online.has(keyOf('categories', i)))]))
  }
  if (now1.size) {
    for (const r of store.table.all) if (now1.has(r.categoryID) || now1.has(r.person) || now1.has(r.payment)) put.set(r.id, { ...r, categoryID: swap(r.categoryID), person: swap(r.person), payment: swap(r.payment) })
    lists.budgets = lists.budgets.map(b => ({ ...b, ...(b.person ? { person: swap(b.person) } : {}), ...(b.categoryID ? { categoryID: swap(b.categoryID) } : {}) }))
    lists.categories = lists.categories.map(c => ({ ...c, people: [...new Set(c.people.map(swap))] }))
    lists.orders = Object.fromEntries(Object.entries(lists.orders).map(([p, ids]) => [swap(p), [...new Set(ids.map(swap))]]))
  }

  for (const d of taken) {
    const { kind, id } = split(d.key)
    if (d.gone) {
      if (kind === 'expenses') { put.delete(id); if (store.table.get(id)) drop.add(id) } else remove(kind as ListKind, id)
      if (local.has(d.key)) gone.set(id, { kind, id, deletedAt: d.version, createdAt: d.made })
    } else {
      back.add(id)
      if (kind === 'expenses') put.set(id, { ...JSON.parse(d.data) as Expense, made: d.made, changed: d.version }); else set(kind as ListKind, JSON.parse(d.data), d.made, d.version)
    }
  }

  for (const [kind, id] of revive) {
    const item = (lists[kind] as Choice[]).find(i => i.id === id), [made, version] = times[kind]![id] ?? [now, 0]
    if (item?.archived) set(kind, { ...item, archived: false }, made, Math.max(now, version + 1))
  }

  // Everything an expense, a budget or a category points at has to exist. If it does not, it comes back hidden.
  const has = (kind: ListKind, id: string) => (lists[kind] as { id: string }[]).some(i => i.id === id)
  const need = (kind: 'people' | 'payments' | 'categories', id: string | undefined) => {
    if (id === undefined || has(kind, id)) return
    const kept = found.get(keyOf(kind, id)), old = (before[kind] as Choice[]).find(i => i.id === id) ?? (kept?.data ? JSON.parse(kept.data) as Choice : undefined)
    set(kind, { ...(old ?? { id, name: 'Unknown', ...(kind === 'categories' ? { icon: 'square.grid.2x2', people: [] } : {}) }), archived: true } as Choice, kept?.made ?? now, now)
    back.add(id); gone.delete(id)
  }
  const checked = new Set<string>()
  for (const all of [store.table.all, put.values()]) for (const r of all) {
    if (drop.has(r.id) || all === store.table.all && put.has(r.id)) continue
    const key = `${r.categoryID} ${r.person} ${r.payment}`
    if (!checked.has(key)) { checked.add(key); need('categories', r.categoryID); need('people', r.person); need('payments', r.payment) }
  }
  for (const b of lists.budgets) { need('categories', b.categoryID); need('people', b.person) }
  for (const c of lists.categories) for (const p of c.people) need('people', p)
  // The same budget made on two phones: the newest one stays.
  const age = (b: Budget) => times.budgets![b.id]?.[1] ?? 1, newest: Budget[] = []
  const dropBudget = (b: Budget) => { gone.set(b.id, { kind: 'budgets', id: b.id, deletedAt: now, createdAt: times.budgets![b.id]?.[0] ?? now }); back.delete(b.id); remove('budgets', b.id) }
  // One that was made on a new phone before signing in goes on with the one that was online, so the limits of earlier months stay.
  if (first) for (const mine of lists.budgets.filter(b => b.period && !docs.some(d => d.key === keyOf('budgets', b.id)))) {
    const online = lists.budgets.filter(o => o.id !== mine.id && sameUse(o, mine) && docs.some(d => d.key === keyOf('budgets', o.id))), month = blockAt(mine, now), old = online.find(o => sameKind(o, mine))
    if (old && age(mine) > age(old)) set('budgets', continued(old, mine, month), times.budgets![old.id]?.[0] ?? now, Math.max(now, age(mine) + 1))
  }
  for (const b of [...lists.budgets].sort((a, b) => age(b) - age(a) || (a.id < b.id ? 1 : -1))) if (!newest.some(o => sameBudget(o, b))) newest.push(b)
  for (const b of lists.budgets) if (!newest.includes(b)) dropBudget(b)
  // Its day was changed on two phones, or it was made on both from another day: the older one counts until the newest begins.
  for (const [i, b] of newest.entries()) for (const o of newest.slice(i + 1)) {
    const old = lists.budgets.find(x => x.id === o.id)
    if (!old || b.period !== 1 || !sameUse(b, old) || sameKind(b, old)) continue
    const less = givenWay(old, b, now)
    if (less === 'gone') dropBudget(old); else if (less) set('budgets', less, times.budgets![old.id]?.[0] ?? now, age(old) + 1)
  }

  // Orders. One that was changed here since the last time stays.
  const mine = ordersOf(store.data, prefs)
  for (const d of docs) {
    const { kind, id } = split(d.key)
    if (kind !== 'order' && kind !== 'own' && kind !== 'look' || orders[d.key] === d.data) continue
    if (kind === 'look') {
      // What it became here is remembered. An older version may not know the value, and must not send its own back.
      if (mine[d.key] !== undefined && (first || state.orders[d.key] === undefined || mine[d.key] === state.orders[d.key])) { prefs!.write(id, d.data); orders[d.key] = prefs!.read()[id]! }
      continue
    }
    if (first || mine[d.key] === undefined || mine[d.key] === state.orders[d.key]) {
      const ids = JSON.parse(d.data) as string[], place = new Map(ids.map((id, i) => [id, i]))
      if (kind === 'own') { if (has('people', id)) lists.orders[id] = ids.filter(i => has('categories', i)) }
      else (lists as unknown as Record<string, unknown>)[id] = [...lists[id as 'people']].sort((a, b) => (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9))
    }
    orders[d.key] = d.data
  }
  // Someone who was removed here and is back again has their own order again.
  for (const [key, text] of Object.entries(orders)) { const { kind, id } = split(key); if (kind === 'own' && !lists.orders[id] && has('people', id)) lists.orders[id] = (JSON.parse(text) as string[]).filter(i => has('categories', i)) }
  lists.orders = Object.fromEntries(Object.entries(lists.orders).filter(([p]) => has('people', p)))
  // The app needs at least one of each.
  for (const kind of ['people', 'payments', 'categories'] as const) {
    if ((lists[kind] as Choice[]).some(i => !i.archived)) continue
    const one = (lists[kind] as Choice[])[0] ?? (before[kind] as Choice[]).find(i => !i.archived) ?? (before[kind] as Choice[])[0]!
    set(kind, { ...one, archived: false } as Choice, times[kind]![one.id]?.[0] ?? now, now); back.add(one.id); gone.delete(one.id)
  }

  const listsChanged = clean || JSON.stringify([lists, times]) !== JSON.stringify([store.data, { ...Object.fromEntries(listKinds.map(k => [k, store.times[k] ?? {}])) }])
  if (listsChanged || put.size || drop.size || gone.size) store.receive({ ...(listsChanged ? { lists: { lists, times } } : {}), put: [...put.values()], drop: [...drop], gone: [...gone.values()], back: [...back].filter(id => !gone.has(id)) })
  state.seen = seen; state.orders = orders
}

/** What was already fetched when the internet was lost. A new phone has years to fetch, and goes on from there instead of starting over. */
const halfway = new WeakMap<Store, { uid: string; from: string; cursor: Cursor | undefined; docs: Map<string, Doc>; odd: number }>()

/** Something could not be stored here, so the copy online must not be told about it. */
export class NotStored extends Error {}
/** Brings both sides together once. `save` keeps the state on the phone, so a stop halfway goes on from there. */
export async function sync(store: Store, cloud: Cloud, state: SyncState, save: () => Promise<void>, prefs?: Prefs) {
  const first = !state.cursor && !Object.keys(state.seen).length, here = versions(store)
  // Something that was here is missing, and nobody deleted it: the phone lost it. Everything is fetched again.
  let lost = false
  for (const [key, v] of Object.entries(state.seen)) if (v > 0 && !here.has(key)) { delete state.seen[key]; lost = true }
  // A version before this one passed over what it did not know.
  if (lost || !state.days) state.cursor = undefined

  const from = JSON.stringify(state.cursor ?? null), before = halfway.get(store), old = before?.uid === state.uid && before.from === from ? before : undefined
  const half = old ?? { uid: state.uid, from, cursor: state.cursor, docs: new Map<string, Doc>(), odd: 0 }, { docs } = half
  let { cursor, odd } = half
  halfway.set(store, half)
  for (;;) {
    const page = await cloud.pull(cursor, pageSize)
    for (const d of page.docs.map(inside)) { docs.delete(d.key); if (usable(d)) docs.set(d.key, d); else odd++ }
    cursor = page.cursor ?? cursor
    half.cursor = cursor; half.odd = odd
    if (page.docs.length < pageSize) break
  }
  if (odd) store.log('problem', `Copy online: ${odd} could not be read and ${odd === 1 ? 'was' : 'were'} left alone`)
  await store.settled()
  const failures = store.failures
  if (docs.size) await take(store, cloud, state, [...docs.values()], first, prefs)
  await store.settled()
  if (store.failures !== failures || !store.isOpen) throw new NotStored('What came from online could not be stored')
  // Mostly there is nothing new, and then there is nothing to write.
  const news = first || lost || docs.size > 0 || !state.days || JSON.stringify(cursor ?? null) !== from
  state.cursor = cursor; state.days = true
  if (news) await save()
  halfway.delete(store)

  const { items, orders } = waiting(store, state, prefs), refused: string[] = [], lists = items.findIndex(([key]) => key.startsWith('expenses.'))
  const send = async (all: typeof items) => {
    for (let i = 0; i < all.length; i += partSize) {
      // It may have been changed or deleted again while the parts before were on their way. The next round takes those.
      const now = versions(store), part = all.slice(i, i + partSize).filter(([key, v]) => now.get(key) === v)
      if (!part.length) continue
      const no = new Set(await cloud.push(part.map(([key, v]) => outside(docOf(store, key, v)))) ?? [])
      for (const [key, v] of part) if (no.has(key)) refused.push(key); else state.seen[key] = v
      await save()
    }
  }
  // The lists, then their order, then the expenses: if it stops halfway, what is online can already be used.
  await send(lists < 0 ? items : items.slice(0, lists))
  if (orders.length) {
    const no = new Set(await cloud.push(orders.map(([key, data]) => ({ key, version: Date.now(), gone: false, made: 1, data }))) ?? [])
    for (const [key, data] of orders) if (no.has(key)) refused.push(key); else state.orders[key] = data
    await save()
  }
  if (lists >= 0) await send(items.slice(lists))
  if (refused.length) throw new Error(`${refused.length} not accepted online: ${refused.slice(0, 3).join(', ')}`)
}

/** For the tests: a copy online that is only in memory. */
export class MemoryCloud implements Cloud {
  docs = new Map<string, Doc & { at: number }>()
  private clock = 0
  reads = 0; writes = 0
  /** Set to be without internet after this many parts. */
  left = Infinity
  private step() { if (this.left-- <= 0) { this.left = 0; throw new TypeError('Failed to fetch') } }
  async pull(after: Cursor | undefined, limit: number) {
    this.step()
    const all = [...this.docs.values()].filter(d => !after || d.at > Number(after.at)).sort((a, b) => a.at - b.at).slice(0, limit), last = all.at(-1)
    this.reads += Math.max(all.length, 1)
    return { docs: structuredClone(all), cursor: last && { at: String(last.at), key: last.key } }
  }
  async push(docs: Doc[]) { this.step(); this.writes += docs.length; for (const d of docs) this.docs.set(d.key, { ...d, data: d.gone ? this.docs.get(d.key)?.data ?? '' : d.data, at: ++this.clock }) }
  async get(key: string) { this.step(); this.reads++; return structuredClone(this.docs.get(key)) }
}
