import { ok, openPhone, S, step, U } from './lib.ts'
// The harder cases of touch.ts: a small phone, animations off, deleting the last of something, and being quick.
const p = await openPhone(U + '?demo=6', { width: 375, height: 667 })
const count = (css: string) => p.run<number>(`document.querySelectorAll(${JSON.stringify(css)}).length`), settled = async () => ok('no picture left behind', !await count('.leaving') && !await count('.lifted'))
const see = (height: number) => p.run(`Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>${height}})`)
await step(p, 'small phone', async () => {
  await p.tap('Food', 700); for (const k of ['9', '9', '9', '9', '9', '9', '9', '9']) await p.tap(k, 0); await p.wait(700); await p.snap(`${S}touch2-long.png`)
  ok('a long amount fits', await p.run("(()=>{const r=document.querySelector('[role=dialog] [aria-label^=\"₹\"]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()"))
  await p.tap('Add a note', 50); await see(370); await p.wait(500); ok('the note can be seen', await p.run("document.activeElement.getBoundingClientRect().bottom") <= 370); await p.snap(`${S}touch2-note.png`)
  // Straight from typing to the keypad: nothing may be squeezed.
  await p.tap('Finish note', 60); ok('the keypad is back at once', await p.run("document.getElementById('app').offsetHeight") === 667); await see(667); await p.wait(500); await p.tap('Close', 600)
})
await step(p, 'name and search', async () => {
  await p.tap('History', 700); await p.tap('Search', 100); await see(370); await p.wait(400); const r = await p.run("(()=>{const r=document.activeElement.getBoundingClientRect();return [r.top,r.bottom]})()"); ok('the search field can be seen', r[0] > 0 && r[1] <= 370, r); ok('and nothing lies over it', await p.run("(()=>{const e=document.activeElement,r=e.getBoundingClientRect();return document.elementFromPoint(r.x+20,r.y+r.height/2)===e})()"))
  await p.type('zzz'); await p.wait(300); await p.tap('Close search', 100); await see(667); await p.wait(500); ok('whole again', await p.run("document.getElementById('app').offsetHeight") === 667)
  await p.tap('Home', 700); const places = "JSON.stringify([...document.querySelectorAll('#app>.fill .place')].map(e=>e.style.transform+e.style.width))", before = await p.run(places)
  await p.run("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Add'||b.ariaLabel==='Add a category').click()"); await p.wait(700); await p.run("document.querySelector('.sheet input')?.focus()"); await see(370); await p.wait(400); ok('cards behind the keyboard do not move', await p.run(places) === before)
  await p.run('document.activeElement.blur()'); await see(667); await p.wait(500); await p.run("document.querySelector('.shade').click()"); await p.wait(700); ok('nor afterwards', await p.run(places) === before)
})
await step(p, 'only line of a day', async () => {
  await p.tap('Food', 700); await p.tap('7', 60); await p.tap('Done', 1200); await p.tap('History', 800)
  await p.run("(()=>{const d=[...document.querySelectorAll('.day')].find(d=>d.querySelectorAll('.swipe').length===1);window.one=d?.dataset.key;d?.scrollIntoView({block:'center'})})()"); const key = await p.run('window.one')
  if (!key) { console.log('  --  no day with one line'); return }
  await p.wait(300); await p.tap(`css:[data-key="${key}"] .swipe button`, 800); await p.tap('Delete', 400); await p.tap('Delete', 250); await p.snap(`${S}touch2-day.png`); await p.wait(1100)
  ok('from its own page: the whole day goes', !await count(`[data-key="${key}"]`) && !await count('[role=dialog]')); await settled()
})
await step(p, 'budget', async () => {
  await p.tap('Budgets', 800); const n = await count('.grid2 [data-key]'); await p.tap('css:.grid2 [data-key]', 800); await p.tap('Delete budget', 500)
  await p.run("[...document.querySelectorAll('.ask button')].find(b=>/^Delete/.test(b.innerText)).click()"); await p.wait(450); await p.snap(`${S}touch2-budget.png`); await p.wait(1000); ok('one glass less', await count('.grid2 [data-key]') === n - 1, n); await settled()
})
await step(p, 'person', async () => {
  await p.tap('Home', 500); await p.tap('Settings', 700); await p.run("[...document.querySelectorAll('.sheet button')].find(b=>/^People/.test(b.innerText)).scrollIntoView({block:'center'})"); await p.wait(200); await p.tap('People', 700); const n = await count('.sheet .place')
  await p.drag('css:.sheet .place:last-child', -140, 0); await p.tap('Remove', 400); await p.tap('Remove', 1100); ok('one person less', await count('.sheet .place') === n - 1); await settled(); await p.run("document.querySelector('.shade').click()"); await p.wait(800)
})
await step(p, 'quick', async () => {
  await p.tap('History', 700)
  for (let i = 0; i < 3; i++) { await p.drag('css:.swipe', -160, 0, { last: 250 }); await p.tap('Delete', 170); await p.tap('Delete', 60) }
  await p.wait(1000); await settled(); const keys = await p.run<string[]>("[...document.querySelectorAll('.swipe')].map(e=>e.dataset.key)"); ok('no line twice', new Set(keys).size === keys.length)
  ok('no line left moved', await p.run("[...document.querySelectorAll('.swipe .front')].every(e=>!e.style.transform)"))
  await p.tap('Showing', 30); await p.tap({ x: 20, y: 640 }, 40); await p.wait(400); ok('a list opened and closed quickly is gone', !await count('.menu'))
})
await step(p, 'animations off', async () => {
  await p.run("localStorage.setItem('expenses-demo6.animationSpeed','0')"); await p.reload(); await p.wait(400)
  await p.tap('History', 300); const lines = () => p.run<string[]>("[...document.querySelectorAll('.swipe')].map(e=>e.dataset.key)"), before = await lines(); await p.drag('css:.swipe', -160, 0); await p.tap('Delete', 200); await p.tap('Delete', 60); ok('deleted without a picture', !await count('.leaving') && await (async () => { const now = await lines(); return before.filter(k => !now.includes(k)).length === 1 })())
  await p.tap('Home', 200); await p.tap('Food', 200); await p.tap('4', 0); await p.tap('2', 30); ok('digits are simply there', (await p.text()).includes('42')); await p.wait(100); ok('no question or list left', !await count('.ask') && !await count('.menu'))
})
await step(p, 'an iPhone', async () => {
  // Chrome that says it is an iPhone: every key has the unseen switch, and still types exactly once.
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:()=>true})" }); await p.reload(); await p.wait(300)
  await p.tap('Food', 300); const key = (k: string) => p.run<{ x: number; y: number }>(`(()=>{const r=document.querySelector('button[aria-label="${k}"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), amount = () => p.run<string>("document.querySelector('[role=dialog] [aria-label^=\"₹\"]').ariaLabel")
  for (const k of ['1', '1', '2', '0', '9']) await p.tap(await key(k), 0); await p.wait(100); ok('every key types once', await amount() === '₹11,209', await amount()); ok('and its switch was tapped', await p.run("[...document.querySelectorAll('.tap input')].filter(i=>i.checked).length") === 3)
  await p.wait(1200); ok('no keyboard is expected', await p.run("document.getElementById('app').offsetHeight") === 667)
  await p.tap(await key('Delete digit'), 60); ok('deleting too', await amount() === '₹1,120', await amount()); await p.tap('Add a note', 1300); ok('a keyboard of unknown height: the note is high enough', await p.run("document.activeElement.getBoundingClientRect().bottom") < 667 * .55)
  await p.run('document.activeElement.blur()'); await p.wait(500); await p.tap('Close', 300); await p.tap('Settings', 400); await p.tap('Vibration', 400); await p.snap(`${S}touch2-vibration.png`); await p.tap('Off', 200); await p.run("document.querySelector('.shade').click()"); await p.wait(300); await p.tap('Food', 300); ok('off: no switches', !await count('.tap'))
})
console.log('U problems:', p.problems); await p.close(); process.exit()
