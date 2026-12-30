import assert from 'node:assert'
import { test } from 'node:test'
import { backupText, readBackup } from '../src/core/backup.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import { newID, type Expense } from '../src/core/model.ts'
import { inForce } from '../src/core/plan.ts'
import { Store } from '../src/core/store.ts'
import { MemoryCloud, newState, sync, waiting, type SyncState } from '../src/core/sync.ts'

const tick = () => new Promise(ok => setTimeout(ok, 2))
interface Phone { store: Store; disk: MemoryDisk; state: SyncState; sync: () => Promise<void> }
async function phone(cloud: MemoryCloud): Promise<Phone> {
  const disk = new MemoryDisk(), store = new Store(disk); await store.load()
  // The state goes through text, as on the real phone, so nothing lives only in memory.
  const p: Phone = { store, disk, state: newState('u', 'u@example.com'), sync: async () => { const state = structuredClone(p.state); try { await sync(store, cloud, state, async () => { p.state = structuredClone(state) }) } finally { await store.settled() }; await tick() } }
  return p
}
const spend = (s: Store, rupees: number, more: Partial<Expense> = {}): Expense => ({ id: newID(), paise: rupees * 100, categoryID: s.categoriesFor('me')[0]!.id, person: 'me', payment: 'upi', date: Date.now(), note: '', ...more })
const cat = (s: Store, name: string) => s.data.categories.find(c => c.name === name)!
/** Everything both phones show, without the order of budgets. */
const shown = (s: Store) => { const sorted = <T extends { id: string }>(a: readonly T[]) => [...a].sort((x, y) => x.id < y.id ? -1 : 1); return JSON.parse(JSON.stringify({ people: s.data.people, payments: s.data.payments, categories: s.data.categories, orders: Object.entries(s.data.orders).sort(), budgets: sorted(s.data.budgets), rows: sorted(s.table.all) })) }
async function equal(...all: Phone[]) {
  for (const p of all) {
    assert.deepStrictEqual(shown(p.store), shown(all[0]!.store))
    const { items, orders } = waiting(p.store, p.state); assert.deepStrictEqual([items, orders], [[], []])
    // What is stored is what is shown, and everything points at something that exists.
    const again = new Store(Object.assign(new MemoryDisk(), { saved: structuredClone(p.disk.saved) })); await again.load(); assert.deepStrictEqual(shown(again), shown(p.store))
    for (const r of p.store.table.all) assert(p.store.item('categories', r.categoryID) && p.store.item('people', r.person) && p.store.item('payments', r.payment))
    assert(p.store.active('people').length && p.store.active('payments').length && p.store.active('categories').length)
  }
}

test('a new phone gets everything, and changes go both ways', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud)
  const e = spend(a.store, 250, { note: 'Chai' }), f = spend(a.store, 90); a.store.save(e); a.store.save(f)
  a.store.saveBudget({ id: newID(), paise: 500000, period: 1, person: 'me' }); a.store.arrange('me', [...a.store.categoriesFor('me')].reverse()); a.store.removeItem('categories', cat(a.store, 'Fun'))
  await a.sync()
  const b = await phone(cloud); await b.sync(); await equal(a, b)
  assert(!cat(b.store, 'Fun')); assert.equal(b.store.data.categories.length, 9)
  await tick(); b.store.delete(b.store.table.get(f.id)!); b.store.save({ ...e, paise: 30000 }); await b.sync(); await a.sync(); await equal(a, b)
  assert.equal(a.store.spentOn({}), 30000)
  a.store.undo.value = { kind: 'deleted', expense: f }; a.store.performUndo(); await a.sync(); await b.sync(); await equal(a, b); assert.equal(b.store.spentOn({}), 39000)
})
test('nothing new costs almost nothing', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud); a.store.save(spend(a.store, 1)); await a.sync(); await a.sync()
  const { reads, writes } = cloud; await a.sync(); assert.equal(cloud.writes, writes); assert(cloud.reads - reads <= 1)
  a.store.save(spend(a.store, 2)); await a.sync(); assert.equal(cloud.writes, writes + 1)
})
test('both changed the same one without internet: the newest stays', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), e = spend(a.store, 100); a.store.save(e); await a.sync()
  const b = await phone(cloud); await b.sync()
  a.store.save({ ...e, paise: 11100 }); await tick(); b.store.save({ ...e, paise: 22200 })
  await b.sync(); await a.sync(); await b.sync(); await equal(a, b); assert.equal(a.store.spentOn({}), 22200)
  // The older change arrives last, and still loses.
  a.store.save({ ...e, paise: 33300 }); await tick(); b.store.save({ ...e, paise: 44400 })
  await a.sync(); await b.sync(); await a.sync(); await equal(a, b); assert.equal(a.store.spentOn({}), 44400)
  // Deleted on one, changed later on the other.
  a.store.delete(e); await tick(); b.store.save({ ...e, paise: 55500 }); await a.sync(); await b.sync(); await a.sync(); await equal(a, b); assert.equal(a.store.spentOn({}), 55500)
  b.store.save({ ...e, paise: 1 }); await tick(); a.store.delete(e); await b.sync(); await a.sync(); await b.sync(); await equal(a, b); assert.equal(a.store.spentOn({}), 0)
})
test('a category deleted on one phone and used on the other keeps its name', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud); a.store.save(spend(a.store, 5)); await a.sync(); const b = await phone(cloud); await b.sync()
  a.store.removeItem('categories', cat(a.store, 'Bills')); const bills = cat(b.store, 'Bills'); b.store.save(spend(b.store, 900, { categoryID: bills.id }))
  await a.sync(); await b.sync(); await a.sync(); await b.sync(); await equal(a, b); assert.equal(a.store.name('categories', bills.id), 'Bills')
  a.store.removeItem('categories', cat(a.store, 'Fuel')); const fuel = cat(b.store, 'Fuel'); b.store.save(spend(b.store, 70, { categoryID: fuel.id }))
  await b.sync(); await a.sync(); await b.sync(); await a.sync(); await equal(a, b); assert.equal(a.store.name('categories', fuel.id), 'Fuel')
})
test('two phones that were both used before signing in become one', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), b = await phone(cloud)
  a.store.save(spend(a.store, 100, { categoryID: cat(a.store, 'Food').id })); b.store.save(spend(b.store, 200, { categoryID: cat(b.store, 'Food').id })); b.store.saveItem('categories', { id: newID(), name: 'Gym', icon: 'bag', archived: false, people: [] })
  await a.sync(); await b.sync(); await a.sync(); await equal(a, b)
  assert.equal(a.store.data.categories.length, 11); assert.equal(a.store.spentOn({ categoryID: cat(a.store, 'Food').id }), 30000)
})
test('settings follow to another phone', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), b = await phone(cloud), look = (text: string) => { const has: Record<string, string> = { perRow: text, notes: '5' }; return { has, read: () => ({ ...has }), write: (n: string, t: string) => { has[n] = t } } }, one = look('4'), two = look('2')
  const go = async (p: Phone, l: ReturnType<typeof look>) => sync(p.store, cloud, p.state, async () => {}, l)
  await go(a, one); await go(b, two); assert.equal(two.has.perRow, '4')
  two.has.perRow = '3'; await go(b, two); await go(a, one); assert.equal(one.has.perRow, '3')
  // Both changed something else.
  one.has.perRow = '2'; two.has.notes = '8'; await go(a, one); await go(b, two); await go(a, one); assert.deepStrictEqual(one.has, two.has); assert.deepStrictEqual(one.has, { perRow: '2', notes: '8' })
})
test('internet lost halfway goes on from there', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), saved = readBackup(backupText(a.store))
  for (let i = 0; i < 1500; i++) saved.rows.push({ ...spend(a.store, i + 1), made: 5, changed: 5, date: Date.now() - i * 4e6 })
  await a.store.restore(saved); cloud.left = 5; await assert.rejects(a.sync())
  const sent = cloud.writes; assert(sent > 400 && sent < 1500); cloud.left = Infinity; await a.sync(); assert(cloud.writes < 1700)
  const b = await phone(cloud); cloud.left = 2; await assert.rejects(b.sync()); assert.equal(b.store.table.size, 0); cloud.left = Infinity; await b.sync(); await equal(a, b); assert.equal(b.store.table.size, 1500)
})
test('years to fetch: a lost connection goes on from there, and nothing new writes nothing', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), saved = readBackup(backupText(a.store)), rows = Array.from({ length: 6000 }, (_, i) => ({ ...spend(a.store, 1 + i % 900, { date: Date.now() - i * 7_000_000, note: `n${i}` }), made: 1, changed: 1 }))
  await a.store.restore({ ...saved, rows }); await a.sync(); await a.sync()
  const b = await phone(cloud), all = cloud.docs.size; cloud.reads = 0
  // Lost five times. In between something changes there, something is deleted, and something is added here.
  for (let n = 0; n < 5; n++) {
    cloud.left = 3; await assert.rejects(b.sync()); assert.equal(b.store.table.size, n > 2 ? 1 : 0); cloud.left = Infinity
    if (n === 1) { await tick(); a.store.save({ ...rows[0]!, paise: 77 }); a.store.delete(a.store.table.get(rows[5000]!.id)!); await a.sync() }
    if (n === 2) b.store.save(spend(b.store, 5, { note: 'here' }))
  }
  await b.sync(); await a.sync(); await b.sync(); await equal(a, b)
  assert.equal(b.store.table.size, 6000); assert.equal(b.store.table.get(rows[0]!.id)!.paise, 77); assert(cloud.reads < all + 400, `${cloud.reads} read, ${all} there`)
  let writes = 0; const state = structuredClone(b.state); await sync(b.store, cloud, state, async () => { writes++ }); assert.equal(writes, 0)
  // Another account never gets what was fetched for this one.
  const c = await phone(cloud); cloud.left = 3; await assert.rejects(c.sync()); cloud.left = Infinity
  const other = new MemoryCloud(); await sync(c.store, other, newState('v', 'v@example.com'), async () => {}); assert.equal(c.store.table.size, 0)
})

test('a backup that is restored replaces the copy online too', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), e = spend(a.store, 100); a.store.save(e); await a.sync(); const file = backupText(a.store); await tick()
  const late = spend(a.store, 999); a.store.save(late); a.store.save({ ...e, paise: 500 }); await a.sync(); const b = await phone(cloud); await b.sync()
  await a.store.restore(readBackup(file)); await a.sync(); await b.sync(); await equal(a, b); assert.equal(b.store.spentOn({}), 10000)
})
test('a phone that lost its data gets it back and deletes nothing online', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud); for (let i = 1; i < 20; i++) a.store.save(spend(a.store, i)); await a.sync(); const was = a.store.spentOn({})
  const b = await phone(cloud); b.state = a.state; await b.sync(); assert.equal(b.store.spentOn({}), was); await a.sync(); assert.equal(a.store.spentOn({}), was); await equal(a, b)
  const c = await phone(cloud); await c.sync(); c.state = newState('u', ''); await c.sync(); await equal(a, c)
})
test('a change while it is copying is not lost', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), e = spend(a.store, 10); a.store.save(e)
  const push = cloud.push.bind(cloud); let once = true
  cloud.push = async docs => { if (once && docs.some(d => d.key.includes(e.id))) { once = false; await tick(); a.store.save({ ...e, paise: 7700 }) } return push(docs) }
  await a.sync(); await a.sync(); const b = await phone(cloud); await b.sync(); await equal(a, b); assert.equal(b.store.spentOn({}), 7700)
})
test('three phones doing anything at any time end up the same', async () => {
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 12); seed++) {
    let n = seed * 7919; const random = (max: number) => (n = (n * 48271) % 2147483647) % max, one = <T>(all: readonly T[]) => all[random(all.length)]!
    const cloud = new MemoryCloud(), all = [await phone(cloud), await phone(cloud), await phone(cloud)]
    all[0]!.store.save(spend(all[0]!.store, 1)); await all[0]!.sync()
    for (let i = 0; i < 160; i++) {
      const p = one(all), s = p.store, rows = s.table.all, person = one(s.active('people')).id, own = s.categoriesFor(person)
      switch (random(13)) {
        case 0: case 1: case 2: if (own.length) s.save(spend(s, 1 + random(500), { person, categoryID: one(own).id, payment: one(s.active('payments')).id, date: Date.now() - random(90) * 864e5 })); break
        case 3: if (rows.length) s.save({ ...one(rows), paise: 100 + random(9000) }); break
        case 4: if (rows.length) s.delete(one(rows)); break
        case 5: s.performUndo(); break
        case 6: s.saveItem(one(['categories', 'people', 'payments'] as const), { id: newID(), name: 'N' + random(8), icon: 'bag', archived: false, people: [] } as never); break
        case 7: { const kind = one(['categories', 'people', 'payments'] as const); s.removeItem(kind, one(s.active(kind))); break }
        case 8: s.saveBudget({ id: newID(), paise: 100 + random(9999), period: 1, ...(random(3) ? {} : { day: 2 + random(30) }), ...(random(2) ? { person } : {}), ...(random(2) && own.length ? { categoryID: one(own).id } : {}) }); break
        case 9: if (s.data.budgets.length && random(3)) { const b = one(s.data.budgets), from = 24300 + random(20); s.planBudget(b.period === 1 && !random(3) ? { ...b, day: 1 + random(31) } : b, 100 + random(9999), from, random(2) ? from + b.period + random(5) : undefined) } else if (random(2)) s.planBudget({ id: newID(), paise: 0, period: 0, first: 20270101 + random(14), last: 20270115 + random(14), person }, 500, 0, undefined); break
        case 12: if (s.data.budgets.length) s.deleteBudget(one(s.data.budgets)); break
        case 10: s.arrange(person, [...own].sort(() => random(3) - 1)); break
        case 11: s.reorder('categories', [...s.active('categories')].reverse())
      }
      s.problem.value = undefined
      if (!random(4)) { if (!random(4)) cloud.left = 1 + random(3); await p.sync().catch(() => {}); cloud.left = Infinity }
    }
    for (let i = 0; i < 4; i++) for (const p of all) await p.sync()
    await equal(...all).catch(e => { e.message = `seed ${seed}: ${e.message}`; throw e })
  }
})

test('a new phone that changed something before signing in leaves the names of the others alone', async () => {
  for (const first of ['budget', 'order', 'category'] as const) {
    const cloud = new MemoryCloud(), a = await phone(cloud), s = a.store
    s.saveItem('people', { ...s.item('people', 'wife')!, name: 'Priya' }); s.saveItem('categories', { ...cat(s, 'Food'), name: 'Eating out' }); s.removeItem('categories', cat(s, 'Fun')); s.removeItem('people', s.item('people', 'home')!); await a.sync(); await tick()
    const b = await phone(cloud)
    if (first === 'budget') b.store.saveBudget({ id: newID(), paise: 100_000, period: 1 })
    if (first === 'order') b.store.arrange('me', [...b.store.categoriesFor('me')].reverse())
    if (first === 'category') b.store.saveItem('categories', { id: newID(), name: 'Gym', icon: 'bag', archived: false, people: [] })
    await b.sync(); await a.sync(); await b.sync(); await equal(a, b)
    for (const p of [a, b]) { assert.equal(p.store.name('people', 'wife'), 'Priya', first); assert(!cat(p.store, 'Fun') && !cat(p.store, 'Food') && cat(p.store, 'Eating out'), first); assert(!p.store.active('people').some(p => p.id === 'home'), first) }
    if (first === 'category') assert(cat(a.store, 'Gym'))
  }
})
test('a hidden category that is added again on another phone is shown again', async () => {
  const cloud = new MemoryCloud(), a = await phone(cloud), gym = { id: newID(), name: 'Gym', icon: 'bag', archived: false, people: [] }
  a.store.saveItem('categories', gym); a.store.save(spend(a.store, 1, { categoryID: gym.id })); a.store.removeItem('categories', gym); await a.sync(); await tick()
  const b = await phone(cloud), again = { ...gym, id: newID() }; b.store.saveItem('categories', again); b.store.save(spend(b.store, 2, { categoryID: again.id })); await b.sync(); await a.sync(); await b.sync(); await equal(a, b)
  for (const p of [a, b]) { const all = p.store.data.categories.filter(c => c.name === 'Gym'); assert.equal(all.length, 1); assert(!all[0]!.archived); assert.equal(p.store.spentOn({ categoryID: all[0]!.id }), 300) }
})

test('the app is deleted and added again: everything comes back, whatever was done before signing in', async () => {
  const month = (by: number) => new Date(new Date().getFullYear(), new Date().getMonth() + by, 10).getTime()
  for (const before of ['nothing', 'expense', 'budget', 'both', 'cash'] as const) {
    const cloud = new MemoryCloud(), a = await phone(cloud), s = a.store
    // Removed before the first copy, so online nobody ever heard of them.
    s.removeItem('payments', s.item('payments', 'cash')!); s.removeItem('categories', cat(s, 'Health')); s.removeItem('people', s.item('people', 'home')!); s.saveItem('categories', { ...cat(s, 'Food'), name: 'Khana' }); s.saveItem('people', { ...s.item('people', 'wife')!, name: 'Priya' })
    for (let i = 0; i < 700; i++) s.save(spend(s, 1 + i % 9, { date: month(-(i % 14)), note: 'n' + i })); s.saveBudget({ id: newID(), paise: 25_000_00, period: 1, person: 'me' }); await a.sync(); const right = shown(s), old = new Map(s.table.all.map(r => [r.id, r.paise]))
    // The old phone is gone. This one knows nothing.
    const b = await phone(cloud), n = b.store
    if (before === 'expense' || before === 'both') n.save(spend(n, 77)); if (before === 'cash') n.save(spend(n, 77, { payment: 'cash' })); if (before === 'budget' || before === 'both') n.saveBudget({ id: newID(), paise: 9_000_00, period: 1, person: 'me' })
    await b.sync(); await b.sync(); await equal(b)
    for (const [id, paise] of old) assert.equal(n.table.get(id)?.paise, paise, before); assert.equal(n.table.size, 700 + (['nothing', 'budget'].includes(before) ? 0 : 1), before)
    if (before === 'nothing') assert.deepStrictEqual(shown(n), right)
    assert.equal(!!n.item('payments', 'cash'), before === 'cash', before); assert(!cat(n, 'Health') && !n.item('people', 'home') && cat(n, 'Khana') && !cat(n, 'Food') && n.name('people', 'wife') === 'Priya', before)
    assert.equal(n.data.budgets.length, 1, before); const limit = (by: number) => inForce(n.data.budgets[0]!, month(by))?.paise; assert.equal(limit(-1), 25_000_00, before); assert.equal(limit(0), before === 'budget' || before === 'both' ? 9_000_00 : 25_000_00, before)
    // And once more on a third one.
    const c = await phone(cloud); await c.sync(); await equal(b, c)
  }
})
