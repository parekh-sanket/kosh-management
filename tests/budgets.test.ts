import assert from 'node:assert'
import { test } from 'node:test'
import { backupText, readBackup } from '../src/core/backup.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import * as i from '../src/core/insights.ts'
import { newID, type Budget, type Expense } from '../src/core/model.ts'
import { amountIn, budgetRange, endedAt, goodBudget, inForce, monthNumber, nextChange, withAmount } from '../src/core/plan.ts'
import { Store } from '../src/core/store.ts'

const on = (y: number, m: number, d = 15, h = 12) => new Date(y, m - 1, d, h).getTime(), month = (y: number, m: number) => y * 12 + m - 1
const now = on(2026, 12, 25)
async function open() { const store = new Store(new MemoryDisk()); await store.load(); return store }
const spend = (store: Store, rupees: number, date: number, more: Partial<Expense> = {}) => store.save({ id: newID(), paise: rupees * 100, categoryID: store.data.categories[0]!.id, person: 'me', payment: 'upi', date, note: '', ...more })
/** What the Overview would show for a month: the limit and what is left, in rupees. */
const seen = (store: Store, at: number) => { const b = i.overallBudget(store, 'me', at); return b && [b.paise / 100, i.budgetPace(store, b, at).left / 100] }
const mine = (more: Partial<Budget> = {}): Budget => ({ id: newID(), paise: 0, period: 1, person: 'me', ...more })

test('a new amount leaves the months before alone and goes on after', async () => {
  const s = await open()
  for (const m of [10, 11, 12]) spend(s, 4000, on(2026, m, 5))
  // A budget from before there were dates: it was always this amount.
  s.saveBudget(mine({ id: 'A', paise: 1000000 }))
  assert(s.planBudget(s.data.budgets[0]!, 1200000, month(2026, 12), undefined, now))
  assert.deepEqual([seen(s, on(2026, 10)), seen(s, on(2026, 11)), seen(s, now), seen(s, on(2027, 3)), seen(s, on(2030, 1))], [[10000, 6000], [10000, 6000], [12000, 8000], [12000, 12000], [12000, 12000]])
  // Changed again later: only from then on.
  assert(s.planBudget(s.data.budgets[0]!, 1500000, month(2027, 2), undefined, now))
  assert.deepEqual([seen(s, on(2026, 11))![0], seen(s, now)![0], seen(s, on(2027, 1))![0], seen(s, on(2027, 2))![0], seen(s, on(2028, 2))![0]], [10000, 12000, 12000, 15000, 15000])
  assert.deepEqual(nextChange(s.data.budgets[0]!, now), { at: on(2027, 2, 1, 0), paise: 1500000 }); assert.equal(s.data.budgets.length, 1)
})

test('only for some months, then as before', async () => {
  const s = await open(); s.saveBudget(mine({ id: 'A', paise: 1000000 })); const b = () => s.data.budgets[0]!
  assert(s.planBudget(b(), 2000000, month(2027, 1), month(2027, 2), now))
  assert.deepEqual([12, 13, 14].map(m => amountIn(b(), 2026 * 12 + m - 1) / 100), [10000, 20000, 10000])
  assert(s.planBudget(b(), 500000, month(2026, 10), month(2026, 12), now)); assert.deepEqual([9, 10, 11, 12, 13, 14].map(m => amountIn(b(), 2026 * 12 + m - 1) / 100), [10000, 5000, 5000, 10000, 20000, 10000])
  // Back to the same everywhere is as simple as it was.
  assert(s.planBudget(b(), 1000000, month(2026, 10), month(2027, 3), now)); assert.equal(b().amounts, undefined)
})

test('a new budget starts now, can end, and can go on later', async () => {
  const s = await open(); spend(s, 100, on(2026, 11)); assert(s.planBudget(mine(), 1000000, month(2026, 12), month(2027, 2), now))
  assert.equal(seen(s, on(2026, 11)), undefined); assert.equal(seen(s, on(2027, 1))![0], 10000); assert.equal(seen(s, on(2027, 2)), undefined)
  const later = on(2027, 4), b = s.data.budgets[0]!
  assert.equal(new Date(endedAt(b, later)!).getMonth(), 0); assert.equal(i.warnings(s, 'me', 80, later).length, 0); assert.equal(i.buying(s, 100, undefined, 'me', later).answer, 'noBudget')
  // The same kind again goes on in the old one. Beside one that counts, it is refused.
  assert(s.planBudget(mine(), 700000, month(2027, 4), undefined, later)); assert.equal(s.data.budgets.length, 1)
  assert.deepEqual([1, 2, 3, 4, 5].map(m => amountIn(s.data.budgets[0]!, month(2027, m)) / 100), [10000, 0, 0, 7000, 7000])
  assert(!s.planBudget(mine(), 100, month(2027, 3), undefined, later)); assert(s.problem.value)
})

test('stopping keeps the past', async () => {
  const s = await open(); spend(s, 100, on(2026, 11)); s.saveBudget(mine({ paise: 1000000 })); s.stopBudget(s.data.budgets[0]!, month(2026, 12))
  assert.equal(seen(s, now), undefined); assert.equal(seen(s, on(2026, 11))![0], 10000)
  const t = await open(); t.planBudget(mine(), 5000, month(2026, 12), undefined, now); t.stopBudget(t.data.budgets[0]!, month(2026, 12)); assert.equal(t.data.budgets.length, 0)
})

test('its own dates count from the first to the last day', async () => {
  const s = await open(), trip = mine({ period: 0, first: 20270110, last: 20270125 })
  spend(s, 1000, on(2027, 1, 9, 23)); spend(s, 2000, on(2027, 1, 10, 0)); spend(s, 3000, on(2027, 1, 25, 23)); spend(s, 4000, on(2027, 1, 26, 0))
  assert(s.planBudget(trip, 2000000, 0, undefined, now)); const at = on(2027, 1, 25, 23), b = i.overallBudget(s, 'me', at)!, pace = i.budgetPace(s, b, at)
  assert.deepEqual([pace.days, pace.spent / 100, pace.left / 100, pace.daysLeft], [16, 5000, 15000, 1])
  assert.equal(i.overallBudget(s, 'me', on(2027, 1, 9, 23)), undefined); assert.equal(i.overallBudget(s, 'me', on(2027, 1, 26, 0)), undefined)
  assert.equal(nextChange(trip, now)!.at, on(2027, 1, 10, 0)); assert.equal(endedAt(trip, on(2027, 2)), on(2027, 1, 26, 0) - 1)
  // Overlapping dates are refused, dates beside it are fine, and a monthly one comes first on Home.
  assert(!s.planBudget(mine({ period: 0, first: 20270125, last: 20270130 }), 100, 0, undefined, now)); assert(s.planBudget(mine({ period: 0, first: 20270126, last: 20270130 }), 100, 0, undefined, now))
  assert(s.planBudget(mine(), 900000, month(2027, 1), undefined, now)); assert.equal(i.overallBudget(s, 'me', at)!.period, 1); assert.equal(i.budgetsFor(s, 'me', at).length, 2)
})

test('another length keeps the old one for the months before', async () => {
  const s = await open(); spend(s, 100, on(2026, 6)); s.saveBudget(mine({ id: 'A', paise: 1000000 }))
  assert(s.planBudget({ ...s.data.budgets[0]!, period: 12 }, 9000000, month(2026, 1), undefined, now))
  assert.deepEqual(i.overallBudget(s, 'me', on(2026, 6))!.period, 1); const b = i.overallBudget(s, 'me', now)!; assert.deepEqual([b.period, b.paise, s.data.budgets.length], [12, 9000000, 2])
  // To its own dates and back.
  assert(s.planBudget({ ...s.data.budgets.find(b => b.period === 12)!, period: 0, first: 20261225, last: 20261231 }, 700000, 0, undefined, now)); assert.equal(i.overallBudget(s, 'me', now)!.period, 0)
})

test('kept in a backup, and nothing damaged gets in', async () => {
  const s = await open(); s.saveBudget(mine({ paise: 1000000 })); s.planBudget(s.data.budgets[0]!, 2000000, month(2027, 1), month(2027, 2), now); s.planBudget(mine({ period: 0, first: 20270110, last: 20270125 }), 300, 0, undefined, now)
  const back = readBackup(backupText(s)); assert.deepEqual(JSON.parse(JSON.stringify(back.lists.budgets)), JSON.parse(JSON.stringify(s.data.budgets)))
  const good = { id: 'a', paise: 5, period: 1 }
  assert(goodBudget(good)); for (const bad of [{ paise: 0 }, { period: 3 }, { period: 0 }, { period: 0, first: 20270230, last: 20270301 }, { period: 0, first: 20270110, last: 20270109 }, { amounts: [] }, { amounts: [{ from: 5, paise: 1 }, { from: 5, paise: 2 }] }, { amounts: [{ from: 5, paise: 0 }] }, { amounts: [{ from: -1, paise: 5 }] }, { amounts: 'x' }]) assert(!goodBudget({ ...good, ...bad }), JSON.stringify(bad))
})

test('any changes, against a plain list of months', () => {
  let seed = 7; const random = (n: number) => { seed = seed * 48271 % 2147483647; return seed % n }
  for (let round = 0; round < 3000; round++) {
    const base = 24300, always = random(2) === 0, plain = Array<number>(40).fill(always ? 700 : 0)
    let b: Budget | undefined = always ? { id: 'x', paise: 700, period: 1 } : undefined
    for (let n = 0; n < 6; n++) {
      const from = random(30), until = random(2) ? from + 1 + random(8) : undefined, paise = random(4) * 100
      b = withAmount(b ?? { id: 'x', paise, period: 1 }, !b, base + from, until === undefined ? undefined : base + until, paise)
      for (let m = from; m < Math.min(until ?? 40, 40); m++) plain[m] = paise
      assert.deepEqual(plain.map((_, m) => b ? amountIn(b, base + m) : 0), plain); if (b) assert(goodBudget(b))
      if (!b) assert(plain.every(p => !p))
    }
  }
  assert.equal(monthNumber(now), month(2026, 12)); assert(inForce({ id: 'x', paise: 1, period: 12 }, now)); assert.equal(budgetRange({ id: 'x', paise: 1, period: 12 }, now).from, on(2026, 1, 1, 0))
})
