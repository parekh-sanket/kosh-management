import { ok, openPhone, S, step, U } from './lib.ts'
// Choices that went wrong once: days still to come for a budget, a budget for all with one person, and a category that is deleted while it is chosen.
const p = await openPhone(U), text = () => p.text(), store = (code: string) => p.run(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`)
const now = new Date(), later = new Date(now.getFullYear(), now.getMonth() + 1, 10), end = new Date(now.getFullYear(), now.getMonth() + 1, 25), key = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
await step(p, 'own dates', async () => {
  await p.tap('Budgets', 800); await p.tap('New budget', 900); await p.tap('How long', 500); await p.tap('Own dates', 700)
  const pick = async (what: string, day: number) => {
    await p.tap(what, 700); if (await p.run(`!document.body.innerText.includes('${later.toLocaleString('en', { month: 'long' })} ${later.getFullYear()}')`)) await p.tap('Next month', 600)
    const at = await p.run<{ x: number; y: number }>(`(()=>{const b=[...document.querySelectorAll('button[aria-pressed]')].filter(b=>b.innerText.trim()==='${day}'&&b.offsetHeight===42).at(-1).getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`); await p.tap(at, 700)
  }
  await pick('From', 10); ok('From stays the day to come that was tapped', await p.run("/From 10 /.test(document.body.innerText)"), await p.run("document.body.innerText.match(/(From|Until) .*/g)"))
  await pick('Until', 25); ok('Until too', await p.run("/Until 25 /.test(document.body.innerText)"), await p.run("document.body.innerText.match(/(From|Until) .*/g)")); await p.snap(`${S}choices-dates.png`)
  for (const k of ['5', '0', '0', '0']) await p.tap(k, 60)
  await p.tap('Save', 1200); const saved = JSON.stringify(await store('return s.data.budgets.map(b=>[b.paise,b.first,b.last])')); ok('and saved like that', saved === JSON.stringify([[500000, key(later), key(end)]]), saved)
})
await step(p, 'one person', async () => {
  await store("for(const id of ['home','wife'])s.removeItem('people',s.item('people',id));s.saveBudget({id:'all',paise:2000000,period:1});await s.settled()"); await p.reload(); await p.wait(500)
  const home = await text(); ok('with one person Home shows the budget for all', !/Set one/.test(home) && /20,000/.test(home), home.replace(/\s+/g, ' ').slice(0, 160))
})
await step(p, 'deleted while chosen', async () => {
  await p.tap('Food', 700); for (const k of ['9', '9']) await p.tap(k, 60); await p.tap('Done', 1300)
  await store("a.showExpenses({when:'month',from:Date.now(),to:Date.now(),text:'',categoryID:s.data.categories.find(c=>c.name==='Fun').id})"); await p.wait(700)
  await store("s.removeItem('categories',s.data.categories.find(c=>c.name==='Fun'));await s.settled()"); await p.wait(700); const t = await text(); ok('History shows everything again', !/Unknown/.test(t) && /₹\s*99/.test(t), t.replace(/\s+/g, ' ').slice(0, 200))
})
console.log('C problems:', p.problems); await p.close(); process.exit()
