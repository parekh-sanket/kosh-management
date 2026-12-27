import assert from 'node:assert'
import { test } from 'node:test'
import { PhoneDisk } from '../src/core/disk.ts'
import { freshLists, newID } from '../src/core/model.ts'
import { Store } from '../src/core/store.ts'

// An iPhone whose storage sometimes does not answer. A small imitation of it, in which opening and writing can be late (ms) or never (-1).

interface Asked { result?: unknown; onsuccess?: (e: unknown) => void }
function imitation() {
  const data: Record<string, Map<unknown, any>> = { lists: new Map(), months: new Map(), backups: new Map(), deletions: new Map(), log: new Map() }
  const late = { open: (_n: number) => 0, tx: (_write: boolean, _stores: string[], _connection: number) => 0 }
  let opens = 0, auto = 0
  const connect = (n: number) => ({
    close() {}, transaction(names: string | string[], mode = 'readonly') {
      const stores = [names].flat(), jobs: [Asked, () => unknown][] = [], undo: (() => void)[] = []
      let over = false
      const tx: any = { error: null, abort() { if (over) throw new Error('over'); over = true; for (const u of undo.reverse()) u(); tx.onabort?.() }, objectStore(name: string) {
        const all = data[name]!, ask = (f: () => unknown) => { const r: Asked = {}; jobs.push([r, f]); return r }
        const change = (f: () => unknown) => ask(() => { const was = new Map(all); undo.push(() => { all.clear(); for (const [k, v] of was) all.set(k, v) }); return f() })
        return { get: (k: unknown) => ask(() => structuredClone(all.get(k))), getAll: () => ask(() => structuredClone([...all.values()])), getAllKeys: () => ask(() => [...all.keys()]), clear: () => change(() => { all.clear() }), delete: (k: unknown) => change(() => { all.delete(k) }),
          put: (v: any, k?: unknown) => { const copy = structuredClone(v); return change(() => { all.set(k ?? copy.id, copy) }) }, add: (v: unknown) => change(() => { all.set(++auto, v); return auto }) }
      } }
      const wait = late.tx(mode === 'readwrite', stores, n)
      if (wait >= 0) setTimeout(async () => { while (jobs.length && !over) { const [r, f] = jobs.shift()!; r.result = f(); r.onsuccess?.({ target: r }); await new Promise(ok => setImmediate(ok)) } if (!over) { over = true; tx.oncomplete?.() } }, wait)
      return tx
    },
  })
  ;(globalThis as any).indexedDB = { open() { const r: Asked = {}, n = ++opens, wait = late.open(n); if (wait >= 0) setTimeout(() => { r.result = connect(n); r.onsuccess?.({ target: r }) }, wait); return r } }
  return { data, late, stored: () => [...data.months!.values()].flat().map(r => r.paise / 100).sort((a, b) => a - b) }
}
const spend = (rupees: number) => ({ id: newID(), paise: rupees * 100, categoryID: 'c', person: 'me', payment: 'upi', date: Date.now(), note: '' })
const shown = (s: Store) => s.table.all.map(r => r.paise / 100).sort((a, b) => a - b)
const used = (phone: ReturnType<typeof imitation>) => phone.data.lists!.set('now', { lists: freshLists(), times: {} })

test('opened late: what is saved afterwards is really stored', async () => {
  const phone = imitation(); used(phone)
  // The first one answers after a second was asked for, and that one never does.
  phone.late.open = n => n === 1 ? 1_300 : -1
  const s = new Store(new PhoneDisk('late')); await s.load(); assert(s.isOpen)
  s.save(spend(10)); s.save(spend(20)); await s.settled(); assert.deepEqual(phone.stored(), [10, 20]); assert.equal(s.problem.value, undefined)
})
test('one time not writing: tried again, once each', async () => {
  const phone = imitation(); used(phone); const s = new Store(new PhoneDisk('write')); await s.load()
  let n = 0; phone.late.tx = (write, stores) => write && stores.includes('months') && n++ === 0 ? -1 : 0
  for (const r of [10, 20, 30]) s.save(spend(r))
  await s.settled(); assert.deepEqual(phone.stored(), [10, 20, 30]); assert.deepEqual(shown(s), [10, 20, 30]); assert.equal(s.problem.value, undefined)
})
test('never writing: it says so, and shows only what is stored', async () => {
  const phone = imitation(); used(phone); const s = new Store(new PhoneDisk('never')); await s.load(); s.save(spend(5)); await s.settled()
  phone.late.tx = write => write ? -1 : 0; s.save(spend(10)); await s.settled()
  assert.match(s.problem.value ?? '', /Not saved/); assert.deepEqual(phone.stored(), [5]); assert.deepEqual(shown(s), [5])
  // And it works again as soon as the phone does.
  phone.late.tx = () => 0; s.save(spend(7)); await s.settled(); assert.deepEqual(phone.stored(), [5, 7])
})
test('opened from the daily copy: written back once, and nothing new disappears', async () => {
  const phone = imitation(); phone.data.backups!.set('2026-12-25', { lists: { lists: freshLists(), times: {} }, months: [[{ ...spend(5), made: 1, changed: 1 }]], deletions: [] })
  phone.late.open = n => n === 1 ? 1_500 : 0; phone.late.tx = (write, stores, n) => n === 1 && !write && stores.includes('backups') ? 700 : 0
  const s = new Store(new PhoneDisk('copy')); await s.load(); assert.deepEqual(shown(s), [5]); s.save(spend(10)); await s.settled(); await new Promise(ok => setTimeout(ok, 1_500))
  assert.deepEqual(phone.stored(), [5, 10])
})
