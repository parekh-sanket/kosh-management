import assert from 'node:assert'
import { test } from 'node:test'
import { backupText, readBackup } from '../src/core/backup.ts'
import { addDays, addMonths, dayName, daysInMonth, startOfDay } from '../src/core/dates.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import * as i from '../src/core/insights.ts'
import { newID, type Budget } from '../src/core/model.ts'
import { blockAt, budgetRange, goodBudget, inForce, lengthName, limitNote, monthNumber, startIn } from '../src/core/plan.ts'
import { monthReview } from '../src/core/review.ts'
import { Store } from '../src/core/store.ts'
import { MemoryCloud, newState, sync } from '../src/core/sync.ts'

// A monthly budget that starts on another day than the 1st, like the 5th, and again on that day of every month.

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime(), n = (y: number, m: number) => y * 12 + m - 1
const open = async () => { const store = new Store(new MemoryDisk()); await store.load(); return store }
const spend = (s: Store, rupees: number, date: number, person = 'me') => { const id = newID(); s.save({ id, paise: rupees * 100, categoryID: s.data.categories[0]!.id, person, payment: 'upi', date, note: '' }); return id }
const mine = (day?: number, more: Partial<Budget> = {}): Budget => ({ id: newID(), period: 1, paise: 0, person: 'me', ...(day ? { day } : {}), ...more })
const now = at(2026, 12, 29), left = (s: Store, when = now) => { const b = i.overallBudget(s, 'me', when); return b && (b.paise - i.spentOf(s, b, when)) / 100 }

test('every day of 5 years is in one month of the budget, for every start day', () => {
  for (let day = 2; day <= 31; day++) {
    const b = mine(day, { paise: 1 }); let end = 0
    for (let d = at(2023, 12, 1, 0); d < at(2028, 12, 31); d = addDays(d, 1)) {
      const r = budgetRange(b, d); assert(d >= r.from && d < r.to); assert.deepEqual(budgetRange(b, addDays(d, 1) - 1), r); assert.equal(blockAt(b, d), monthNumber(r.from))
      if (end && r.to !== end) assert.equal(r.from, end, 'no gap and nothing twice')
      end = r.to; const from = new Date(r.from); assert.equal(from.getDate(), Math.min(day, daysInMonth(r.from)))
    }
  }
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(dayName).join(), 'the 1st,the 2nd,the 3rd,the 4th,the 11th,the 12th,the 13th,the 21st,the 22nd,the 23rd,the 31st')
})

test('it counts from its day, and starts again on that day', async () => {
  const s = await open(); assert(s.planBudget(mine(5), 1000_00, n(2026, 12), undefined, now))
  spend(s, 100, at(2026, 12, 4, 23)); assert.equal(left(s), 1000, 'the day before does not count'); spend(s, 200, at(2026, 12, 5, 0)); assert.equal(left(s), 800); spend(s, 300, at(2027, 1, 4, 23)); assert.equal(left(s, at(2027, 1, 4)), 500)
  assert.equal(left(s, at(2027, 1, 5, 0)), 1000, 'full again'); assert.equal(left(s, at(2026, 12, 4)), undefined, 'nothing before it began')
  const b = s.data.budgets[0]!; assert.equal(lengthName(b), 'Monthly from the 5th'); assert.equal(limitNote(b, now), ', until 4 Jan')
  const pace = i.budgetPace(s, inForce(b, now)!, now); assert.equal(pace.days, 31); assert.equal(pace.daysLeft, 7)
})

test('the 31st is the last day of a shorter month', () => {
  const b = mine(31); assert.deepEqual([1, 2, 3, 4].map(m => new Date(startIn(b, n(2027, m))).getDate()), [31, 28, 31, 30]); assert.equal(new Date(startIn(b, n(2028, 2))).getDate(), 29)
})

test('without a day nothing is different', async () => {
  const s = await open(); s.planBudget(mine(1), 500_00, n(2026, 10), undefined, now); assert(!('day' in s.data.budgets[0]!)); spend(s, 100, at(2026, 12, 1, 0)); spend(s, 100, at(2026, 11, 30, 23))
  assert.equal(left(s), 400); assert.equal(limitNote(s.data.budgets[0]!, now), '')
})

test('another day for a budget: months that are over stay, and it can go back', async () => {
  for (const [from, to] of [[1, 5], [5, 1], [20, 5], [5, 20], [31, 2]] as const) for (const today of [at(2026, 12, 3), at(2026, 12, 10), now]) {
    const s = await open(), name = `${from} to ${to} on ${new Date(today).getDate()}`; for (let d = at(2026, 6, 1); d < today; d = addDays(d, 1)) spend(s, 10, d)
    assert(s.planBudget(mine(from), 1000_00, n(2026, 6), undefined, today)); const old = s.data.budgets[0]!, past = Array.from({ length: 4 }, (_, m) => at(2026, 7 + m, 25)), before = past.map(d => left(s, d))
    const next = { ...old, day: to }, m = blockAt(next, today); assert(s.planBudget(next, 2000_00, m, undefined, today), name)
    assert.deepEqual(past.map(d => left(s, d)), before, name + ': the past'); const b = i.overallBudget(s, 'me', today)!; assert.equal(b.paise, 2000_00, name); assert.equal(b.day ?? 1, to, name)
    for (let d = today; d < addMonths(today, 4); d = addDays(d, 1)) assert.equal(i.budgetsFor(s, 'me', d).length, 1, name + ': always exactly one')
    assert.equal(i.overallBudget(s, 'me', addMonths(today, 3))!.day ?? 1, to, name); assert(s.data.budgets.every(goodBudget), name)
    // Only the amount again: no question about the old one.
    assert(s.planBudget(s.data.budgets.find(x => x.id === b.id)!, 2500_00, m, undefined, today), name + ': the amount')
    const back = { ...s.data.budgets.find(x => x.id === b.id)!, day: from }; assert(s.planBudget(back, 3000_00, blockAt(back, today), undefined, today), name + ': back')
    assert.equal(i.overallBudget(s, 'me', today)!.paise, 3000_00, name); assert.equal(i.budgetsFor(s, 'me', addMonths(today, 2)).length, 1, name); assert.deepEqual(past.map(d => left(s, d)), before, name + ': the past after going back'); assert(s.data.budgets.every(goodBudget))
  }
})

test('from a later month on, and for one month only', async () => {
  for (const [from, to] of [[1, 5], [5, 1], [20, 5]] as const) {
    const s = await open(); spend(s, 10, at(2026, 6, 1)); s.planBudget(mine(from), 1000_00, n(2026, 6), undefined, now); const old = s.data.budgets[0]!
    assert(s.planBudget({ ...old, day: to }, 2000_00, n(2027, 2), undefined, now)); assert.equal(i.overallBudget(s, 'me', now)!.paise, 1000_00); assert.equal(i.overallBudget(s, 'me', at(2027, 2, 10))!.paise, 2000_00)
    const t = await open(); spend(t, 10, at(2026, 6, 1)); t.planBudget(mine(from), 1000_00, n(2026, 6), undefined, now); assert(t.planBudget({ ...t.data.budgets[0]!, day: to }, 2000_00, n(2027, 2), n(2027, 3), now)); assert(t.data.budgets.every(goodBudget))
    assert.equal(i.overallBudget(t, 'me', at(2027, 2, 10))!.paise, 2000_00); assert.equal(i.overallBudget(t, 'me', at(2027, 4, 25))!.paise, 1000_00)
  }
})

test('never two beside each other', async () => {
  const s = await open(); assert(s.planBudget(mine(), 1000_00, n(2026, 12), undefined, now)); assert(!s.planBudget(mine(5), 500_00, n(2026, 12), undefined, now)); assert.match(s.problem.value!, /already have this budget/)
  assert(s.planBudget(mine(5, { person: 'home' }), 500_00, n(2026, 12), undefined, now)); assert(s.planBudget(mine(5, { categoryID: s.data.categories[0]!.id }), 500_00, n(2026, 12), undefined, now)); assert.equal(s.data.budgets.length, 3)
  s.planBudget({ ...mine(5), period: 6 }, 9000_00, n(2026, 7), undefined, now); assert(!('day' in s.data.budgets.at(-1)!), 'only for one month long')
})

test('added up for All only on the same days, and the other pages', async () => {
  const s = await open(); for (const p of s.active('people')) s.planBudget(mine(5, { person: p.id }), 1000_00, n(2026, 12), undefined, now)
  assert.equal(i.overallBudget(s, undefined, now)!.day, 5); const me = s.data.budgets[0]!; s.planBudget({ ...me, day: 9 }, 1000_00, n(2026, 12), undefined, now); assert.equal(i.overallBudget(s, undefined, now)!.day, undefined); assert.equal(i.overallBudget(s, undefined, now)!.paise, 3000_00)
  for (let d = at(2026, 9, 1); d < now; d = addDays(d, 1)) spend(s, 100, d); const past = i.pastMonths(s, mine(5), 6, now); assert.deepEqual([past.at(-2)!.start, past.at(-2)!.paise], [at(2026, 11, 5, 0), 3000_00]); assert.equal(startOfDay(past.at(-1)!.start), past.at(-1)!.start)
  assert(monthReview(s, at(2026, 12, 1), 'me', addMonths(now, 1)).total > 0); assert(i.buying(s, 100_00, undefined, 'me').budgets.length > 0)
})

test('backup, and files that are wrong', async () => {
  const s = await open(); s.planBudget(mine(5), 1000_00, n(2026, 12), undefined, now); const back = readBackup(backupText(s)); assert.deepEqual(back.lists.budgets, s.data.budgets)
  for (const day of [0, 1, 32, 5.5, '5', null]) assert(!goodBudget({ ...mine(), paise: 5, day }), String(day)); assert(!goodBudget({ ...mine(5), paise: 5, period: 2 }))
})

test('the copy online: the same on every phone, and when it was made before signing in', async () => {
  const cloud = new MemoryCloud(), wait = () => new Promise(o => setTimeout(o, 3)), phone = async () => { const store = await open(), state = newState('u', 'e'); return { store, sync: async () => { await wait(); await sync(store, cloud, state, async () => {}); await store.settled(); await wait() } } }
  const today = Date.now(), m = (day?: number) => blockAt(mine(day), today), a = await phone(); spend(a.store, 10, addMonths(today, -5)); a.store.planBudget(mine(), 1000_00, m() - 5, undefined); await a.sync()
  const b = await phone(); await b.sync(); assert.deepEqual(b.store.data.budgets, a.store.data.budgets); await wait(); b.store.planBudget({ ...b.store.data.budgets[0]!, day: 5 }, 2000_00, m(5), undefined); await b.sync(); await a.sync()
  const sorted = (s: Store) => [...s.data.budgets].sort((x, y) => x.id < y.id ? -1 : 1); assert.deepEqual(sorted(a.store), sorted(b.store)); assert.equal(a.store.data.budgets.length, 2, 'the old one stays for the past'); assert.equal(i.overallBudget(a.store, 'me')!.day, 5)
  for (const day of [undefined, 5, 12, 28]) { const c = await phone(); c.store.planBudget(mine(day), 3000_00, m(day), undefined); await c.sync(); const now = i.overallBudget(c.store, 'me')!; assert.equal(now.paise, 3000_00, `day ${day}`); assert.equal(now.day, day); assert.equal(i.budgetsFor(c.store, 'me', addMonths(today, 2)).length, 1); assert.equal(i.overallBudget(c.store, 'me', addMonths(today, -3))!.paise, 1000_00, `day ${day}: the past`); await a.sync(); assert.deepEqual(sorted(a.store), sorted(c.store)) }
})

test('the first person always stays', async () => {
  const s = await open(), me = s.active('people')[0]!; assert(!s.removeItem('people', me)); assert.match(s.problem.value!, /always stays/); assert(s.active('people').some(p => p.id === 'me'))
  s.reorder('people', [...s.active('people')].reverse()); assert.equal(s.usable('people'), 'me', 'the default, wherever it is in the list'); assert(s.saveItem('people', { ...me, name: 'Sam' })); assert.equal(s.usable('people'), 'me'); assert(s.removeItem('people', s.item('people', 'wife')!)); assert.equal(s.usable('people', 'wife'), 'me')
})

// MARK: More phones

const phone = async (cloud: MemoryCloud) => { const store = await open(), p = { store, state: newState('u', 'u@example.com'), sync: async () => { await sync(store, cloud, p.state, async () => {}); await store.settled() } }; return p }
const pause = () => new Promise(ok => setTimeout(ok, 3))

test('a version that does not know days leaves such a budget alone online', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), b = await phone(cloud), budget = mine(5), month = monthNumber(Date.now())
  a.store.planBudget(budget, 500000, month, undefined); await a.sync()
  const doc = cloud.docs.get(`budgets.${budget.id}`)!
  // The older version only takes these lengths, and passes over the rest.
  assert(![0, 1, 2, 3, 6, 12].includes(JSON.parse(doc.data).period))
  await b.sync(); assert.deepStrictEqual(b.store.data.budgets, a.store.data.budgets); assert.equal(b.store.data.budgets[0]!.day, 5)
  // Nothing goes back and forth afterwards.
  const { writes } = cloud; await a.sync(); await b.sync(); assert.equal(cloud.writes, writes)
  // One that was passed over before the update comes with the first copy after it.
  const c = await phone(cloud); await c.sync(); await c.store.restore({ lists: { ...c.store.data, budgets: [] }, times: c.store.times, deletions: [], rows: [] }, true)
  delete c.state.seen[`budgets.${budget.id}`]; delete c.state.days; await c.sync(); assert.equal(c.store.data.budgets.length, 1); assert.equal(c.state.days, true)
})
test('the day changed on two phones without internet: only the newest goes on, and the past stays', async () => {
  for (const [one, two] of [[5, 20], [20, 5], [undefined, 9], [9, undefined]] as const) {
    const cloud = new MemoryCloud(), a = await phone(cloud), b = await phone(cloud), month = monthNumber(Date.now()), budget = mine(12)
    spend(a.store, 10, addMonths(Date.now(), -3)); a.store.planBudget(budget, 100000, month - 3, undefined); await a.sync(); await b.sync()
    const with_ = (day?: number): Budget => { const { day: _, ...rest } = budget; return { ...rest, ...(day ? { day } : {}) } }
    a.store.planBudget(with_(one), 200000, month, undefined); await pause(); b.store.planBudget(with_(two), 300000, month, undefined)
    for (let i = 0; i < 3; i++) { await a.sync(); await b.sync() }
    const sorted = (s: Store) => [...s.data.budgets].sort((x, y) => x.id < y.id ? -1 : 1)
    assert.deepStrictEqual(sorted(a.store), sorted(b.store))
    const later = addMonths(Date.now(), 3), live = a.store.data.budgets.flatMap(x => inForce(x, later) ?? [])
    assert.deepStrictEqual(live.map(x => [x.day, x.paise]), [[two, 300000]], `${one} ${two}`)
    assert.deepStrictEqual(a.store.data.budgets.flatMap(x => inForce(x, addMonths(Date.now(), -2)) ?? []).map(x => x.paise), [100000])
    const { writes } = cloud; await a.sync(); await b.sync(); assert.equal(cloud.writes, writes)
  }
})
test('a day on a budget of another length does not spoil a backup', async () => {
  const s = await open(); s.saveBudget(mine(5, { paise: 100000 })); const file = JSON.parse(backupText(s)); file.budgets[0].period = 2
  const back = readBackup(JSON.stringify(file)); assert.equal(back.lists.budgets[0]!.day, undefined); assert.equal(back.lists.budgets[0]!.paise, 100000)
})
