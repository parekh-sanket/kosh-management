import { ok, openPhone, S, step, U } from './lib.ts'
// The person you chose stays, whatever you do.
const p = await openPhone(U + '?demo=6')
const now = () => p.run<[string, boolean]>("(async()=>{const a=await import('/src/ui/app.ts');return [a.store.name('people',a.someone()),a.everyone.value]})()"), choose = (n: string) => p.run(`(async()=>{const a=await import('/src/ui/app.ts');a.show(${n === 'All' ? 'undefined' : `a.store.active('people').find(p=>p.name==='${n}').id`})})()`)
const people = async () => JSON.stringify(await now()), leave = (on: boolean) => p.run(`(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>${on}});document.dispatchEvent(new Event('visibilitychange'))})()`)
for (const who of ['Home', 'Wife', 'Me']) await step(p, `stays on ${who}`, async () => {
  await choose(who); await p.wait(300); const want = JSON.stringify([who, false])
  await p.run("document.querySelector('#app>.fill .place button').click()"); await p.wait(700); await p.tap('7', 60); await p.tap('Done', 1300); ok(`${who}: after an expense`, await people() === want, await people())
  await leave(true); await p.wait(200); await leave(false); await p.wait(300); ok(`${who}: after another app`, await people() === want, await people())
  for (const tab of ['Overview', 'Budgets', 'History', 'Home']) { await p.tap(tab, 600); await p.tap(tab, 100); await p.tap(tab, 300) } ok(`${who}: tapping an open tab again and again`, await people() === want, await people())
  await p.reload(); await p.wait(600); ok(`${who}: after closing and opening Kosh`, await people() === want, await people())
})
await step(p, 'chosen on the add page', async () => {
  const idOf = (n: string) => p.run(`(async()=>{const a=await import('/src/ui/app.ts');return a.store.active('people').find(p=>p.name==='${n}').id})()`)
  await choose('Me'); await p.tap('Home', 400); await p.tap('Food', 700); await p.tap('8', 60); await p.drag('css:[role=dialog] [aria-label*="Me"]', 0, -40); await p.wait(400)
  if (await p.run("!!document.querySelector('.ask')")) { await p.run("document.querySelector('.ask button').click()"); await p.wait(400) }
  const [other] = await now(); ok('the swipe chose someone else', other !== 'Me', other); await p.snap(`${S}keyboard-person.png`); await p.tap('Done', 1300)
  ok('the app stays with that person after Done', (await now())[0] === other, await people()); const id = await idOf(other)
  ok('and the expense is theirs', await p.run(`(async()=>{const a=await import('/src/ui/app.ts');return a.store.table.rows.reduce((x,y)=>y.date>x.date?y:x).person})()`) === id)
})
await step(p, 'All', async () => {
  await choose('All'); await p.tap('History', 600); await p.tap('css:.swipe button', 800); await p.tap('Close', 700); ok('All stays after looking at an expense', (await now())[1])
  await leave(true); await p.wait(200); await leave(false); await p.wait(300); ok('and after another app', (await now())[1])
  await choose('Wife'); await p.wait(200); await choose('All'); await p.wait(200); await p.reload(); await p.wait(600); ok('Kosh never opens with All, but with the last person', await people() === '["Wife",false]', await people())
  await p.run("localStorage.setItem('expenses-demo6.chosen','[\"nobody\",false]')"); await p.reload(); await p.wait(600); ok('someone who is not there any more: the first one', (await now())[0] === 'Me', await people())
  await p.run("localStorage.setItem('expenses-demo6.chosen','{oops')"); await p.reload(); await p.wait(600); ok('and it opens with a broken choice', (await now())[0] === 'Me', await people())
})
console.log('P problems:', p.problems); await p.close(); process.exit()
