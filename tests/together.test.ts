import assert from 'node:assert'
import { test } from 'node:test'
import { demoData } from '../src/demo.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import { cardBudget, overallBudget, spentOf, togetherID } from '../src/core/insights.ts'
import { Store } from '../src/core/store.ts'

// Without a budget for all, everyone's own are added up. Never half of them, and never saved.
const now = new Date(2026, 11, 20, 12).getTime(), made = async () => { const s = new Store(new MemoryDisk()), d = demoData(3, now); await s.load(); await s.restore({ ...d, lists: { ...d.lists, budgets: [] } }); return s }
const set = (s: Store, paise: number, person?: string, categoryID?: string, period: 1 | 6 = 1) => s.saveBudget({ id: `${person}-${categoryID}-${period}`, period, paise, ...(person ? { person } : {}), ...(categoryID ? { categoryID } : {}) })
const everyone = ['me', 'home', 'wife', 'grandmother']

test('added up only when everyone has a monthly one', async () => {
  const s = await made()
  assert.equal(overallBudget(s, undefined, now), undefined)
  everyone.forEach((p, i) => { assert.equal(overallBudget(s, undefined, now), undefined); set(s, (i + 1) * 100_000, p) })
  const sum = overallBudget(s, undefined, now)!
  assert.equal(sum.id, togetherID); assert.equal(sum.paise, 1_000_000)
  let every = 0; s.table.each({}, r => { const d = new Date(r.date); if (d.getMonth() === 11 && d.getFullYear() === 2026) every += r.paise })
  // As much as every single expense of the month.
  assert.equal(spentOf(s, sum, now), every)
  assert.equal(overallBudget(s, 'me', now)!.paise, 100_000)
  assert.ok(!s.data.budgets.some(b => b.id === togetherID))
})
test('one for all comes first, and one for six months does not count', async () => {
  const s = await made(); for (const p of everyone.slice(1)) set(s, 100_000, p)
  set(s, 900_000, 'me', undefined, 6); assert.equal(overallBudget(s, undefined, now), undefined)
  set(s, 100_000, 'me'); assert.equal(overallBudget(s, undefined, now)!.paise, 400_000)
  set(s, 250_000); assert.equal(overallBudget(s, undefined, now)!.paise, 250_000)
})
test('a category counts only the people who have it', async () => {
  const s = await made(), fuel = s.data.categories.find(c => c.name === 'Fuel')!
  set(s, 50_000, 'me', fuel.id); assert.equal(cardBudget(s, fuel.id, undefined, now), undefined)
  set(s, 70_000, 'home', fuel.id); assert.equal(cardBudget(s, fuel.id, undefined, now)!.budget.paise, 120_000); assert.equal(cardBudget(s, fuel.id, 'me', now)!.budget.paise, 50_000)
})
test("everyone's categories, each once", async () => {
  const s = await made(), all = s.categoriesFor(undefined).map(c => c.id); assert.equal(new Set(all).size, all.length)
  for (const p of everyone) for (const c of s.categoriesFor(p)) assert.ok(all.includes(c.id))
  assert.ok(s.oftenUsed(3, undefined, now).length === 3)
})
