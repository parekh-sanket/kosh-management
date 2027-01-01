import assert from 'node:assert'
import { test } from 'node:test'
import { addMonths } from '../src/core/dates.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import { newID, type Expense } from '../src/core/model.ts'
import { dueYear, hasYear, yearReview, yearsOf } from '../src/core/review.ts'
import { Store } from '../src/core/store.ts'

// The review of a whole year.
async function open() { const disk = new MemoryDisk(), store = new Store(disk); await store.load(); return { disk, store } }
const spend = (store: Store, rupees: number, date: number, more: Partial<Expense> = {}): Expense => ({ id: newID(), paise: rupees * 100, categoryID: store.data.categories[0]!.id, person: 'me', payment: 'upi', date, note: '', ...more })
const at = (y: number, m: number, d = 1, h = 12) => new Date(y, m, d, h).getTime(), year = (y: number) => new Date(y, 0, 1).getTime(), sum = (list: readonly { paise: number }[]) => list.reduce((s, e) => s + e.paise, 0)

test('a slow recount of the year agrees, for random years, and nothing is changed by it', async () => {
  for (let seed0 = 1; seed0 <= Math.max(4, Number(process.env.SEEDS ?? 0) / 10); seed0++) {
    let seed = seed0 * 7919; const any = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    const { disk, store } = await open(), people = store.data.people.map(p => p.id), categories = store.data.categories.map(c => c.id), begin = any(14), end = 36
    for (let n = 0; n < 1500; n++) { const m = begin + any(end - begin), last = new Date(2024, m + 1, 0).getDate(); store.save(spend(store, 0, new Date(2024, m, 1 + any(last), any(24), any(60)).getTime(), { paise: 1 + any(900_000), person: people[any(people.length)]!, categoryID: categories[any(categories.length)]!, note: ['', 'Chai', 'Milk', 'Taxi'][any(4)]! })) }
    // So that everyone began on a first day.
    for (const person of people) store.save(spend(store, 1, new Date(2024, begin, 1, 1).getTime(), { person }))
    store.saveBudget({ id: newID(), paise: 60_000_00, period: 1, person: 'me' })
    await store.settled(); const before = JSON.stringify([store.table.all, store.data]), kept = JSON.stringify(disk.saved)
    for (const now of [at(2027, 0, 2), at(2026, 7, 17)]) for (const y of [2024, 2025, 2026]) for (const person of [...people, undefined]) {
      const r = yearReview(store, at(y, 5, 9), person, now), all = store.table.all.filter(e => (!person || e.person === person) && new Date(e.date).getFullYear() === y), inMonth = (yy: number, m: number) => store.table.all.filter(e => (!person || e.person === person) && new Date(e.date).getFullYear() === yy && new Date(e.date).getMonth() === m)
      assert.equal(r.year, year(y)); assert.equal(r.total, sum(all)); r.months.forEach((paise, m) => assert.equal(paise, sum(inMonth(y, m)))); assert.equal(r.soFar, y === 2026 && now < year(2027))
      const tops = r.months.filter(x => x > 0 && x === Math.max(...r.months)).length; assert.equal(!!r.most, tops === 1 && r.months.filter(Boolean).length > 1); if (r.most) assert.equal(r.most.paise, Math.max(...r.months))
      const by = categories.map(id => sum(all.filter(e => e.categoryID === id))).sort((a, b) => b - a); assert.deepEqual(r.top.map(t => t.paise), by.filter(Boolean).slice(0, 3))
      // The costliest day, counted by the name of the day.
      const days = new Map<string, number>(); for (const e of all) { const k = new Date(e.date).toDateString(); days.set(k, (days.get(k) ?? 0) + e.paise) }
      const high = Math.max(0, ...days.values()); assert.equal(!!r.day, days.size > 1 && [...days.values()].filter(x => x === high).length === 1); if (r.day) { assert.equal(r.day.paise, high); assert.equal(days.get(new Date(r.day.at).toDateString()), high) }
      if (all.some(e => e.note)) { assert.equal(r.note!.paise, Math.max(...['Chai', 'Milk', 'Taxi'].map(n => sum(all.filter(e => e.note === n))))) }
      // Complete months only: from the first to the last one that is over.
      const whole = r.months.map((_, m) => m).filter(m => (y - 2024) * 12 + m >= begin && at(y, m + 1, 1, 0) <= now)
      if (whole.length > 1) assert.equal(r.aMonth, Math.round(whole.reduce((s, m) => s + r.months[m]!, 0) / whole.length)); else assert.equal(r.aMonth, undefined)
      if (r.least) assert.equal(r.least.paise, Math.min(...whole.map(m => r.months[m]!))); if (whole.some(m => !r.months[m])) assert.equal(r.least, undefined)
      assert.equal(r.before !== undefined, whole.length === 12 && y > 2024 && (y - 2025) * 12 >= begin); if (r.before !== undefined) assert.equal(r.before, sum(store.table.all.filter(e => (!person || e.person === person) && new Date(e.date).getFullYear() === y - 1)))
      const both = whole.filter(m => (y - 2025) * 12 + m >= begin), of = (yy: number, ms: number[], id: string) => Math.round(ms.reduce((s, m) => s + sum(inMonth(yy, m).filter(e => e.categoryID === id)), 0) / ms.length)
      if (r.against) assert.equal(r.against, both.length >= 3 ? 'year' : 'start')
      for (const d of [r.up, r.down]) if (d) assert.equal(d.more, r.against === 'year' ? of(y, both, d.id) - of(y - 1, both, d.id) : of(y, whole.slice(-3), d.id) - of(y, whole.slice(0, 3), d.id))
      if (r.up) assert.ok(r.up.more > 0); if (r.down) assert.ok(r.down.more < 0)
    }
    await store.settled(); assert.equal(JSON.stringify([store.table.all, store.data]), before); assert.equal(JSON.stringify(disk.saved), kept)
  }
})

test('the review of a year leaves out what it cannot know', async () => {
  const { store } = await open(), now = at(2027, 0, 2); assert.deepEqual(yearsOf(store, 'me', now), [])
  const none = yearReview(store, year(2026), 'me', now); assert.deepEqual([none.total, none.top, none.most, none.day, none.next, none.kept], [0, [], undefined, undefined, undefined, undefined])
  // Someone who began on 24 December: no average, no costliest month, nothing to compare, and it does not come by itself.
  store.save(spend(store, 500, at(2026, 11, 24))); let r = yearReview(store, year(2026), 'me', now)
  assert.deepEqual([r.total, r.aMonth, r.most, r.least, r.up, r.down, r.kept, r.next?.monthly], [500_00, undefined, undefined, undefined, undefined, undefined, undefined, false]); assert.equal(dueYear(store, true, undefined, undefined, 'me', now), undefined); assert.ok(hasYear(store, year(2026), 'me')); assert.equal(hasYear(store, year(2026), 'wife'), false)
  store.save(spend(store, 100, at(2026, 10, 30))); assert.equal(dueYear(store, true, undefined, undefined, 'me', now), year(2026)); assert.equal(dueYear(store, true, undefined, undefined, 'wife', now), undefined); assert.equal(yearReview(store, year(2026), 'me', now).most?.month, 11)
  // A budget that was kept, and one for the whole year.
  for (let m = 0; m < 12; m++) store.save(spend(store, m === 5 ? 3000 : m === 1 ? 600 : 700, at(2025, m)))
  store.saveBudget({ id: newID(), paise: 1000_00, period: 1, person: 'me' }); r = yearReview(store, year(2025), 'me', now); assert.deepEqual(r.kept, { months: 11, of: 12 }); assert.equal(r.total, (10 * 700 + 600 + 3000) * 100); assert.deepEqual([r.most, r.least?.paise], [{ month: 5, paise: 3000_00 }, 600_00])
  assert.deepEqual(yearsOf(store, 'me', now), [year(2026), year(2025)])
})

test('the year never says something that is not true', async () => {
  const now = at(2027, 0, 2), of = async (all: [number, number, number, number?][]) => { const { store } = await open(); for (const [m, d, rupees, c = 0] of all) store.save(spend(store, rupees, at(2026, m, d), { categoryID: store.data.categories[c]!.id })); return { store, r: () => yearReview(store, year(2026), 'me', now) } }
  // Every month the same: none cost the most, none the least, and no day either.
  let r = (await of(Array.from({ length: 12 }, (_, m) => [m, 1, 1000]))).r(); assert.deepEqual([r.most, r.least, r.day, r.aMonth], [undefined, undefined, undefined, 1000_00])
  // Two months share the first place.
  r = (await of([[0, 1, 500], [1, 1, 900], [2, 1, 900], [3, 2, 100]])).r(); assert.equal(r.most, undefined); assert.equal(r.day, undefined)
  // Only one day, and a month in between without spending.
  assert.equal((await of([[11, 30, 20]])).r().day, undefined); r = (await of([[0, 1, 900], [4, 1, 910], [9, 1, 950]])).r(); assert.equal(r.least, undefined); assert.equal(r.most?.month, 9)
  // The biggest was removed: the next one is not called the biggest.
  const { store, r: again } = await of(Array.from({ length: 24 }, (_, n) => [n >> 1, 1 + n % 2, n % 2 ? 100 : 900, n % 2] as [number, number, number, number])); assert.equal(again().next?.biggest, true)
  store.saveItem('categories', { ...store.data.categories[0]!, archived: true }); r = again(); assert.deepEqual([r.next?.id, r.next?.biggest, r.top[0]?.id], [store.data.categories[1]!.id, false, store.data.categories[0]!.id])
})

test('the year opens once, in January only, and never right after the month', async () => {
  const { store } = await open(); for (const m of [3, 9]) store.save(spend(store, 50, at(2026, m)))
  const due = (now: number, shown?: { year: number }, month?: number, on = true) => dueYear(store, on, shown, month === undefined ? undefined : { month: 0, times: 1, at: month }, 'me', now)
  assert.equal(due(new Date(2026, 11, 31, 23, 59).getTime()), undefined); assert.equal(due(new Date(2027, 0, 1, 0, 0).getTime()), year(2026)); assert.equal(due(at(2027, 0, 31)), year(2026)); assert.equal(due(at(2027, 1, 1)), undefined)
  assert.equal(due(at(2027, 0, 2), { year: year(2026) }), undefined); assert.equal(due(at(2027, 0, 2), { year: year(2025) }), year(2026)); assert.equal(due(at(2027, 0, 2), undefined, undefined, false), undefined)
  assert.equal(due(at(2027, 0, 2), undefined, at(2027, 0, 2) - 60_000), undefined); assert.equal(due(at(2027, 0, 2), undefined, at(2027, 0, 2) - 3_700_000), year(2026))
  // A leap year, and the last moment of a year.
  store.save(spend(store, 7, at(2028, 1, 29))); store.save(spend(store, 9, new Date(2028, 11, 31, 23, 59, 59).getTime())); const r = yearReview(store, year(2028), 'me', addMonths(year(2029), 0)); assert.equal(r.total, 1600); assert.equal(r.day?.days.length, 31)
})
