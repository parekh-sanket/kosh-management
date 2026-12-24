import assert from 'node:assert'
import { test } from 'node:test'
import { MemoryDisk, type Change } from '../src/core/disk.ts'
import { newID, type Expense } from '../src/core/model.ts'
import { Store } from '../src/core/store.ts'
import { MemoryCloud, newState, sync, type SyncState, type Prefs } from '../src/core/sync.ts'
import { FirestoreCloud } from '../src/online/cloud.ts'
import { readBackup, backupText } from '../src/core/backup.ts'
import { fakeFirestore } from './server.ts'
import { layoutText, readLayout } from '../src/ui/sections.ts'
const w = (ms = 3) => new Promise(ok => setTimeout(ok, ms))
async function phone(cloud: any, prefs?: Prefs, disk = new MemoryDisk()) {
  const store = new Store(disk); await store.load()
  const p: any = { store, disk, state: newState('u', 'u'), sync: async () => { const s = structuredClone(p.state); try { await sync(store, cloud, s, async () => { p.state = structuredClone(s) }, prefs) } finally { await store.settled() } await w() } }
  return p as { store: Store; disk: MemoryDisk; state: SyncState; sync: () => Promise<void> }
}
const spend = (s: Store, r: number, more: Partial<Expense> = {}): Expense => ({ id: newID(), paise: r * 100, categoryID: s.categoriesFor('me')[0]!.id, person: 'me', payment: 'upi', date: Date.now(), note: '', ...more })

test('S3 receive cannot be stored: remote edit and delete are undone online', async () => {
  const c = new MemoryCloud(), a = await phone(c), e = spend(a.store, 100), f = spend(a.store, 50); a.store.save(e); a.store.save(f); await a.sync()
  const b = await phone(c); await b.sync()
  await w(); a.store.save({ ...e, paise: 99900 }); a.store.delete(a.store.table.get(f.id)!); await a.sync()
  b.disk.broken = true; await assert.rejects(b.sync()); b.disk.broken = false
  
  await b.sync(); await a.sync()
  
  assert.equal(a.store.spentOn({}), 99900)
})
test('S4 second window whose reload is late pushes old version', async () => {
  const c = new MemoryCloud(), a = await phone(c), e = spend(a.store, 100); a.store.save(e); await a.sync()
  const t1 = await phone(c); await t1.sync()
  const t2store = new Store(t1.disk); await t2store.load()   // second window on the same storage
  await w(); a.store.save({ ...e, paise: 77700 }); await a.sync()
  await t1.sync()
  const s = structuredClone(t1.state); await sync(t2store, c, s, async () => { t1.state = structuredClone(s) }) // reload() not finished yet
  await a.sync(); assert.equal(a.store.spentOn({}), 77700)
})
class Slow extends MemoryDisk { slow = 0; override async load() { const v = await super.load(); if (this.slow) await w(this.slow); return v } }
test('reload() while saving in this window', async () => {
  const d = new Slow(), x = new Store(d); await x.load(); d.slow = 20
  const r = x.reload(); await w(5); x.save(spend(x, 5)); x.saveBudget({ id: newID(), paise: 1000, period: 1 }); await r; await x.settled()
  
  x.saveItem('people', { id: newID(), name: 'Papa', archived: false }); await x.settled(); 
  assert.equal(d.saved!.lists.budgets.length, 1)
})
test('one failed write, next queued ones go on', async () => {
  class Once extends MemoryDisk { fail = 0; override async save(c: Change) { if (this.fail-- > 0) throw new Error('x'); return super.save(c) } }
  const d = new Once(), x = new Store(d); await x.load(); d.fail = 1
  x.save(spend(x, 5)); x.save(spend(x, 7)); await x.settled(); await w()
  assert.equal(x.table.size, d.saved!.rows.length)
})
test('push over a newer change that arrived between pull and push', async () => {
  const c = new MemoryCloud(), a = await phone(c), e = spend(a.store, 1); a.store.save(e); await a.sync(); const b = await phone(c); await b.sync(); await a.sync()
  a.store.save({ ...e, paise: 11100 }); await w(); b.store.save({ ...e, paise: 22200 })   // B is newest
  const push = c.push.bind(c); let once = true
  c.push = async d => { if (once) { once = false; await b.sync() } return push(d) }
  await a.sync(); await b.sync(); await a.sync(); await b.sync(); assert.equal(b.store.spentOn({}), a.store.spentOn({})); assert.equal(b.store.spentOn({}), 22200)
})
test('names removed on a new phone before signing in', async () => {
  const c = new MemoryCloud(), a = await phone(c); a.store.save(spend(a.store, 1, { person: 'wife' })); await a.sync(); await w()
  const b = await phone(c); b.store.removeItem('people', b.store.item('people', 'wife')!); b.store.removeItem('payments', b.store.item('payments', 'cash')!); await b.sync(); await a.sync()
  
  assert.equal(a.store.active('people').length, 3); assert.equal(a.store.active('payments').length, 2)
})
test('two phones sign in to an empty account at the same moment', async () => {
  const c = new MemoryCloud(), a = await phone(c), b = await phone(c), push = c.push.bind(c); let once = true
  c.push = async d => { if (once) { once = false; await b.sync() } return push(d) }
  await a.sync(); await b.sync(); await a.sync(); assert.equal(a.store.data.categories.length, 10)
})
test('new phone when the first upload stopped after the orders', async () => {
  const c = new MemoryCloud(), a = await phone(c); c.left = 2; await a.sync().catch(() => {}); c.left = Infinity
  const b = await phone(c); await b.sync(); assert.equal(b.store.data.categories.length, 10)
})
test('deleting later than a change made with a clock that was ahead', async () => {
  const c = new MemoryCloud(), a = await phone(c), real = Date.now, e = spend(a.store, 1); Date.now = () => real() + 9e10; a.store.save(e); Date.now = real; await a.sync(); const b = await phone(c); await b.sync()
  await w(); b.store.delete(b.store.table.get(e.id)!); await a.sync(); await b.sync(); await a.sync(); assert.equal(a.store.table.size, 0)
})
const setting = (has: Record<string, string>, read: (n: string, t: string) => string): Prefs & { has: typeof has } => ({ has, read: () => ({ ...has }), write: (n, t) => { if (n in has) has[n] = read(n, t) } })
test('settings: another version', async () => {
  const c = new MemoryCloud(), oldRead = (n: string, t: string) => n === 'look' ? (['"Dark"', '"Light"'].includes(t) ? t : '"Dark"') : JSON.stringify(layoutText(readLayout(JSON.parse(t))))
  const usual = layoutText(readLayout('')), more = (t: string) => t.includes('goals') ? t : t + ',goals'
  const old = setting({ look: '"Light"', sections: JSON.stringify(usual) }, oldRead), neu = setting({ look: '"Sepia"', sections: JSON.stringify(more(usual)) }, (n, t) => n === 'look' ? t : JSON.stringify(more(JSON.parse(t))))
  const a = await phone(c, neu), b = await phone(c, old); await a.sync(); await b.sync(); await a.sync(); 
  const n: number[] = []; for (let i = 0; i < 6; i++) { const w0 = c.writes; await b.sync(); await a.sync(); n.push(c.writes - w0) } 
  assert.equal(neu.has.look, '"Sepia"'); assert.equal(n.at(-1), 0)
})
test('settings: both phones were signed in before the update', async () => {
  const c = new MemoryCloud(), a0 = await phone(c); await a0.sync(); const b0 = await phone(c); await b0.sync(); await a0.sync()
  const id = (_: string, t: string) => t, pa = setting({ look: '"Light"' }, id), pb = setting({ look: '"Dark"' }, id)
  const go = async (p: any, pr: Prefs) => sync(p.store, c, p.state, async () => {}, pr)
  await go(a0, pa); await go(b0, pb); await go(a0, pa); assert.equal(pa.has.look, '"Light"')
})
test('a kind this version does not know', async () => {
  const c = new MemoryCloud(), a = await phone(c); await a.sync(); await c.push([{ key: 'goals.X', version: 5, gone: false, made: 1, data: '{"id":"X"}' }]); a.store.save(spend(a.store, 3))
  await a.sync()
})
test('one damaged expense online', async () => {
  const c = new MemoryCloud(), a = await phone(c); a.store.save(spend(a.store, 3)); await a.sync(); const e = spend(a.store, 9)
  await c.push([{ key: 'expenses.' + e.id, version: 5, gone: false, made: 1, data: JSON.stringify({ ...e, paise: '900' }) }]); await a.sync(); assert.equal(typeof a.store.spentOn({}), 'number')
})
for (const [name, make] of Object.entries({
  'note over 100,000': (s: Store) => { s.save(spend(s, 2, { note: 'x'.repeat(100_001) })) },
})) test('blocked by one: ' + name, async () => {
  const f = await fakeFirestore(), c = new FirestoreCloud('p', 'ann', async () => 'token-ann', f.address), a = await phone(c)
  for (let i = 0; i < 30; i++) a.store.save(spend(a.store, 1 + i)); make(a.store)
  try { for (let i = 0; i < 3; i++) await a.sync().catch(() => {}); const n = [...f.docs.keys()].filter(k => k.includes('expenses')).length; assert(n >= 30) } finally { f.close() }
})
test('backup with odd times', async () => {
  const a = await phone(new MemoryCloud()); a.store.save(spend(a.store, 1)); const box = JSON.parse(backupText(a.store)), id = box.expenses[0].id
  for (const t of [[1.5, 2.5], [-5, -5], [1, 1e300]]) { box.times.expenses[id] = t; readBackup(JSON.stringify(box)); }
  const c = new MemoryCloud(); const s = new Store(new MemoryDisk()); await s.load(); box.times.expenses[id] = [-5, -5]; await s.restore(readBackup(JSON.stringify(box))); await sync(s, c, newState('u', 'u'), async () => {}); 
  assert.equal([...c.docs.values()].filter(d => d.key.startsWith('exp')).length, 1)
  for (const k of ['people', 'payments', 'categories']) assert((readBackup(JSON.stringify({ ...box, [k]: box[k].map((i: any) => ({ ...i, archived: true })) })).lists as any)[k].some((i: any) => !i.archived))
  assert.throws(() => readBackup(JSON.stringify({ ...box, categories: box.categories.map((c: any, i: number) => i ? c : { ...c, id: '\ud800' }) })))
})
test('restoring a backup also changes the other phone back', async () => {
  const c = new MemoryCloud(), a = await phone(c), e = spend(a.store, 1), f = spend(a.store, 2); a.store.save(e); a.store.save(f); await a.sync(); const b = await phone(c); await b.sync()
  const kept = backupText(a.store); await w(); a.store.save({ ...e, paise: 900 }); a.store.delete(a.store.table.get(f.id)!); a.store.save(spend(a.store, 50)); await a.sync(); await b.sync(); assert.equal(b.store.spentOn({}), 5900)
  await w(); await a.store.restore(readBackup(kept)); await a.sync(); await b.sync(); await a.sync(); assert.equal(a.store.spentOn({}), 300); assert.equal(b.store.spentOn({}), 300)
})
