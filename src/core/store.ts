import { signal } from '@preact/signals'
import { addDays, inRange, startOfDay, type Range } from './dates.ts'
import type { Change, Deletion, Disk, Saved, Times } from './disk.ts'
import { money } from './money.ts'
import {
  brief, freshLists, newIcon, newID, nouns, type Budget, type Category, type Choice, type Expense, type Item, type Lists, type ListName, type Query, meID,
} from './model.ts'
import { amountIn, budgetRange, counting, countsAfter, inForce, later, lengthName, monthNumber, sameBudget, sameKind, sameUse, startIn, withAmount } from './plan.ts'
import { Table, type Row } from './table.ts'
import { warning, type Warning } from './insights.ts'

export type Undo = { kind: 'added' | 'deleted'; expense: Expense } | { kind: 'changed'; from: Expense; expense: Expense }
export const undoMessage = (u: Undo) => `${money(u.expense.paise)} ${{ added: 'saved', changed: 'changed', deleted: 'deleted' }[u.kind]}`

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const plain = ({ id, paise, categoryID, person, payment, date, note }: Expense): Expense => ({ id, paise, categoryID, person, payment, date, note })
const sameName = (a: string, b: string) => fold(a) === fold(b)
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const localDay = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/**
 * The app's data. A change shows at once and is written to the phone straight after, so nothing ever
 * waits. If writing fails, what is on the phone is shown again and `problem` says so.
 */
export class Store {
  data: Lists = freshLists()
  readonly table = new Table()
  times: Times = {}
  deletions: Deletion[] = []
  /** Goes up with every change. Everything on screen that reads the store follows it. */
  readonly revision = signal(0)
  readonly undo = signal<Undo | undefined>(undefined)
  /** Set when an expense you just saved takes a budget to its warning point or over it. */
  readonly notice = signal<Warning | undefined>(undefined)
  readonly problem = signal<string | undefined>(undefined)
  /** When to warn, in percent of a budget. 0 warns only when it is over. */
  warnAt = () => 80
  /** Told after every change, so other open windows can follow. */
  changed = () => {}
  private answers = new Map<string, unknown>()
  private open = false
  private writing: Promise<unknown> = Promise.resolve()
  private failed = 0
  private pending = 0
  private stale = false
  private copied = ''
  private disk: Disk
  constructor(disk: Disk) { this.disk = disk }

  // MARK: Opening

  async load(first?: () => Saved) {
    try {
      let saved = await this.disk.load()
      if (!saved) { saved = first?.() ?? { lists: freshLists(), times: {}, deletions: [], rows: [] }; await this.disk.replace(saved) }
      this.show(saved)
      this.open = true
      this.log('open', `Opened with ${saved.rows.length} expenses`)
    } catch (error) {
      this.problem.value = `Your data could not be opened, so saving is off to protect it. Close the app and open it again. (${(error as Error)?.message ?? error})`
    }
  }
  get isOpen() { return this.open }
  private show(saved: Saved) {
    this.data = saved.lists; this.times = saved.times; this.deletions = saved.deletions
    this.table.fill(saved.rows)
    this.refresh()
  }
  /** Reads it all again, when another window changed something. */
  reload() { this.stale = true; this.queue(async () => {}); return this.writing }
  /** How often something could not be stored. */
  get failures() { return this.failed }
  /** One after the other. What is stored is only read again when nothing is on its way, so nothing new ever disappears from the screen. */
  private queue(work: () => Promise<void>) {
    this.pending++
    this.writing = this.writing.then(work).then(async () => {
      this.pending--
      if (!this.stale || this.pending || !this.open) return
      this.stale = false
      const saved = await this.disk.load().catch(() => undefined)
      if (this.pending) this.stale = true; else if (saved) this.show(saved); else this.open = false
    })
  }
  /** Everything that says "today" is worked out again. */
  refresh() { this.answers.clear(); this.table.forget(); this.revision.value++ }
  /** All that was changed is on the phone now. */
  settled() { return this.writing }
  /** The copy of today. It has everything in it, so with years of expenses it is only written again when something changed. */
  async backUp() {
    if (!this.open) return
    await this.writing
    const day = localDay(Date.now()), now = `${day} ${this.revision.peek()}`
    if (this.copied === now) return
    try { await this.disk.backUp(day); this.copied = now; this.log('backup', 'Daily backup saved') } catch (e) { this.log('problem', `Daily backup failed: ${e}`) }
  }
  log(kind: string, text: string) { this.disk.log(`${localDay(Date.now())} ${new Date().toTimeString().slice(0, 8)} ${kind.padEnd(7)} ${text.replace(/\s*\n\s*/g, ' ')}`) }
  readLog() { return this.disk.readLog() }
  /** The first day of the log that stays when the old part is removed: the last 7 days. */
  get logFrom() { return addDays(Date.now(), -6) }
  trimLog() { return this.disk.trimLog(localDay(this.logFrom)) }

  // MARK: Changing. Every change goes through here, so every change is stored and in the log.

  private commit(kind: string, what: string, next: { lists?: Lists; put?: Expense; drop?: string }): boolean {
    if (!this.open) { this.problem.value = 'Not saved. Close the app and open it again.'; return false }
    const now = Date.now(), change: Change = {}, gone: Deletion[] = [], back: string[] = []
    if (next.lists) {
      const times: Times = { ...this.times }
      for (const kind of ['people', 'payments', 'categories', 'budgets'] as const) {
        const old = new Map((this.data[kind] as { id: string }[]).map(i => [i.id, i])), was = this.times[kind] ?? {}, mine: Record<string, [number, number]> = {}
        for (const item of next.lists[kind] as { id: string }[]) {
          const t = was[item.id] ?? [this.returned(item.id, back) ?? now, now]
          // One that stays the same keeps its time, and time never goes back.
          // One that came with the app and was never touched is older than any change, here or on another phone.
          mine[item.id] = same(old.get(item.id), item) ? was[item.id] ?? [1, 1] : [t[0], Math.max(now, was[item.id] ? t[1] + 1 : 0)]
          old.delete(item.id)
        }
        for (const id of old.keys()) gone.push({ kind, id, deletedAt: Math.max(now, (was[id]?.[1] ?? 0) + 1), createdAt: was[id]?.[0] ?? now })
        times[kind] = mine
      }
      change.lists = { lists: next.lists, times }
    }
    if (next.put) {
      const old = this.table.get(next.put.id), item = plain(next.put)
      change.put = old && same(plain(old), item) ? old : { ...item, made: old?.made ?? this.returned(item.id, back) ?? now, changed: Math.max(now, (old?.changed ?? 0) + 1) }
      if (old) change.drop = old
    }
    if (next.drop) {
      const old = this.table.get(next.drop)
      if (old) { change.drop = old; gone.push({ kind: 'expenses', id: old.id, deletedAt: Math.max(now, old.changed + 1), createdAt: old.made }) }
    }
    change.gone = gone; change.back = back
    if (change.lists) { this.data = change.lists.lists; this.times = change.lists.times }
    if (change.put) this.table.put(change.put); else if (change.drop) this.table.remove(change.drop.id)
    this.deletions = [...this.deletions.filter(d => !back.includes(d.id)), ...gone]
    this.refresh()
    this.write(() => this.disk.save(change), `${kind} ${what}`)
    this.log(kind, what)
    return true
  }
  /** Changes that were made on another phone. They keep the times they were made there. */
  receive(next: { lists?: { lists: Lists; times: Times }; put: Row[]; drop: string[]; gone: Deletion[]; back: string[] }) {
    if (!this.open) return
    const drops = [...next.put.map(r => r.id), ...next.drop].flatMap(id => this.table.get(id) ?? []), back = new Set(next.back), gone = new Set(next.gone.map(d => d.id))
    if (next.lists) { this.data = next.lists.lists; this.times = next.lists.times }
    if (next.put.length + next.drop.length > 50) {
      const out = new Set([...next.drop, ...next.put.map(r => r.id)])
      this.table.fill([...this.table.all.filter(r => !out.has(r.id)), ...next.put])
    } else { for (const id of next.drop) this.table.remove(id); for (const r of next.put) this.table.put(r) }
    this.deletions = [...this.deletions.filter(d => !back.has(d.id) && !gone.has(d.id)), ...next.gone]
    const undo = this.undo.value
    if (undo && drops.some(r => r.id === undo.expense.id)) this.undo.value = undefined
    this.refresh()
    this.write(() => this.disk.save({ ...(next.lists ? { lists: next.lists } : {}), puts: next.put, drops, gone: next.gone, back: next.back }), 'changes from online')
    this.log('sync', `Received ${next.put.length} expenses, ${next.drop.length} deleted${next.lists ? ', and lists' : ''}`)
  }
  /** Something that was deleted comes back: when it was made stays the same. */
  private returned(id: string, back: string[]) { const d = this.deletions.find(d => d.id === id); if (d) back.push(id); return d?.createdAt }

  private write(work: () => Promise<void>, what: string) {
    const at = this.failed
    this.queue(async () => {
      try { await work(); this.changed() } catch (error) {
        this.log('problem', `This was not saved: ${what}`)
        // Shows what is really there, never something that is not saved.
        this.stale = true
        if (at !== this.failed) return
        this.failed++
        this.undo.value = undefined; this.notice.value = undefined
        this.problem.value = `Not saved: ${(error as Error)?.name === 'QuotaExceededError' ? 'your phone is full. Free some space and add it again.' : (error as Error)?.message ?? error}`
      }
    })
  }
  private lists(kind: string, what: string, next: Partial<Lists>) { return this.commit(kind, what, { lists: { ...this.data, ...next } }) }

  // MARK: Reading

  /** The answer is kept until something changes, so drawing a page again costs nothing. */
  ask<T>(key: string, work: () => T): T {
    void this.revision.value
    if (this.answers.has(key)) return this.answers.get(key) as T
    const answer = work()
    if (this.answers.size > 400) this.answers.clear()
    this.answers.set(key, answer)
    return answer
  }
  summary(q: Query) { return this.ask('sum' + JSON.stringify(q), () => this.table.summary(q)) }
  spentOn(q: Query) { return this.summary(q).paise }
  totals(q: Query) { return this.ask('totals' + JSON.stringify(q), () => this.table.totals(q)) }
  bars(q: Query, range: Range, by: 'day' | 'month') { return this.ask('bars' + by + JSON.stringify([q, range]), () => this.table.bars(q, range, by)) }
  notes(category: string, typed: string, limit: number) { return this.ask(`notes ${category} ${limit} ${typed}`, () => this.table.notes(category, typed, limit)) }
  noteTotals(q: Query, limit = 5) { return this.ask('noteTotals' + limit + JSON.stringify(q), () => this.table.noteTotals(q, limit)) }
  get firstDate() { void this.revision.value; return this.table.first }

  // MARK: Expenses

  /** One expense for the log, without the text of its note. */
  describe(e: Expense) { return `${money(e.paise)} ${this.name('categories', e.categoryID)}, ${this.name('people', e.person)}, ${this.name('payments', e.payment)}, ${localDay(e.date)} [${e.id.slice(0, 8)}]` }

  save(expense: Expense): boolean {
    const row = this.table.get(expense.id), old = row && plain(row), e = plain(expense), now = Date.now()
    const touched = counting(this.data.budgets.flatMap(b => inForce(b, now) ?? []), now).filter(b => (!b.person || b.person === e.person) && (!b.categoryID || b.categoryID === e.categoryID) && inRange(budgetRange(b, now), e.date)), was = touched.map(b => warning(this, b, this.warnAt(), now)?.kind)
    const what = old ? `${this.describe(old)} → ${this.describe(e)}${old.note === e.note ? '' : ', note changed'}` : this.describe(e)
    if (!this.commit(old ? 'edit' : 'add', what, { put: e })) return false
    this.undo.value = !old ? { kind: 'added', expense: e } : same(old, e) ? undefined : { kind: 'changed', from: old, expense: e }
    // Only when it gets worse, so the same warning is not repeated for every expense.
    this.notice.value = touched.flatMap((b, i) => { const w = warning(this, b, this.warnAt(), now); return w && (was[i] === undefined || w.kind < was[i]!) ? [w] : [] })
      .sort((a, b) => a.kind - b.kind || b.percent - a.percent)[0]
    return true
  }
  delete(e: Expense) { if (this.commit('delete', this.describe(e), { drop: e.id })) { this.undo.value = { kind: 'deleted', expense: plain(e) }; this.notice.value = undefined } }

  performUndo() {
    const u = this.undo.value
    if (!u) return
    const ok = u.kind === 'added' ? this.commit('undo', 'Added ' + this.describe(u.expense), { drop: u.expense.id })
      : u.kind === 'changed' ? this.commit('undo', 'Changed back to ' + this.describe(u.from), { put: u.from })
      : this.commit('undo', 'Deleted ' + this.describe(u.expense), { put: u.expense })
    if (!ok) return
    // Undo can be hit by mistake, so what it takes away can come back the same way.
    this.undo.value = u.kind === 'added' ? { kind: 'deleted', expense: u.expense } : u.kind === 'changed' ? { kind: 'changed', from: u.expense, expense: u.from } : undefined
    this.notice.value = undefined
  }

  /** The categories this person used most in the last 60 days, kept in your own order so they stay put. */
  oftenUsed(count: number, person: string | undefined, now = Date.now()): Category[] {
    if (!count) return []
    const today = startOfDay(now), usable = this.categoriesFor(person), ids = new Set(usable.map(c => c.id))
    const used = this.totals({ range: { from: addDays(today, -60), to: addDays(today, 2) }, ...(person ? { person } : {}) }).filter(t => ids.has(t.id)).sort((a, b) => b.count - a.count || b.paise - a.paise)
    const top = new Set(used.slice(0, count).map(t => t.id))
    return usable.filter(c => top.has(c.id))
  }

  // MARK: Lists: people, ways to pay and categories

  private list(name: ListName): Item[] { void this.revision.value; return this.data[name] }
  active<N extends ListName>(name: N, keeping?: string): Lists[N][number][] { return this.list(name).filter(i => !i.archived || i.id === keeping) as Lists[N][number][] }
  item<N extends ListName>(name: N, id: string | undefined): Lists[N][number] | undefined { return this.list(name).find(i => i.id === id) as Lists[N][number] | undefined }
  name(list: ListName, id: string) { return this.item(list, id)?.name ?? 'Unknown' }
  category(id: string | undefined) { return this.item('categories', id) }
  /** `id` if it can still be chosen, otherwise the usual one: Me for people, and the first one in the other lists. */
  usable(name: 'people' | 'payments', id?: string) { const items = this.active(name); return (items.find(i => i.id === id) ?? (name === 'people' && items.find(i => i.id === meID) || items[0]))?.id ?? '' }

  /**
   * Adding a name that was removed before brings the old one back, together with its expenses. The same
   * for a category that nobody has any more because its person was removed. Gives what is stored now.
   */
  saveItem<N extends ListName>(name: N, wanted: Lists[N][number]): Lists[N][number] | undefined {
    let item: Item = { ...wanted, name: wanted.name.trim() }
    if (!item.name) return undefined
    const all = this.data[name] as Item[], twins = all.filter(i => i.id !== item.id && sameName(i.name, item.name))
    const waiting = (i: Item) => 'people' in i && i.people.length > 0 && !this.owners(i).length
    const taken = twins.find(i => !i.archived && !waiting(i))
    if (taken && !item.archived) {
      this.problem.value = `There is already a ${nouns[name]} called ${brief(taken.name)}.` + (name === 'categories' ? ' To use it for more people, edit it and change who it is for.' : '')
      return undefined
    }
    if (!all.some(i => i.id === item.id) && twins[0]) {
      const old = twins[0]
      item = { ...item, id: old.id }
      if ('people' in item && 'people' in old) {
        // Its removed person has it again too when they come back.
        const mine = item.people
        if (mine.length) item = { ...item, people: [...mine, ...old.people.filter(p => !mine.includes(p) && !this.active('people').some(a => a.id === p))] }
        // It looks as it did, unless another icon was picked.
        if (item.icon === newIcon) { const { color: _, ...rest } = item as Category; item = { ...rest, icon: old.icon, ...(old.color === undefined ? {} : { color: old.color }) } }
      } else if (!item.icon && old.icon) item.icon = old.icon
    }
    const next = all.some(i => i.id === item.id) ? all.map(i => i.id === item.id ? item : i) : [...all, item]
    return this.lists('list', `Saved ${nouns[name]} ${item.name}`, { [name]: next }) ? item as Lists[N][number] : undefined
  }

  /** Unused items are deleted; used ones are hidden, so older expenses keep their names. */
  removeItem(name: ListName, item: Item): boolean {
    if (name === 'people' && item.id === meID) { this.problem.value = `${brief(item.name)} always stays.`; return false }
    if (!this.active(name).some(i => i.id !== item.id)) { this.problem.value = `Keep at least one ${nouns[name]}.`; return false }
    // An expense that Undo can still bring back needs its category, person and way to pay.
    const back = this.undo.value && this.undo.value.kind !== 'added' ? this.undo.value.expense : undefined, from = this.undo.value?.kind === 'changed' ? this.undo.value.from : undefined
    const field = ({ categories: 'categoryID', people: 'person', payments: 'payment' } as const)[name]
    const used = back?.[field] === item.id || from?.[field] === item.id || this.table.uses(field, item.id)
      || field !== 'payment' && this.data.budgets.some(b => b[field] === item.id) || name === 'people' && this.data.categories.some(c => c.people.includes(item.id))
    const all = this.data[name] as Item[]
    const orders = used ? this.data.orders : Object.fromEntries(Object.entries(this.data.orders).filter(([p]) => p !== item.id).map(([p, ids]) => [p, ids.filter(id => id !== item.id)]))
    return this.lists('list', `${used ? 'Hid' : 'Deleted'} ${nouns[name]} ${item.name}`, { [name]: used ? all.map(i => i.id === item.id ? { ...i, archived: true } : i) : all.filter(i => i.id !== item.id), orders })
  }
  reorder(name: ListName, ordered: Item[]) { this.lists('list', `New order, by ${nouns[name]}`, { [name]: [...ordered, ...(this.data[name] as Item[]).filter(i => i.archived)] }) }

  // MARK: Whose category

  /** The people a category is limited to, without removed ones. */
  owners(c: Category): Choice[] { return this.active('people').filter(p => c.people.includes(p.id)) }
  /** When its only person was removed nobody has it. It waits under "Add a category", and comes back with them. */
  belongs(c: Category, person: string) { return !c.people.length || c.people.includes(person) }
  isShared(c: Category) { return this.active('people').filter(p => this.belongs(c, p.id)).length > 1 }
  /** This person's categories in this person's order. New ones come last. Without a person: everyone's, each of them once. */
  categoriesFor(person: string | undefined): Category[] {
    return this.ask('categories ' + (person ?? ''), () => {
      if (!person) return this.active('categories').filter(c => this.active('people').some(p => this.belongs(c, p.id)))
      const own = this.active('categories').filter(c => this.belongs(c, person)), order = this.data.orders[person]
      if (!order) return own
      const place = new Map(order.map((id, i) => [id, i]))
      return own.sort((a, b) => (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9))
    })
  }
  /** Saves the order for one person. Nobody else's changes. */
  arrange(person: string, categories: Category[]) { return this.lists('list', `New category order for ${this.name('people', person)}`, { orders: { ...this.data.orders, [person]: categories.map(c => c.id) } }) }
  /** Removes a category for one person. It is removed completely only when nobody else has it. */
  take(c: Category, person: string) {
    const rest = this.active('people').map(p => p.id).filter(p => p !== person && this.belongs(c, p))
    return rest.length ? !!this.saveItem('categories', { ...c, people: rest }) : this.removeItem('categories', c)
  }
  /** Lets one more person use a category. It is the same category, and each person's expenses stay their own. */
  share(c: Category, person: string) { return this.belongs(c, person) || !!this.saveItem('categories', { ...c, people: [...c.people, person] }) }
  /** What can be picked to look through someone's expenses: their categories, and any others they have used. */
  categoryChoices(person?: string): Category[] {
    if (!person) return this.list('categories') as Category[]
    const own = this.categoriesFor(person), ids = new Set(own.map(c => c.id)), used = new Set(this.totals({ person }).map(t => t.id))
    return [...own, ...this.data.categories.filter(c => !ids.has(c.id) && used.has(c.id))]
  }
  /** Where the + button starts: the category this person used last, or their first one. */
  quickCategory(person: string) {
    const last = this.ask('last category ' + person, () => this.table.lastCategory(person)), usable = this.categoriesFor(person)
    return (usable.find(c => c.id === last) ?? usable[0])?.id
  }

  // MARK: Budgets

  describeBudget(b: Budget) { return `${money(b.paise)} ${lengthName(b)}${b.amounts ? ` (${b.amounts.map(s => `${money(s.paise)} from ${s.from ? `${Math.floor(s.from / 12)}-${String(s.from % 12 + 1).padStart(2, '0')}` : 'the start'}`).join(', ')})` : ''}, ${b.categoryID ? this.name('categories', b.categoryID) : 'all categories'}, ${b.person ? this.name('people', b.person) : 'All'}` }
  saveBudget(b: Budget) {
    if (this.data.budgets.some(o => o.id !== b.id && sameBudget(o, b))) return this.budgetExists(b)
    return this.putBudgets('Saved', b, [b.id], [b])
  }
  private budgetExists(b: Budget) {
    this.problem.value = b.period ? 'You already have this budget. Change that one, or pick another person, category or period.' : 'You already have a budget on some of these dates. Change that one, or pick other dates.'
    return false
  }
  private putBudgets(did: string, b: Budget, out: string[], put: Budget[]) {
    // Each stays where it was in the list.
    const fresh = new Map(put.map(p => [p.id, p])), kept = this.data.budgets.flatMap(o => { const p = fresh.get(o.id); fresh.delete(o.id); return p ?? (out.includes(o.id) ? [] : o) })
    return this.lists('budget', `${did} ${this.describeBudget(b)}`, { budgets: [...kept, ...fresh.values()] })
  }
  /**
   * Saves what the budget page shows: this amount from a month on, or only until one. The months before keep the amount they had.
   * For its own dates, `from` and `until` do not count.
   */
  planBudget(b: Budget, paise: number, from: number, until: number | undefined, now = Date.now()): boolean {
    const old = this.data.budgets.find(o => o.id === b.id), change = !!old && !sameKind(old, b)
    // Another length, person or category is another budget. The old one stays for the other months.
    const next: Budget = change ? { ...b, id: newID() } : b, { amounts: _, first, last, day, ...also } = next, rest = { ...also, ...(next.period === 1 && day && day > 1 ? { day } : {}) }
    const others = this.data.budgets.filter(o => o.id !== b.id), twin = next.period ? others.find(o => sameBudget(o, next)) : undefined
    const end = until ?? Infinity, moved = change && sameUse(old, next)
    // The same one from another day only comes instead of the one that is changed, or for a single month. Never beside it.
    if (next.period && others.some(o => sameUse(o, next) && !sameKind(o, next) && [from + 1, ...(o.amounts ?? []).map(s => s.from)].some(m => m > from && m < end && amountIn(o, m) > 0))) return this.budgetExists(next)
    let made: Budget | undefined, rests: Budget | undefined
    if (!next.period) { made = { ...rest, paise, first: first!, last: last! }; if (others.some(o => sameBudget(o, made!))) return this.budgetExists(made) }
    else if (twin) {
      // One that ended earlier goes on, instead of a second one beside it.
      const busy = !moved && (amountIn(twin, from) > 0 || !!twin.amounts?.some(s => s.from > from && s.from < end && s.paise > 0))
      if (busy || old && !change) return this.budgetExists(next)
      made = withAmount(twin, false, from, until, paise)
    } else made = withAmount({ ...rest, paise, ...(old?.amounts && !change ? { amounts: old.amounts } : old && !change ? { paise: old.paise } : {}) }, !old || change, from, until, paise)
    if (!made) return false
    if (change && old.period) {
      // Own dates come beside one that repeats. A longer block began before this month: until now the old one counted.
      // From a later day in the month: the old one goes on until that day.
      const stop = old.period !== next.period ? Math.max(monthNumber(now), from) : from + (later(next, old) ? 1 : 0)
      rests = !next.period || stop >= end ? old : withAmount(old, false, stop, until, 0)
      // Without expenses before it, there is no past to keep it for.
      if (rests && !countsAfter(rests, stop) && (this.firstDate === undefined || this.firstDate >= (moved ? startIn(next, from) : startIn(old, stop)))) rests = undefined
    } else if (change && next.period && budgetRange(old, now).to <= now) rests = old
    return this.putBudgets('Saved', made, change ? [old.id] : [], rests ? [rests, made] : [made])
  }
  /** Ends a budget from a month on. What it was before stays. */
  stopBudget(b: Budget, from: number) { const old = this.data.budgets.find(o => o.id === b.id), kept = old && withAmount(old, false, from, undefined, 0); if (old) this.putBudgets('Stopped', old, [old.id], kept ? [kept] : []) }
  deleteBudget(b: Budget) { this.lists('budget', 'Deleted ' + this.describeBudget(b), { budgets: this.data.budgets.filter(o => o.id !== b.id) }) }

  // MARK: Replacing everything

  /** `start` forgets what was here, for another person's account. */
  async restore(saved: Saved, start = false) {
    if (!this.open) throw new Error('Your data could not be opened.')
    await this.writing
    // What is not in the backup was deleted by restoring it, also for the copy online.
    const here = new Set([...saved.rows, ...saved.lists.people, ...saved.lists.payments, ...saved.lists.categories, ...saved.lists.budgets].map(i => i.id)), now = Date.now()
    const out = (kind: string, all: readonly { id: string }[]): Deletion[] => all.filter(i => !here.has(i.id)).map(i => ({ kind, id: i.id, deletedAt: now, createdAt: this.times[kind]?.[i.id]?.[0] ?? now }))
    const old = [...this.deletions.filter(d => !here.has(d.id)), ...out('expenses', this.table.all), ...(['people', 'payments', 'categories', 'budgets'] as const).flatMap(k => out(k, this.data[k]))], known = new Set(old.map(d => d.id))
    if (!start) saved = { ...saved, deletions: [...saved.deletions.filter(d => !known.has(d.id)), ...old] }
    // What it changes back is a new change, so it also wins from the copy online.
    const later = (at: number, here: number | undefined, equal: boolean) => here === undefined ? at : equal ? here : Math.max(now, here + 1), dead = new Map(this.deletions.map(d => [d.id, d.deletedAt]))
    if (!start) {
      saved = { ...saved, times: { ...saved.times }, rows: saved.rows.map(r => { const old = this.table.get(r.id); return { ...r, changed: later(r.changed, old?.changed ?? dead.get(r.id), !!old && same(plain(old), plain(r))) } }) }
      for (const kind of ['people', 'payments', 'categories', 'budgets'] as const) {
        const old = new Map((this.data[kind] as { id: string }[]).map(i => [i.id, i])), was = this.times[kind] ?? {}
        saved.times[kind] = Object.fromEntries((saved.lists[kind] as { id: string }[]).map(i => { const [made, at] = saved.times[kind]?.[i.id] ?? [now, now]; return [i.id, [made, later(at, old.has(i.id) ? was[i.id]?.[1] ?? 1 : dead.get(i.id), same(old.get(i.id), i))]] }))
      }
    }
    await this.disk.replace(saved)
    this.show(saved)
    this.undo.value = undefined; this.notice.value = undefined
    this.log('backup', `Restored a backup with ${saved.rows.length} expenses`)
    this.changed()
  }
}
