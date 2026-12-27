import assert from 'node:assert'
import { test } from 'node:test'
import { MemoryDisk } from '../src/core/disk.ts'
import * as i from '../src/core/insights.ts'
import { newID } from '../src/core/model.ts'
import type { Row } from '../src/core/table.ts'
import { Store } from '../src/core/store.ts'

// Every number of Overview and Analysis against a slow recount that shares nothing with the app: it only looks at the date as text.

const two = (n: number) => String(n).padStart(2, '0')
const text = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }
const month = (at: number, back = 0) => { const [y, m] = text(at).split('-').map(Number) as [number, number], n = y * 12 + m - 1 - back; return `${Math.floor(n / 12)}-${two(n % 12 + 1)}` }
const day = (r: { date: number }) => Number(text(r.date).slice(8)), sum = (rows: Row[]) => rows.reduce((s, r) => s + r.paise, 0)
const length = (m: string) => { const [y, n] = m.split('-').map(Number) as [number, number]; return n === 2 ? y % 4 ? 28 : 29 : [4, 6, 9, 11].includes(n) ? 30 : 31 }
const start = (m: string) => new Date(`${m}-01T00:00:00`).getTime()

let seed = 11
const random = (n: number) => { seed = seed * 48271 % 2147483647; return seed % n }, one = <T>(all: T[]) => all[random(all.length)]!
/** Days on which things go wrong: first, last, short months, a leap day, New Year, and today. */
const moments = ['2026-01-01T00:00:05', '2026-01-31T23:59:50', '2026-02-28T12:00:00', '2028-02-29T09:00:00', '2026-03-01T08:00:00', '2026-03-31T22:00:00', '2026-05-31T10:00:00', '2026-12-01T07:00:00', '2026-12-26T14:00:00', '2026-12-31T23:59:59', '2027-01-15T12:00:00'].map(t => new Date(t).getTime())

async function made(now: number) {
  const store = new Store(new MemoryDisk()); await store.load()
  // From someone who started today to someone with two years; also gaps, and paise.
  const days = one([1, 3, 20, 45, 100, 200, 400, 760]), count = one([0, 1, 5, 40, 300, 900]), ids = store.data.categories.slice(0, 1 + random(8)).map(c => c.id), rows: Row[] = []
  for (let n = 0; n < count; n++) {
    const at = Math.min(now, now - random(days) * 86_400_000 - random(86_400) * 1000)
    rows.push({ id: newID(), paise: one([1, 50, 99, 100, 2_000, 12_345, 250_000, 1_800_000]) + random(500), categoryID: one(ids), person: one(['me', 'me', 'me', 'home', 'wife']), payment: one(['upi', 'upi', 'cash']), date: at, note: '', made: at, changed: at })
  }
  await store.restore({ lists: store.data, times: store.times, deletions: [], rows })
  return { store, rows }
}

test('comparing months, against a slow recount', async () => {
  let checked = 0
  for (let round = 0; round < 260; round++) {
    const now = one(moments), { store, rows } = await made(now), first = rows.length ? Math.min(...rows.map(r => r.date)) : undefined
    for (let n = 0; n < 12; n++) {
      const person = one([undefined, 'me', 'home', 'wife']), category = one([undefined, undefined, store.data.categories[random(4)]!.id]), back = one([0, 0, 0, 1, 2, 5]), main = month(now, back)
      const against = one<i.Against>([{ kind: 'last' }, { kind: 'average', count: 3 }, { kind: 'average', count: 6 }, { kind: 'month', month: start(month(now, back === 1 ? 0 : random(2) ? 1 : 12)) }])
      const r = i.comparison(store, start(main), against, person, category, now), mine = rows.filter(r => !person || r.person === person), narrow = mine.filter(r => !category || r.categoryID === category)
      const wanted = against.kind === 'last' ? [month(now, back + 1)] : against.kind === 'average' ? Array.from({ length: against.count }, (_, k) => month(now, back + k + 1)) : [month(against.month)]
      const running = [main, ...against.kind === 'month' ? wanted : []].includes(month(now)), until = running ? Number(text(now).slice(8)) : 31
      // Months before the first expense do not count, and one begun after its third day only when there is nothing else.
      const some = wanted.filter(m => first !== undefined && m >= month(first)), full = some.filter(m => m > month(first!) || day({ date: first! }) <= 3), others = full.length ? full : some
      const spent = (rows: Row[], m: string) => sum(rows.filter(r => month(r.date) === m && day(r) <= until)), usual = (rows: Row[]) => others.length ? Math.round(others.reduce((s, m) => s + spent(rows, m), 0) / others.length) : 0
      const say = JSON.stringify({ now: text(now), main, against, person, category, round })
      assert.equal(r.now, spent(narrow, main), 'now ' + say); assert.equal(r.before, usual(narrow), 'before ' + say); assert.equal(r.more, r.now - r.before); assert.equal(r.months, others.length, 'months ' + say)
      assert.equal(r.upTo, running ? until : undefined, 'upTo ' + say)
      for (const c of r.categories) { assert.equal(c.now, spent(mine.filter(r => r.categoryID === c.id), main), say); assert.equal(c.before, usual(mine.filter(r => r.categoryID === c.id)), say) }
      assert.equal(r.categories.reduce((s, c) => s + c.now, 0), spent(mine, main), 'all categories together ' + say)
      if (!person) assert.equal(r.people.reduce((s, c) => s + c.now, 0), r.now, 'all people together ' + say)
      const shown = month(now) === main ? Number(text(now).slice(8)) : length(main), on = (d: number) => sum(narrow.filter(r => month(r.date) === main && day(r) === d))
      assert.deepEqual(r.days, Array.from({ length: shown }, (_, d) => on(d + 1)), 'days ' + say)
      const unused = first !== undefined && month(first) === main ? day({ date: first }) - 1 : 0
      for (let w = 0; w < 7; w++) { const days = Array.from({ length: shown }, (_, d) => d + 1).filter(d => d > unused && new Date(`${main}-${two(d)}T12:00:00`).getDay() === w); assert.equal(r.weekdays[w], days.length ? Math.trunc(days.reduce((s, d) => s + on(d), 0) / days.length) : 0, 'weekday ' + say) }
      checked++
    }
  }
  assert.equal(checked, 3120)
})

test('Overview and Your numbers, against a slow recount', async () => {
  for (let round = 0; round < 400; round++) {
    const now = one(moments), { store, rows } = await made(now), person = one([undefined, 'me', 'wife']), mine = rows.filter(r => !person || r.person === person), say = `${text(now)} ${person} ${round}`, f = i.figures(store, person, now)
    const today = text(now), sunday = new Date(`${today}T12:00:00`), of = (test: (r: Row) => boolean) => sum(mine.filter(test))
    // Weeks begin on Sunday in India, and on Monday in most other places.
    while (sunday.getDay() !== new Date(f.weekRange.from).getDay()) sunday.setDate(sunday.getDate() - 1)
    assert.equal(f.today, of(r => text(r.date) === today), say); assert.equal(f.week, of(r => text(r.date) >= text(sunday.getTime())), 'week ' + say)
    assert.equal(f.month, of(r => month(r.date) === month(now)), say); assert.equal(f.lastMonth, of(r => month(r.date) === month(now, 1)), say); assert.equal(f.year, of(r => text(r.date).slice(0, 4) === today.slice(0, 4)), say)
    assert.equal(f.biggest?.paise ?? 0, Math.max(0, ...mine.filter(r => month(r.date) === month(now)).map(r => r.paise)), say)
    const back = one([0, 1, 3]), at = start(month(now, back)), data = i.insights(store, at, person, undefined, now)
    assert.equal(data.total, of(r => month(r.date) === month(now, back)), say); assert.equal(data.parts.reduce((s, p) => s + p.paise, 0), data.total, say)
    data.months.forEach((m, k) => assert.equal(m.paise, of(r => month(r.date) === month(now, data.months.length - 1 - k)), 'months ' + say))
    assert.equal(data.months.reduce((s, m) => s + m.paise, 0) , of(r => month(r.date) >= month(now, data.months.length - 1)), 'no month is missing ' + say)
    const limit = one([100, 50_000, 2_500_000]), p = i.paceOf(store, limit, { from: start(month(now)), to: start(month(now, -1)) }, person ? { person } : {}, now), left = length(month(now)) - Number(today.slice(8)) + 1
    assert.equal(p.spent, f.month, say); assert.equal(p.left, limit - f.month, say); assert.equal(p.daysLeft, left, 'days left ' + say); assert.equal(p.aDay, Math.max(0, Math.trunc(Math.trunc((limit - f.month) / left) / 100) * 100), say); assert(p.projected >= p.spent, say)
  }
})
