import { ok, openPhone, S, scroll, step, U } from './lib.ts'
// Overview and Analysis used as every day: what is written on the screen is added up again here from the expenses themselves.
interface R { paise: number; date: number; person: string; categoryID: string }
const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const when = (process.argv[2] ?? '2026-12-26,2026-03-31,2027-01-01').split(',')
const rupees = (t: string) => Math.round(Number(t.replace(/[₹,]/g, '')) * 100), near = (a: number, b: number, by = 50) => Math.abs(a - b) <= by
await Promise.all(when.map(async date => {
  const p = await openPhone(U + '?demo=8'), now = new Date(`${date}T21:00:00`).getTime(), show = (n: string) => `${date}, ${n}`
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const D=Date,shift=${now}-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+shift)}static now(){return D.now()+shift}}}` })
  // The made-up expenses begin again for that day.
  await p.run("(async()=>{for(const d of await indexedDB.databases())if(/demo/.test(d.name))await new Promise(o=>{const r=indexedDB.deleteDatabase(d.name);r.onsuccess=r.onerror=r.onblocked=o})})()"); await p.go(U + '?demo=8')
  const { rows, people, cats } = JSON.parse(await p.run("import('/src/ui/app.ts').then(({store:s})=>JSON.stringify({rows:s.table.all,people:s.data.people,cats:s.data.categories}))")) as { rows: R[]; people: { id: string; name: string }[]; cats: { id: string; name: string }[] }
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const total = (back: number, until: number, person?: string, cat?: string) => { const n = y * 12 + m - 1 - back, from = new Date(Math.floor(n / 12), n % 12, 1).getTime(), to = new Date(Math.floor(n / 12), n % 12 + 1, 1).getTime(); return rows.filter(r => r.date >= from && r.date < to && new Date(r.date).getDate() <= until && (!person || r.person === person) && (!cat || r.categoryID === cat)).reduce((s, r) => s + r.paise, 0) }
  const name = (back: number) => { const n = y * 12 + m - 1 - back; return names[n % 12]! }
  /** The two amounts in the two glasses, and the sentence above them. */
  const verdict = async () => { const t = await p.run<string>("[...document.querySelectorAll('.scroll.fill')].at(-1).innerText"), at = t.split('\n').map(s => s.trim()).filter(Boolean), i = at.findIndex(s => /average$/.test(s) && s.startsWith('6')); return { title: at[i + 1]!, detail: at[i + 2]!, left: rupees(at[i + 4]!), right: rupees(at[i + 6]!), at } }
  const check = async (label: string, now: number, before: number) => { const v = await verdict(), more = Math.round(now / 100) - Math.round(before / 100); ok(show(label), near(v.left, now) && near(v.right, before) && (Math.abs(more) < 1 || rupees(v.title.split(' ')[0]!) === Math.abs(more) * 100 && v.title.endsWith(more > 0 ? 'more' : 'less')), [v.title, v.detail, v.left, v.right, 'should be', now, before]); return v }
  await step(p, date, async () => {
    ok(show('8 months of expenses'), rows.length > 1000, rows.length)
    await p.tap('Overview', 700); await scroll(p, 99999); await p.wait(300); await p.tap('Worth a look', 900).catch(async () => { await p.run("[...document.querySelectorAll('.card')].find(c=>/Worth a look/.test(c.innerText)).scrollIntoView({block:'center'})"); await p.wait(200); await p.tap('Worth a look', 900) })
    const me = people[0]!.id
    let v = await check('Me, last month', total(0, d, me), total(1, d, me)); ok(show('says up to which day'), v.detail.includes(d === 1 ? 'Only the first day' : `to ${d}`), v.detail)
    await p.snap(`${S}analysis-${date}.png`)
    const avg = (n: number, who?: string, cat?: string) => Array.from({ length: n }, (_, i) => total(i + 1, d, who, cat)).reduce((a, b) => a + b) / n
    await p.tap('3-month average', 700); await check('Me, average of 3', total(0, d, me), avg(3, me))
    await p.tap('6-month average', 700); await check('Me, average of 6', total(0, d, me), avg(6, me))
    for (const who of people.slice(1, 3)) { await p.tap(who.name, 700); await check(`${who.name}, average of 6`, total(0, d, who.id), avg(6, who.id)) }
    // The row of names has moved along; back to its beginning.
    const begin = async () => { await p.run("[...[...document.querySelectorAll('.scroll.fill')].at(-1).querySelectorAll('*')].forEach(e=>{if(e.scrollLeft)e.scrollLeft=0})"); await p.wait(250) }
    await begin(); await p.tap('All', 700); await check('All, average of 6', total(0, d), avg(6)); await p.tap('Last month', 700); await check('All, last month', total(0, d), total(1, d))
    const food = cats.find(c => c.name === 'Food')!; await p.tap('Food', 700); await check('All, Food, last month', total(0, d, undefined, food.id), total(1, d, undefined, food.id)); await begin(); await p.tap('All categories', 700)
    // A month that is over is compared whole.
    await p.tap('Earlier', 800); await check(`${name(1)} with ${name(2)}`, total(1, 31), total(2, 31))
    // Each line of what changed.
    const cards = await p.run<string[]>("[...[...document.querySelectorAll('.scroll.fill')].at(-1).querySelectorAll('.card')].filter(c=>/^(Spent more|Spent less|Who changed)/.test(c.innerText)).flatMap(c=>[...c.querySelectorAll('button')].map(b=>b.innerText.replace(/\\s+/g,' ')))")
    let bad: unknown[] = [], lines = 0
    for (const line of cards) { const f = /^(.+?) ₹([\d,.]+) (more|less) .*? ₹([\d,.]+) .*? ₹([\d,.]+)$/.exec(line); if (!f) continue; lines++; const c = cats.find(c => c.name === f[1]), who = people.find(p => p.name === f[1]), a = total(1, 31, who?.id, c?.id), b = total(2, 31, who?.id, c?.id); if (!near(rupees(f[4]!), a) || !near(rupees(f[5]!), b) || rupees(f[2]!) !== Math.abs(rupees(f[4]!) - rupees(f[5]!)) || (f[3] === 'more') !== a > b) bad.push([line, a, b]) }
    ok(show(`${lines} lines of what changed`), lines >= 6 && !bad.length, [cards.slice(0, 3), bad])
    const wide = await p.run<string[]>("[...[...document.querySelectorAll('.scroll.fill')].at(-1).querySelectorAll('span,button')].filter(e=>{const b=e.getBoundingClientRect();return e.children.length===0&&e.scrollWidth>e.clientWidth+2&&!e.classList.contains('one')&&getComputedStyle(e).display!=='inline'&&b.width>0}).map(e=>e.innerText).slice(0,5)"); ok(show('no text is cut off'), !wide.length, wide)
    await p.run("[...document.querySelectorAll('.scroll.fill')].at(-1).scrollTop=700"); await p.wait(500); await p.snap(`${S}analysis-${date}-2.png`)
  })
  ok(show('no errors'), !p.problems.length, p.problems.slice(0, 3)); await p.close()
}))
process.exit()
