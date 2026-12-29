import { ok, openPhone, S, step, U } from './lib.ts'
// Swiping up or down on the name at the top right goes to the next person, and does nothing else.
const p = await openPhone(U + '?demo=6'), q = await openPhone(U + '?demo=6')
type P = typeof p
const pill = "[...document.querySelectorAll('[aria-label^=\"Person: \"]')].filter(e=>e.offsetWidth).at(-1)", name = (o: P) => o.run<string>(`${pill}.ariaLabel.slice(8)`), menu = (o: P) => o.run<boolean>("!!document.querySelector('.menu')")
const swipe = async (o: P, dy: number, { dx = 0, last = 500, first = 0 } = {}) => { const at = await o.run<{ x: number; y: number }>(`(()=>{const r=${pill}.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`); await o.drag(at, dx, dy, { steps: 5, last, first }) }
const rest = (o: P) => o.run<boolean>(`(()=>{const c=getComputedStyle(${pill}.querySelector('.flick'));return c.transform==='none'})()`)
await Promise.all([(async () => {
  await step(p, 'home', async () => {
    const people = [await name(p)]
    for (let i = 0; i < 8; i++) { await swipe(p, -50); const now = await name(p); if (now === people[0]) break; people.push(now) }
    ok('up goes through everybody, and then the first again', people.length >= 3 && new Set(people).size === people.length && await name(p) === people[0], people.join()); ok('All is among them, once', people.filter(n => n === 'All').length === 1); ok('no list opens', !await menu(p))
    await swipe(p, 50); ok('down goes back, from the first to the last', await name(p) === people.at(-1), await name(p)); await swipe(p, -50); ok('and up again', await name(p) === people[0])
    ok('it is at its place again', await rest(p))
    await swipe(p, -9); ok('a tiny move changes nothing', await name(p) === people[0] && await rest(p) && !await menu(p)); await swipe(p, 0, { dx: -60 }); ok('sideways changes nothing', await name(p) === people[0])
    for (let i = 0; i < people.length; i++) await swipe(p, -50, { last: 0 }); await p.wait(500); ok('quickly one after another, none is skipped', await name(p) === people[0], await name(p))
    await p.tap(await p.find(`Person: ${people[0]}`), 500); ok('a tap still opens the list', await menu(p)); await p.tap(people[1]!, 700); ok('and choosing works', await name(p) === people[1], await name(p))
    const at = await p.find(`Person: ${people[1]}`); await p.tap(at, 60); await p.tap(at, 700); ok('two quick taps go back to the first', await name(p) === people[0], await name(p))
    await p.down(at.x, at.y); for (let y = 5; y <= 25; y += 5) await p.moveTo(at.x, at.y - y); await p.snap(`${S}people-moving.png`); const wheel = await p.run<string>(`[...${pill}.querySelectorAll('.flick .row')].map(e=>e.innerText.trim()).join()`); ok('the one before and the next one are on the wheel', wheel === `${people.at(-1)},${people[1]}`, wheel); await p.up(); await p.wait(500)
    await p.reload(); await p.wait(400); ok('opened again, it starts as before', people.includes(await name(p)))
  })
  await step(p, 'off', async () => { await p.run("localStorage.setItem('expenses-demo6.animationSpeed','0')"); await p.reload(); await p.wait(400); const one = await name(p); await swipe(p, -50, { last: 100 }); ok('also with animations off', await name(p) !== one && await rest(p)) })
})(), (async () => {
  for (const tab of ['Overview', 'Budgets', 'History']) await step(q, tab, async () => { await q.tap(tab, 800); const seen = new Set([await name(q)]); for (let i = 0; i < 9; i++) { await swipe(q, -50, { last: 250 }); if (seen.has(await name(q))) break; seen.add(await name(q)) } ok(`${tab}: everybody and All`, seen.has('All') && seen.size >= 4, [...seen].join()); await swipe(q, 50, { last: 250 }) })
  await step(q, 'same everywhere', async () => { for (let i = 0; i < 9 && await name(q) !== 'Wife'; i++) await swipe(q, -50, { last: 250 }); await q.tap('Home', 800); ok('the person stays on the next page', await name(q) === 'Wife', await name(q)) })
  await step(q, 'add', async () => {
    for (let i = 0; i < 9 && await name(q) !== 'Me'; i++) await swipe(q, -50, { last: 250 })
    await q.tap('Food', 800); await q.tap('7', 60); await swipe(q, 60, { last: 700 })
    ok('swiping down on the add page does not close it', await q.run("!!document.querySelector('[role=dialog]')")); if (await q.run("!!document.querySelector('.ask')")) { ok('it asks when the category is not theirs', true); await q.tap('Cancel', 500) }
    for (let i = 0; i < 9 && await name(q) === 'Me'; i++) { await swipe(q, -50, { last: 600 }); if (await q.run("!!document.querySelector('.ask')")) await q.tap('Cancel', 500) }
    const chosen = await name(q); ok('the amount stays', await q.run("/7/.test(document.querySelector('[role=dialog]').innerText)")); await q.tap('Done', 1300)
    ok('saved for that person', await q.run<string>("(async()=>{const s=(await import('/src/ui/app.ts')).store;return s.name('people',s.undo.value.expense.person)})()") === chosen, chosen)
  })
  await step(q, 'budget', async () => { await q.wait(4500); await q.tap('Budgets', 800); await q.tap('Can I buy it?', 100); await q.wait(900); if (await q.run("!!document.querySelector('.sheet [aria-label^=\"Person: \"]')")) { const one = await name(q); await swipe(q, 60, { last: 900 }); ok('in a pop-up it changes the person and does not pull it down', await q.run("!!document.querySelector('.sheet')") && await name(q) !== one, await name(q)) } else { await q.snap(`${S}people-budget.png`); ok('found the budget page', false, await q.run("[...document.querySelectorAll('.sheet button,.ask button')].map(b=>b.ariaLabel||b.innerText).slice(0,8).join('|')")) } })
})()])
console.log('P problems:', [...p.problems, ...q.problems]); await p.close(); await q.close(); process.exit()
