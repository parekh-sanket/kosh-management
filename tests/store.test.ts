import assert from 'node:assert'
import { test } from 'node:test'
import { backupText, readBackup } from '../src/core/backup.ts'
import { addDays, addMonths, monthRange } from '../src/core/dates.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import { filterQuery, filterTitle, follow, moved, newFilter, tidy } from '../src/core/filter.ts'
import * as i from '../src/core/insights.ts'
import { newID, type Expense } from '../src/core/model.ts'
import { money, press, typedFrom, typedPaise, typedShown, typedSum } from '../src/core/money.ts'
import { dueReview, hasReview, monthReview } from '../src/core/review.ts'
import { localDay, Store } from '../src/core/store.ts'

const type = (keys: string) => [...keys].reduce(press, '')
async function open() { const disk = new MemoryDisk(), store = new Store(disk); await store.load(); return { disk, store } }
const spend = (store: Store, rupees: number, more: Partial<Expense> = {}): Expense => ({ id: newID(), paise: rupees * 100, categoryID: store.data.categories[0]!.id, person: 'me', payment: 'upi', date: Date.now(), note: '', ...more })
/** What is on screen, what is stored and a slow recount must always agree. */
async function agrees(store: Store, disk: MemoryDisk) {
  await store.settled()
  const fresh = new Store(Object.assign(new MemoryDisk(), { saved: structuredClone(disk.saved) })); await fresh.load()
  assert.deepStrictEqual(fresh.table.all, store.table.all)
  assert.deepStrictEqual(JSON.parse(JSON.stringify(fresh.data)), JSON.parse(JSON.stringify(store.data)))
  assert.deepStrictEqual(fresh.times, store.times)
  assert.deepStrictEqual(new Set(fresh.deletions.map(d => d.id)), new Set(store.deletions.map(d => d.id)))
  assert.equal(store.spentOn({}), store.table.all.reduce((s, r) => s + r.paise, 0))
}

test('keypad', () => {
  assert.equal(typedPaise(type('250')), 25000); assert.equal(typedPaise(type('1.999')), 199); assert.equal(typedPaise(type('.5')), 50); assert.equal(type('007'), '7')
  assert.equal(typedPaise(type('1..5')), 150); assert.equal(typedPaise(type('123456789')), 123456700)
  assert.equal(typedPaise(type('120+45.5')), 16550); assert.equal(typedShown(type('120+45.5')), '₹165.50'); assert.equal(typedSum(type('120+45.5')), '₹120 + ₹45.5')
  assert.equal(type('+5++6+'), '5+6+'); assert.equal(type('0+5'), '5'); assert.equal(typedShown('12.'), '₹12.'); assert.equal(typedShown(''), '₹0'); assert.equal(typedSum('5'), null)
  assert.equal(typedPaise(typedFrom(1205)), 1205); assert.equal(typedPaise(typedFrom(120000)), 120000)
  assert.equal(type(Array(30).fill('1').join('+')).split('+').length, 20)
  assert.equal(money(-150), '-₹1.50')
})

test('save, change, delete and undo', async () => {
  const { store, disk } = await open(), e = spend(store, 250)
  assert(store.save(e)); assert.equal(store.undo.value!.kind, 'added'); assert.equal(store.spentOn({}), 25000)
  const made = store.table.get(e.id)!.made
  assert(store.save({ ...e, paise: 30000, date: addMonths(e.date, -2) })); assert.equal(store.undo.value!.kind, 'changed'); await agrees(store, disk)
  store.performUndo(); assert.equal(store.spentOn({}), 25000); store.performUndo(); assert.equal(store.spentOn({}), 30000); await agrees(store, disk)
  store.delete(store.table.get(e.id)!); assert.equal(store.table.size, 0); assert.equal(store.deletions.length, 1); await agrees(store, disk)
  store.performUndo(); assert.equal(store.table.get(e.id)!.made, made); assert.equal(store.deletions.length, 0); assert.equal(store.undo.value, undefined); await agrees(store, disk)
  const changed = store.table.get(e.id)!.changed
  store.save(store.table.get(e.id)!); assert.equal(store.table.get(e.id)!.changed, changed); assert.equal(store.undo.value, undefined)
  assert(!disk.lines.some(l => l.includes('secret')))
})

test('nothing on screen that is not stored', async () => {
  const { store, disk } = await open()
  store.save(spend(store, 100)); await store.settled()
  disk.broken = true
  store.save(spend(store, 999)); store.save(spend(store, 5)); await store.settled()
  assert.equal(store.spentOn({}), 10000); assert.match(store.problem.value!, /Not saved/); assert.equal(store.undo.value, undefined)
  disk.broken = false
  store.save(spend(store, 1)); await agrees(store, disk); assert.equal(store.spentOn({}), 10100)
})

test('people, categories and ways to pay', async () => {
  const { store, disk } = await open(), food = store.data.categories[0]!
  assert.equal(store.saveItem('people', { id: 'x', name: ' me ', archived: false }), undefined); assert.match(store.problem.value!, /already a person/); store.problem.value = undefined
  store.save(spend(store, 50, { person: 'wife' }))
  const wife = store.item('people', 'wife')!
  const own = store.saveItem('categories', { id: newID(), name: 'Salon', icon: 'scissors', archived: false, people: ['wife'] })!
  assert(store.removeItem('people', wife)); assert(store.item('people', 'wife')!.archived); assert.equal(store.active('people').length, 2)
  assert(!store.categoriesFor('me').some(c => c.id === own.id))
  assert.equal(store.saveItem('people', { id: 'new', name: 'Wife', archived: false })!.id, 'wife'); assert(store.categoriesFor('wife').some(c => c.id === own.id))
  assert(store.removeItem('categories', store.data.categories[8]!)); assert.equal(store.data.categories.length, 10)
  store.arrange('me', [...store.categoriesFor('me')].reverse()); assert.equal(store.categoriesFor('me').at(-1)!.id, food.id); assert.equal(store.categoriesFor('home')[0]!.id, food.id)
  store.take(food, 'me'); assert(!store.categoriesFor('me').includes(food)); assert(store.categoriesFor('home').some(c => c.id === food.id))
  store.share(store.category(food.id)!, 'me'); assert.equal(store.categoriesFor('me').at(-1)!.id, food.id)
  const kid = store.saveItem('people', { id: 'kid', name: 'Kid', archived: false })!; assert(store.removeItem('people', kid)); assert.equal(store.item('people', 'kid'), undefined)
  for (const p of store.active('payments').slice(1)) store.removeItem('payments', p)
  assert(!store.removeItem('payments', store.active('payments')[0]!)); assert.match(store.problem.value!, /at least one/)
  await agrees(store, disk)
})

test('a deleted expense keeps its category for Undo', async () => {
  const { store, disk } = await open(), e = spend(store, 10, { categoryID: store.data.categories[3]!.id })
  store.save(e); store.delete(e); store.removeItem('categories', store.data.categories[3]!)
  store.performUndo(); assert.equal(store.name('categories', e.categoryID), 'Fuel'); await agrees(store, disk)
})

test('budgets and their warnings', async () => {
  const { store } = await open(), id = newID()
  assert(store.saveBudget({ id, paise: 100000, period: 1, person: 'me' })); assert(!store.saveBudget({ id: newID(), paise: 5, period: 1, person: 'me' }))
  store.save(spend(store, 700)); assert.equal(store.notice.value, undefined)
  store.save(spend(store, 120)); assert.equal(store.notice.value!.kind, i.Kind.near)
  store.save(spend(store, 20)); assert.equal(store.notice.value, undefined)
  store.save(spend(store, 200)); assert.equal(store.notice.value!.kind, i.Kind.over); assert.equal(store.notice.value!.paise, 4000)
  store.save(spend(store, 900, { person: 'home' })); assert.equal(store.notice.value, undefined)
  assert.equal(i.overallBudget(store, undefined), undefined); assert.equal(i.overallBudget(store, 'me')!.id, id)
})

test('a budget for all and one for a person on the same category', async () => {
  const { store } = await open(), categoryID = store.data.categories[0]!.id, all = { id: newID(), paise: 600000, period: 1 as const, categoryID }, mine = { ...all, id: newID(), paise: 500000, person: 'me' }
  const card = () => { const c = i.cardBudget(store, categoryID, 'me')!; return [c.budget.person ?? 'all', c.left / 100] }, shared = () => i.sharedWarnings(store, 'me', 80).map(w => w.kind)
  store.saveBudget(all); store.saveBudget(mine); store.save(spend(store, 1000))
  assert.deepEqual(card(), ['me', 4000]); assert.deepEqual(shared(), [])
  store.save(spend(store, 4000, { person: 'home' })); assert.deepEqual(card(), ['me', 4000]); assert.deepEqual(shared(), [i.Kind.near])
  // Only the one for all is over: that is what counts now.
  store.save(spend(store, 2000, { person: 'home' })); assert.deepEqual(card(), ['all', -1000]); assert.deepEqual(shared(), [i.Kind.over]); assert.equal(store.notice.value!.person, undefined)
  // Both over: your own comes first.
  store.save(spend(store, 4500)); assert.deepEqual(card(), ['me', -500]); assert.deepEqual(i.sharedWarnings(store, undefined, 80), [])
  store.deleteBudget(mine); assert.deepEqual(card(), ['all', -5500]); store.deleteBudget(all); assert.equal(i.cardBudget(store, categoryID, 'me'), undefined)
  store.saveBudget(all)
  assert.equal(i.clashing(store, mine, 600000), undefined); assert.equal(i.clashing(store, mine, 600100)!.id, all.id); store.saveBudget(mine)
  assert.equal(i.clashing(store, all, 400000)!.id, mine.id); assert.equal(i.clashing(store, all, 500000), undefined); assert.equal(i.clashing(store, { ...mine, period: 6 }, 9e9), undefined)
})

test('history filter', async () => {
  const { store } = await open(), now = new Date(2026, 2, 31, 15).getTime(), f = newFilter({ from: now })
  assert.equal(new Date(moved(f, -1, now)!.from).getMonth(), 1); assert.equal(moved(f, 1, now), undefined)
  assert.equal(filterTitle({ ...f, when: 'custom', from: new Date(2026, 2, 5).getTime(), to: new Date(2026, 1, 1).getTime() }, now), '1 Feb to 5 Mar')
  assert.equal(follow({ ...f, when: 'day' }, now, addDays(now, 1)).from, addDays(now, 1)); assert.equal(follow({ ...f, from: addMonths(now, -3) }, now, addDays(now, 1)).from, addMonths(now, -3))
  assert.deepEqual(filterQuery({ ...f, when: 'all', text: ' ' }), {})
  assert.equal(tidy({ ...f, categoryID: 'gone', payment: 'gone' }, store, 'me').categoryID, undefined)
})

test('backup files: old ones open, wrong ones change nothing', async () => {
  const { store } = await open()
  store.save(spend(store, 12, { note: 'ચા "tea", 100%' })); store.save(spend(store, 5)); store.delete(store.table.all[1]!)
  const text = backupText(store), again = readBackup(text)
  assert.deepStrictEqual(again.rows, store.table.all); assert.equal(again.deletions.length, 1)
  const box = JSON.parse(text)
  const old = { version: 1, categories: box.categories.slice(0, 1).map(({ people: _, ...c }: any) => c), budgets: [], expenses: [{ ...box.expenses[0], date: 788_000_000, person: 'uncle', categoryID: newID() }] }
  const v1 = readBackup(JSON.stringify(old)); assert.equal(v1.rows[0]!.date, (788_000_000 + 978_307_200) * 1000)
  assert.equal(v1.lists.people.at(-1)!.name, 'Unknown'); assert.equal(v1.lists.categories.at(-1)!.archived, true)
  for (const bad of ['', '{}', '[]', '{"version":9}', text.slice(0, 200), JSON.stringify({ ...box, expenses: [box.expenses[0], box.expenses[0]] }), JSON.stringify({ ...box, expenses: [{ ...box.expenses[0], paise: -5 }] }), JSON.stringify({ ...box, expenses: [{ ...box.expenses[0], date: 'soon' }] })])
    assert.throws(() => readBackup(bad), bad.slice(0, 40))
})

test('years of expenses: adding stays quick, and all counts agree with a slow recount', async () => {
  const { store, disk } = await open(), now = Date.now(), rows = []
  let seed = 7
  const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
  for (let n = 0; n < 120_000; n++) rows.push({ id: newID(), paise: 100 * (1 + random(900)), categoryID: store.data.categories[random(10)]!.id, person: ['me', 'home', 'wife'][random(3)]!, payment: ['upi', 'cash'][random(2)]!, date: now - random(3650) * 86_400_000 - random(86_400_000), note: ['Milk', 'Chai', '', 'Auto'][random(4)]!, made: 1, changed: 1 })
  await store.restore({ lists: store.data, times: store.times, deletions: [], rows })
  const time = (name: string, run: () => unknown) => { store.refresh(); const t = performance.now(); run(); const ms = performance.now() - t; console.log(`  ${name}: ${ms.toFixed(1)} ms`); assert(ms < 250, name) }
  const save = Disk(store); time('save one of 120,000', save)
  time('overview', () => { i.insights(store, now); i.figures(store); i.comparison(store, now, { kind: 'last' }); i.warnings(store, undefined, 80) })
  time('analysis, average of 6 months', () => i.comparison(store, now, { kind: 'average', count: 6 }))
  time('search all notes', () => store.summary({ text: 'mil' }))
  time('notes while typing', () => store.notes(store.data.categories[0]!.id, 'm', 6))
  const range = monthRange(addMonths(now, -20)), slow = store.table.all.filter(r => r.date >= range.from && r.date < range.to && r.person === 'me')
  assert.equal(store.spentOn({ range, person: 'me' }), slow.reduce((s, r) => s + r.paise, 0)); assert.equal(store.table.all.length, 120_001)
  void disk
})
const Disk = (store: Store) => { store['disk'] = { ...store['disk'], save: async () => {}, log() {} } as never; return () => store.save(spend(store, 40)) }

test('the daily copy is only written again when something changed, or on another day', async () => {
  const { store, disk } = await open(); let n = 0; const write = disk.backUp.bind(disk); disk.backUp = async day => { n++; if (n === 4) throw new Error('full'); await write(day) }
  await store.backUp(); await store.backUp(); assert.equal(n, 1)
  store.save(spend(store, 40)); await store.backUp(); await store.backUp(); assert.equal(n, 2)
  store.saveBudget({ id: newID(), paise: 500_00, period: 1 }); await store.backUp(); assert.equal(n, 3)
  // One that failed is tried again.
  store.delete(store.table.all[0]!); await store.backUp(); await store.backUp(); await store.backUp(); assert.equal(n, 5)
  const now = Date.now; try { Date.now = () => now() + 86_400_000; await store.backUp(); assert.equal(n, 6) } finally { Date.now = now }
  await store.restore({ lists: store.data, times: store.times, deletions: [], rows: [] }); await store.backUp(); assert.equal(n, 7)
})

test('removing the old activity log keeps the last 7 days, and every expense', async () => {
  const { store, disk } = await open(), spent = store.spentOn({}), today = Date.now()
  const line = (days: number) => `${localDay(addDays(today, -days))} 10:00:00 add     ${days}`
  disk.lines = [40, 8, 7, 6, 1, 0].map(line); await store.trimLog()
  assert.deepEqual(disk.lines, [6, 1, 0].map(line)); assert.equal(store.spentOn({}), spent)
  await store.trimLog(); assert.equal(disk.lines.length, 3)
  disk.lines = [line(9)]; await store.trimLog(); assert.deepEqual(disk.lines, [])
})

test('the review of a month adds up, and leaves out what it cannot know', async () => {
  const { store } = await open(), [food, travel, fun] = store.data.categories.map(c => c.id), at = (m: number, d: number) => new Date(2026, m, d, 12).getTime(), now = at(11, 2)
  assert.equal(monthReview(store, at(10, 1), 'me', now).total, 0); assert.deepEqual(monthReview(store, at(10, 1), 'me', now).top, [])
  for (let d = 1; d <= 30; d++) store.save(spend(store, d % 7 ? 100 : 300, { date: at(10, d), categoryID: food!, note: d % 7 ? 'Chai' : 'Dinner' }))
  let r = monthReview(store, at(10, 1), 'me', now)
  assert.equal(r.usual, undefined); assert.equal(r.up, undefined); assert.equal(r.next?.above, false)
  // October: less food, more travel.
  for (let d = 1; d <= 31; d++) store.save(spend(store, 50, { date: at(9, d), categoryID: food! }))
  store.save(spend(store, 5000, { date: at(9, 9), categoryID: travel! })); store.save(spend(store, 900, { date: at(10, 9), categoryID: travel! })); store.save(spend(store, 7000, { date: at(10, 9), person: 'wife', categoryID: fun! }))
  r = monthReview(store, at(10, 1), 'me', now)
  const total = 26 * 100 + 4 * 300 + 900
  assert.equal(r.total, total * 100); assert.equal(r.total, r.days.reduce((a, b) => a + b, 0)); assert.equal(r.usual, (31 * 50 + 5000) * 100)
  assert.deepEqual(r.top.map(t => [t.id, t.paise]), [[food, 3800_00], [travel, 900_00]])
  assert.deepEqual([r.up?.id, r.up?.more, r.down?.id, r.down?.more], [food, 2250_00, travel, -4100_00]); assert.deepEqual([r.good?.id, r.good?.paise, r.good?.kept], [travel, 4100_00, false])
  assert.deepEqual([r.next?.id, r.next?.paise, r.next?.above], [food, 2250_00, true]); assert.deepEqual(r.note, { note: 'Chai', paise: 2600_00 })
  // A late one is counted, and All has everyone.
  store.save(spend(store, 40, { date: at(10, 30), categoryID: food! })); assert.equal(monthReview(store, at(10, 1), 'me', now).total, (total + 40) * 100); assert.equal(monthReview(store, at(10, 1), undefined, now).total, (total + 7040) * 100)
  store.saveBudget({ id: newID(), paise: 6000_00, period: 1, person: 'me' }); r = monthReview(store, at(10, 1), 'me', now); if (r.limit) assert.equal(r.good?.paise, 6000_00 - r.total)
  const month = new Date(2026, 10, 1).getTime()
  assert.equal(dueReview(store, undefined, 3, 'me', now), month); assert.equal(dueReview(store, undefined, 0, 'me', now), undefined); assert.equal(dueReview(store, undefined, 3, 'home', now), undefined); assert.equal(dueReview(store, undefined, 3, 'me', at(11, 6)), undefined)
  assert.equal(dueReview(store, { month, times: 3, at: 0 }, 3, 'me', now), undefined); assert.equal(dueReview(store, { month, times: 3, at: 0 }, 99, 'me', now), month); assert.equal(dueReview(store, { month: 0, times: 3, at: 0 }, 3, 'me', now), month)
})

test('a slow recount of the review agrees, for random months, and nothing is changed by it', async () => {
  let seed = 7; const any = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const { disk, store } = await open(), people = store.data.people.map(p => p.id), categories = store.data.categories.map(c => c.id), start = new Date(2027, 0, 1).getTime()
  for (let n = 0; n < 900; n++) { const m = any(15), last = new Date(2027, m + 1, 0).getDate(); store.save(spend(store, 0, { paise: 1 + any(900_000), date: new Date(2027, m, 1 + any(last), any(24), any(60)).getTime(), person: people[any(people.length)]!, categoryID: categories[any(categories.length)]!, note: ['', 'Chai', 'Milk', 'Taxi'][any(4)]! })) }
  await store.settled(); const before = JSON.stringify([store.table.all, store.data]), kept = JSON.stringify(disk.saved), now = new Date(2028, 3, 2).getTime()
  for (let m = 0; m < 15; m++) for (const person of [...people, undefined]) {
    const month = addMonths(start, m), r = monthReview(store, month, person, now), mine = (at: number) => store.table.all.filter(e => (!person || e.person === person) && e.date >= addMonths(start, at) && e.date < addMonths(start, at + 1)), all = mine(m), sum = (list: { paise: number }[]) => list.reduce((s, e) => s + e.paise, 0)
    assert.equal(r.total, sum(all)); assert.equal(r.days.length, new Date(2027, m + 1, 0).getDate()); r.days.forEach((paise, d) => assert.equal(paise, sum(all.filter(e => new Date(e.date).getDate() === d + 1))))
    const by = categories.map(id => sum(all.filter(e => e.categoryID === id))).sort((a, b) => b - a); assert.deepEqual(r.top.map(t => t.paise), by.filter(Boolean).slice(0, 3)); for (const t of r.top) assert.equal(t.paise, sum(all.filter(e => e.categoryID === t.id)))
    const back = [1, 2, 3].filter(b => m - b >= 0); if (m > 3) assert.equal(r.usual, Math.round(back.reduce((s, b) => s + sum(mine(m - b)), 0) / back.length)); if (!m) assert.equal(r.usual, undefined)
    for (const d of [r.up, r.down]) if (d && m > 3) assert.equal(d.more, sum(all.filter(e => e.categoryID === d.id)) - Math.round(back.reduce((s, b) => s + sum(mine(m - b).filter(e => e.categoryID === d.id)), 0) / back.length))
    if (r.weekday) { const first = new Date(2027, m, 1).getDay(), of = (day: number) => { const own = r.days.filter((_, i) => (first + i) % 7 === day); return own.reduce((a, b) => a + b, 0) / own.length }; assert.ok([0, 1, 2, 3, 4, 5, 6].every(d => of(d) <= r.weekday!.paise + 1)) }
    if (r.note) { const notes = ['Chai', 'Milk', 'Taxi'].map(n => sum(all.filter(e => e.note === n))); assert.equal(r.note.paise, Math.max(...notes)) }
  }
  await store.settled(); assert.equal(JSON.stringify([store.table.all, store.data]), before); assert.equal(JSON.stringify(disk.saved), kept)
  // January looks back at December, and March at a February with 29 days.
  assert.equal(dueReview(store, undefined, 3, undefined, new Date(2028, 0, 1, 0, 1).getTime()), new Date(2027, 11, 1).getTime()); assert.equal(monthReview(store, dueReview(store, undefined, 3, undefined, new Date(2028, 2, 5, 23, 59).getTime())!).days.length, 29)
})

test('a month without spending has a review too, but only for who spent before', async () => {
  const { store } = await open(), at = (m: number, d: number) => new Date(2026, m, d, 12).getTime(), now = at(11, 2), due = (person?: string, when = now) => dueReview(store, undefined, 3, person, when)
  assert.equal(due(), undefined); store.save(spend(store, 50, { date: at(11, 1) })); assert.equal(due('me'), undefined)
  store.save(spend(store, 900, { date: at(8, 1) })); assert.equal(due('me'), at(10, 1) - 12 * 3_600_000); assert.equal(due(), due('me')); assert.equal(due('wife'), undefined)
  const r = monthReview(store, at(10, 1), 'me', now); assert.deepEqual([r.total, r.top, r.next, r.note, r.weekday], [0, [], undefined, undefined, undefined]); assert.equal(r.usual, 450_00)
  // Three months later it is quiet, and so is a month from before the first expense.
  store.delete(store.table.all.find(e => e.date === at(11, 1))!); assert.ok(due('me', new Date(2027, 0, 2).getTime())); assert.equal(due('me', new Date(2027, 1, 2).getTime()), undefined); assert.equal(hasReview(store, at(7, 1), 'me'), false)
})
