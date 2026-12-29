import { ok, openPhone, step, U } from './lib.ts'
// What happens after Done: the amount flies to where it counts. It may never delay, hide or lose anything.
const p = await openPhone(U + '?demo=6'), q = await openPhone(U + '?demo=6')
type P = typeof p
const get = <T>(o: P, code: string) => o.run<T>(`(async()=>{const a=await import('/src/ui/app.ts');return ${code}})()`)
const month = (o: P) => o.run<number>("Number([...document.querySelectorAll('[data-land] [aria-label^=\"₹\"]')].sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize))[0].ariaLabel.replace(/[₹,]/g,''))"), flying = (o: P) => o.run<number>("document.querySelectorAll('.flying').length"), type = async (o: P, keys: string) => { for (const k of keys) await o.tap(k, 0) }
const calmNow = async (o: P, name: string) => ok(`${name}: nothing left behind`, !await flying(o) && !await o.run("document.querySelector('[role=dialog]')") && !await o.run("!document.querySelector('#app>.fill>.fill').contains(document.elementFromPoint(104,500))"))
await Promise.all([(async () => {
  await step(p, 'home', async () => {
    const before = await month(p); await p.tap('Fuel', 700); await type(p, '120'); await p.tap('Done', 0); await p.run('window.t0=performance.now()')
    ok('it is saved at once', await get(p, 'a.store.undo.value?.expense.paise') === 12000)
    let saw = false, held = false; for (let i = 0; i < 12 && !saw; i++) { saw = !!await flying(p); if (saw) held = await month(p) === before; await p.wait(15) } ok('the amount flies', saw); ok('the total waits for it', held)
    const at = await p.find('Shopping'); await p.tap(at, 350); ok('the next one can be opened while it flies', !!await get(p, 'a.entry.value')); await p.tap('Close', 900); ok('then the total is right', await month(p) === before + 120, await month(p)); await calmNow(p, 'home')
  })
  await step(p, 'quick ones', async () => { const before = await month(p); for (const k of ['1', '2', '3']) { await p.tap('Fuel', 330); await p.tap(k, 0); await p.tap('Done', 420) } await p.wait(900); ok('three quick ones all count', await month(p) === before + 6, await month(p) - before); await calmNow(p, 'quick') })
  await step(p, 'delete', async () => { const before = await month(p); await p.tap('Delete, ', 500); await p.tap('Delete', 1100); ok('deleting from the message is right', await month(p) === before - 3) })
  await step(p, 'plus', async () => { const before = await month(p); await p.tap('Add expense', 700); await type(p, '9'); await p.tap('Done', 1200); ok('from the + too', await month(p) === before + 9); await calmNow(p, 'plus') })
  await step(p, 'left at once', async () => { const before = await month(p); await p.tap('Food', 700); await type(p, '7'); await p.tap('Done', 130); await p.run("(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden})()"); await p.reload(); await p.wait(300); ok('leaving in the middle loses nothing', await month(p) === before + 7) })
  await step(p, 'edit wait', async () => { await p.tap('Fuel', 700); await type(p, '5'); await p.tap('Close', 900); ok('X saves nothing', !await flying(p)); await calmNow(p, 'X') })
})(), (async () => {
  await step(q, 'history', async () => {
    await q.tap('History', 800); const before = await month(q); await q.tap('Add expense', 700); await type(q, '8'); await q.tap('Done', 1300); ok('on History the new line is there', await month(q) === before + 8); await calmNow(q, 'history')
    await q.tap('css:.swipe button', 800); await q.tap('0', 60); await q.tap('Done', 1300); ok('changing one', await month(q) !== before + 8); await calmNow(q, 'change'); ok('no line is moved or faded', await q.run("[...document.querySelectorAll('.swipe')].every(e=>getComputedStyle(e).opacity==='1'&&getComputedStyle(e).translate.replace(/[ 0px]/g,'')in{'':1,none:1})"))
  })
  for (const tab of ['Overview', 'Budgets']) await step(q, tab, async () => { await q.tap(tab, 900); const n = await get<number>(q, 'a.store.table.size'); await q.tap('Add expense', 700); await type(q, '6'); await q.tap('Done', 1300); ok(`on ${tab}`, await get(q, 'a.store.table.size') === n + 1); await calmNow(q, tab) })
  await step(q, 'with a note', async () => { await q.tap('Home', 800); const before = await month(q); await q.tap('Food', 700); await type(q, '4'); await q.tap('Add a note', 300); await q.type('tea'); await q.tap('Finish note', 60); await q.tap('Done', 1300); ok('straight from the note', await month(q) === before + 4 && await get(q, 'a.store.undo.value?.expense.note') === 'tea'); await calmNow(q, 'note') })
  await step(q, 'off', async () => { await q.run("localStorage.setItem('expenses-demo6.animationSpeed','0')"); await q.reload(); await q.wait(300); const before = await month(q); await q.tap('Fuel', 200); await type(q, '3'); await q.tap('Done', 120); ok('animations off: there at once', await month(q) === before + 3 && !await flying(q)) })
  await step(q, 'slow', async () => { await q.run("localStorage.setItem('expenses-demo6.animationSpeed','2')"); await q.reload(); await q.wait(300); const before = await month(q); await q.tap('Fuel', 1200); await type(q, '3'); await q.tap('Done', 2200); ok('very slow: right in the end', await month(q) === before + 3); await calmNow(q, 'slow') })
})()])
console.log('X problems:', [...p.problems, ...q.problems]); await p.close(); await q.close(); process.exit()
