// The web app must give exactly the answers of the iPhone app. Run tests/parity.sh first.
import { deepStrictEqual as same } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { backupText, readBackup, spreadsheet } from '../src/core/backup.ts'
import { addMonths, monthRange, yearRange } from '../src/core/dates.ts'
import { MemoryDisk } from '../src/core/disk.ts'
import { search } from '../src/core/icons.ts'
import * as i from '../src/core/insights.ts'
import { forecast, money, shortMoney, whole } from '../src/core/money.ts'
import { shortened, type Query } from '../src/core/model.ts'
import { Store } from '../src/core/store.ts'

const box = new URL('../node_modules/.parity/', import.meta.url)
for (const name of ['six', 'years']) test(`same answers as the iPhone app: ${name}`, { skip: !existsSync(new URL(name + '.json', box)) }, async () => {
  const swift = JSON.parse(readFileSync(new URL(name + '.json', box), 'utf8'))
  const store = new Store(new MemoryDisk())
  await store.load(() => readBackup(swift.backup))
  let checked = 0
  const eq = (mine: unknown, theirs: unknown, what: string) => { checked++; same(JSON.parse(JSON.stringify(mine)), theirs, what) }

  // The same backup file, in and out.
  const sorted = (o: any): any => Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o
  const mine = sorted(JSON.parse(backupText(store))), theirs = sorted(JSON.parse(swift.backup))
  for (const s of [mine, theirs]) s.expenses.sort((a: any, b: any) => a.id < b.id ? -1 : 1)
  eq(mine, theirs, 'backup')
  eq(spreadsheet(store).split('\n').sort(), swift.csv.split('\n').sort(), 'csv')

  const cats = [undefined, store.data.categories[0]!.id, store.data.categories[5]!.id, store.data.categories[10]!.id], id = (b?: { id: string }) => b?.id ?? ''
  const change = (c: i.Delta) => [c.id, c.now, c.before]
  for (const a of swift.answers) {
    const now: number = a.now, at = `${new Date(now).toDateString()} ${a.who || 'all'}`
    if (a.who === 'budgets') {
      store.data.budgets.forEach((b, n) => {
        const p = i.budgetPace(store, b, now), u = i.usualFor(store, b, now)
        eq([p.soFar, p.days, p.expected, p.projected, p.daysLeft, p.aDay, p.state, u?.last ?? 0, u?.average ?? 0, i.pastMonths(store, b, 6, now).map(m => [m.start, m.paise])], a[`budget ${n}`], `${at} budget ${n}`)
      })
      continue
    }
    const who: string | undefined = a.who || undefined, q: Query = who ? { person: who } : {}
    const f = i.figures(store, who, now)
    eq([f.today, f.week, f.month, f.lastMonth, f.year, f.average, f.biggest?.paise ?? 0, f.weekRange.from], a.figures, at + ' figures')
    eq(id(i.overallBudget(store, who)), a.overall, at + ' overall')
    eq(i.warnings(store, who, 80, now).map(w => [w.kind, id(w.budget), w.categoryID ?? '', w.person ?? '', w.paise, w.percent, w.usual]), a.warnings, at + ' warnings')
    eq(i.budgetIdeas(store, who, 3, now).map(x => [x.category.id, x.paise]), a.ideas, at + ' ideas')
    if (who) {
      eq(store.oftenUsed(4, who, now).map(c => c.id), a.often, at + ' often')
      eq(store.quickCategory(who), a.quick, at + ' quick')
      eq(store.categoriesFor(who).map(c => c.id), a.categories, at + ' categories')
    }
    eq(store.categoryChoices(who).map(c => c.id), a.choices, at + ' choices')
    cats.forEach((cat, c) => {
      const both: Query = cat ? { ...q, categoryID: cat } : q
      for (const [j, back] of [0, 1, 4].entries()) {
        const month = addMonths(monthRange(now).from, -back), s = i.insights(store, month, who, cat, now), at2 = `${at} category ${c} month ${j}`
        eq([s.months.map(m => [m.start, m.paise]), s.parts.map(p => [p.id, p.paise, p.count]), s.days, s.total, s.previous], a[`insights ${c} ${j}`], at2 + ' insights')
        const sides: i.Against[] = [{ kind: 'last' }, { kind: 'average', count: 3 }, { kind: 'average', count: 6 }, { kind: 'month', month: addMonths(month, -2) }]
        sides.forEach((against, k) => {
          const r = i.comparison(store, month, against, who, cat, now)
          eq([r.now, r.before, r.months, r.upTo ?? 0, r.categories.map(change), r.people.map(change), r.days, r.usualDays, r.weekdays], a[`comparison ${c} ${j} ${k}`], `${at2} comparison ${k}`)
        })
        const range = monthRange(month)
        eq(store.bars(both, range, 'day'), a[`bars ${c} ${j}`], at2 + ' bars')
        eq(store.bars(both, yearRange(month), 'month'), a[`year ${c} ${j}`], at2 + ' year')
        eq(store.noteTotals({ ...both, range }).map(n => [n.note, n.paise]), a[`noteTotals ${c} ${j}`], at2 + ' notes')
        eq(store.table.page({ ...both, range }, undefined, 40).map(e => e.id), a[`page ${c} ${j}`], at2 + ' page')
      }
      for (const [j, price] of [0, 50_000, 700_000, 9_000_000].entries()) {
        const b = i.buying(store, price, cat, who, now)
        eq([b.budgets.map(x => [x.budget.id, x.left, x.after, x.daysLeft, x.usualDay, x.aDay, x.slow]), b.people.map(p => [p.person.id, p.after]), b.most, b.answer, id(b.decides?.budget)], a[`buying ${c} ${j}`], `${at} category ${c} buying ${price}`)
      }
    })
  }
  for (const [key, notes] of Object.entries(swift.notes)) eq(store.notes(key.slice(0, 36), key.slice(37), 8).map(n => [n.text, n.other ?? '']), notes, 'notes ' + key)
  for (const [word, icons] of Object.entries(swift.icons)) eq(search(word), icons, 'icons ' + word)
  for (const [paise, ...texts] of swift.money) eq([money(paise), whole(paise), shortMoney(paise), forecast(paise, 1_234)], texts, 'money ' + paise)
  for (const [text, cut] of swift.cuts) eq(shortened(text, 20), cut, text)
  console.log(`${name}: ${store.table.size} expenses, ${checked} answers compared`)
})
