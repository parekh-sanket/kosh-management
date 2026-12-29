import { ok, openPhone, S, step, U } from './lib.ts'
// "All" on Home: everyone together, only to look at.
const p = await openPhone(U + '?demo=6'), app = <T>(code: string) => p.run<T>(`(async()=>{const a=await import('/src/ui/app.ts');return ${code}})()`)
const size = () => app<number>('a.store.table.size'), who = () => app<string>("a.isAll()?'All':a.store.name('people',a.someone())"), asks = () => p.run<string>("document.querySelector('.ask:not(.closing)')?.innerText??''")
const answer = async (name: string) => { await p.run(`[...document.querySelectorAll('.ask button')].find(b=>b.innerText.trim()==='${name}').click()`); await p.wait(900) }, top = () => p.run<string>("document.querySelector('[data-land]').innerText.replace(/\\s+/g,' ')")
const rupees = (paise: number) => '₹' + Math.round(paise / 100).toLocaleString('en-IN'), all = async () => { await app("a.show(undefined)"); await p.wait(500) }
await step(p, 'home', async () => {
  await p.tap('Person', 500); await p.tap('All', 800); ok('All can be chosen on Home', await who() === 'All')
  const [month, today] = await p.run<number[]>("(async()=>{const a=await import('/src/ui/app.ts'),n=new Date(),r=a.store.table.rows.map(r=>[new Date(r.date),r.paise]).filter(([d])=>d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear());return [r.reduce((s,x)=>s+x[1],0),r.filter(([d])=>d.getDate()===n.getDate()).reduce((s,x)=>s+x[1],0)]})()")
  const t = (await top()).replace(/₹ /g, '₹'); ok('the month is what everyone spent', t.includes(rupees(month!)), [t, rupees(month!)]); ok('and so is today', t.includes(rupees(today!)), [t, rupees(today!)]); ok('of the budget for all', t.includes('₹95,000'), t); await p.snap(S + 'all-home.png')
  const names = await p.run<string[]>("[...document.querySelectorAll('#app>.fill [data-key]')].map(e=>e.dataset.key).filter(k=>k!=='add')"); ok("everyone's categories, each once", new Set(names).size === names.length && names.length === await app<number>('a.store.categoriesFor(undefined).length'), names.length); ok('nothing to add a category with', !await p.run("!!document.querySelector('[data-key=add]')"))
})
await step(p, 'nothing is saved', async () => {
  const n = await size(); await p.tap('Travel', 500); ok('a category asks who it is for', /Who is this expense for/.test(await asks()), await asks()); await p.snap(S + 'all-ask.png'); ok('and no add page is open', !await p.run("!!document.querySelector('[role=dialog]')"))
  await answer('Cancel'); ok('cancel: still All, nothing added', await who() === 'All' && await size() === n)
  await p.tap('Travel', 500); await answer('Wife'); ok('a name goes to that person', await who() === 'Wife'); await p.tap('9', 60); await p.tap('Done', 1300)
  ok('and it is saved for them', await size() === n + 1 && await app("a.store.table.rows.reduce((x,y)=>y.changed>x.changed?y:x).person") === 'wife'); ok('and stays there', await who() === 'Wife')
})
await step(p, 'only for one person', async () => { await all(); await p.run("[...document.querySelectorAll('#app>.fill .place button')].find(b=>/Education/.test(b.innerText)).click()"); await p.wait(500); const t = await asks(); ok('only people who have the category', /Me/.test(t) && !/Wife|Grandmother/.test(t), t); await answer('Cancel') })
await step(p, 'the + button', async () => { for (const tab of ['Overview', 'Budgets', 'History', 'Home']) { await p.tap(tab, 600); await p.tap('Add expense', 500); ok(`+ on ${tab} asks too`, /Who is this/.test(await asks())); await answer('Cancel') } await p.tap('Add expense', 500); await answer('Home'); ok('and then opens the add page', await p.run("!!document.querySelector('[role=dialog]')") && await who() === 'Home'); await p.tap('Close', 700) })
await step(p, 'history', async () => {
  await all(); await p.tap('History', 700); const n = await size(), id = await p.run<string>("document.querySelector('.swipe').dataset.key"), owner = await app<string>(`a.store.name('people',a.store.table.get('${id}').person)`)
  await p.tap('css:.swipe:nth-child(1) button', 600); ok('an expense says what it is', /₹/.test(await asks()) && /Switch to/.test(await asks()), await asks()); await p.snap(S + 'all-expense.png'); await answer('Close'); ok('closing changes nothing', await who() === 'All')
  await p.run(`(async()=>{const a=await import('/src/ui/app.ts');a.edit(a.store.table.get('${id}'))})()`); await p.wait(500); await answer(`Switch to ${owner}`); ok('switching opens it, with its person', await who() === owner && await p.run("!!document.querySelector('[role=dialog] [aria-label=Delete]')")); await p.tap('Close', 800)
  await all(); await p.drag('css:.swipe', -160, 0); await p.tap('Delete', 500); ok('delete does not delete from All', /Switch to/.test(await asks()) && await size() === n, await asks())
  await p.run("[...document.querySelectorAll('.ask button')].find(b=>/^Switch/.test(b.innerText)).click()"); await p.wait(700); ok('it switches, and then asks as always', /Delete ₹/.test(await asks()) && await size() === n, await asks()); await answer('Cancel')
})
await step(p, 'cards', async () => {
  await all(); await p.tap('Home', 700); const order = () => p.run<string>("[...document.querySelectorAll('.place')].map(e=>e.dataset.key+e.style.transform).join()"), a = await order()
  await p.drag('css:.place:nth-child(1)', 190, 0, { first: 450, last: 700 }); ok('cards stay in place', await order() === a); ok('and the choices open, without a category to edit', await p.run("document.querySelectorAll('.sheet').length") === 1 && !/Edit /.test(await p.text()), (await p.text()).slice(-200)); await p.tap('Close', 700)
})
await step(p, 'can I buy it', async () => {
  const n = await size(); await p.tap('Budgets', 700); await p.tap('Can I buy it?', 900); await p.tap('5', 60); await p.tap('0', 60); await p.run("[...document.querySelectorAll('.sheet button')].find(b=>/^Any category|All spending|categor/i.test(b.innerText+b.ariaLabel)).click()"); await p.wait(500); await p.run("[...document.querySelectorAll('.menu button')].find(b=>/Food/.test(b.innerText)).click()"); await p.wait(500); await p.tap('Bought', 900)
  ok('Bought asks who', /Who is this/.test(await asks()), await asks()); await answer('Me'); ok('and keeps the price', /50/.test(await p.run("document.querySelector('[role=dialog] [aria-label^=\"₹\"]').ariaLabel")) && await size() === n); await p.tap('Close', 800)
})
await step(p, 'added up', async () => {
  await app("a.store.deleteBudget(a.store.data.budgets.find(b=>!b.person&&!b.categoryID))"); await all(); await p.tap('Home', 700); ok('without a budget for all: everyone together', /of ₹86,000 together/.test(await top()), await top()); await p.snap(S + 'all-sum.png')
  await p.tap('Overview', 800); ok('the same in Overview', /₹86,000[\s\S]*all budgets together/.test(await p.text())); await p.snap(S + 'all-overview.png'); await p.tap('Budgets', 800); ok('and in Budgets', /All budgets together[\s\S]*₹86,000/.test(await p.text())); await p.snap(S + 'all-budgets.png')
  const n = await app<number>('a.store.data.budgets.length'); await p.tap('css:[data-key=together]', 900); ok('tapping it starts a new one for all', /New budget/.test(await p.text())); await p.tap('Close', 800); ok('and nothing was saved', await app<number>('a.store.data.budgets.length') === n)
  await app("a.store.deleteBudget(a.store.data.budgets.find(b=>b.person==='wife'&&!b.categoryID))"); await p.tap('Home', 700); ok('someone without one: only what was spent', /Set one/.test(await top()), await top())
  await p.run("localStorage.setItem('expenses-demo6.homeTop','\"Glasses\"')"); for (const look of ['Glasses', 'Line']) { await app(`(a.settings.homeTop.value='${look}')`); await p.wait(900); await p.snap(`${S}all-${look}.png`) } ok('the other looks work too', /Spent in/.test(await top()))
})
await step(p, 'opening', async () => { await app("a.show('home')"); await all(); await p.reload(); await p.wait(700); ok('it opens with the last person, not All', await who() === 'Home', await who()); await p.run("localStorage.removeItem('expenses-demo6.chosen')"); await p.reload(); await p.wait(700); await all(); await p.reload(); await p.wait(700); ok('and with Me when there is none', await who() === 'Me', await who()) })
console.log('All problems:', p.problems); await p.close(); process.exit()
