import { ok, openPhone, S, step, U } from './lib.ts'
// What a finger does: a keyboard over the page, holding and letting go in every way, deleting, and digits that roll.
const p = await openPhone(U + '?demo=6')
const places = () => p.run<Record<string, string>>("Object.fromEntries([...document.querySelectorAll('#app>.fill .place')].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.key,Math.round(r.x)+','+Math.round(r.y)]}))")
const still = async () => JSON.stringify(await places()), lifted = () => p.run<number>("document.querySelectorAll('.lifted').length"), sheets = () => p.run<number>("document.querySelectorAll('.sheet').length")
const nth = (n: number) => p.run<{ x: number; y: number }>(`(()=>{const r=document.querySelectorAll('#app>.fill .place')[${n}].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
/** An iPhone's keyboard: the screen stays as high, only a part of it can be seen, and that part may be moved down. */
const keyboard = (height: number, top = 0) => p.run(`(()=>{const v=visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>${height}});Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>${top}});v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'))})()`)
const field = () => p.run<{ top: number; bottom: number }>("(()=>{const r=document.activeElement.getBoundingClientRect();return {top:r.top,bottom:r.bottom}})()"), app = () => p.run<string>("(()=>{const r=document.getElementById('app').getBoundingClientRect();return r.top+','+r.height})()")

await step(p, 'hold', async () => {
  const before = await still(), at = await nth(4)
  await p.down(at.x, at.y); await p.wait(500)
  const up = await places(), key = Object.keys(up)[4]!, [x, y] = up[key]!.split(',').map(Number), [bx, by] = JSON.parse(before)[key].split(',').map(Number)
  ok('a held card stays under the finger', Math.abs(x! - bx) < 12 && Math.abs(y! - by) < 12, up[key]); await p.snap(`${S}touch-held.png`)
  await p.up(); await p.wait(700); ok('let go: every card is back', await still() === before); ok('and the choices open', await sheets() === 1)
  await p.tap('Close', 700)
  // The card is never told that the finger is gone.
  await p.run("window.deaf=e=>{if(e.target.closest?.('.place'))e.stopPropagation()};for(const k of ['pointerup','pointercancel'])document.getElementById('app').addEventListener(k,window.deaf,true)")
  await p.hold(at, 600); await p.wait(500); ok('a lost lift still puts it back', await still() === before && !await lifted()); await p.run("for(const k of ['pointerup','pointercancel'])document.getElementById('app').removeEventListener(k,window.deaf,true)")
  if (await sheets()) await p.tap('Close', 700)
  await p.down(at.x, at.y); await p.wait(450); await p.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await p.wait(700)
  ok('stopped by the phone: back, nothing opens', await still() === before && !await sheets() && !await lifted())
  await p.down(at.x, at.y); await p.wait(450); await p.run("window.dispatchEvent(new Event('blur'))"); await p.wait(700); ok('a call comes in while holding: back', await still() === before && !await lifted()); await p.up(); await p.wait(500); ok('and lifting the finger opens nothing', !await p.run("!!document.querySelector('[role=dialog]')"))
  for (const n of [0, 2, 5]) { await p.hold(await nth(n), 420); if (await sheets()) await p.tap('Close', 600) } ok('holding one after another: all in place', await still() === before)
  await p.drag(at, 0, -150, { first: 450, last: 800 }); const moved = await places(); ok('dragged somewhere else, none on top of another', new Set(Object.values(moved)).size === Object.keys(moved).length && await still() !== before)
})
await step(p, 'note', async () => {
  await p.tap('Food', 700); await p.tap('5', 60)
  for (const [name, height, top] of [['covered', 470, 0], ['covered and moved down', 470, 118], ['with a row of words', 430, 40]] as const) {
    const at = await p.find('Add a note'); await p.down(at.x, at.y); await p.up(); await keyboard(height, top); await p.wait(500)
    const f = await field(); ok(`keyboard ${name}: the note can be seen`, f.top > top && f.bottom <= top + height, JSON.stringify(f)); if (top === 0) await p.snap(`${S}touch-note.png`)
    await p.run('document.activeElement.blur()'); await keyboard(852); await p.wait(500); ok('and the page is whole again', await app() === '0,852', await app())
  }
  const at = await p.find('Add a note'); await p.down(at.x, at.y); await p.up(); await p.wait(200)
  // It slides up without telling.
  await p.run("Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>455})"); await p.wait(450); ok('a keyboard that says nothing is noticed too', (await field()).bottom <= 455)
  await p.type('tea'); await p.wait(200); ok('typing works', await p.run("document.activeElement.value") === 'tea')
  await p.run("document.querySelector('[role=dialog]').scrollTop=60;document.getElementById('app').scrollTop=60"); await p.wait(150); ok('a page pushed up comes back', await p.run("document.querySelector('[role=dialog]').scrollTop+document.getElementById('app').scrollTop") === 0)
  await p.run('document.activeElement.blur()'); await keyboard(852); await p.wait(500); await p.tap('Close', 600)
})
await step(p, 'rolling', async () => {
  const amount = () => p.run<string>("document.querySelector('[role=dialog] [aria-label^=\"₹\"]').innerText.replace(/\\s/g,'')")
  await p.tap('Food', 700); for (const k of ['1', '2', '3', '4', '5']) await p.tap(k, 0); await p.wait(30)
  ok('the right amount at once', await amount() === '₹12,345', await amount()); await p.snap(`${S}touch-roll.png`); await p.wait(700); await p.snap(`${S}touch-rolled.png`)
  await p.tap('Delete digit', 40); ok('one less at once', await amount() === '₹1,234', await amount()); await p.wait(500); ok('nothing left behind', await p.run("document.querySelectorAll('.gone').length") === 0)
  await p.tap('Point', 0); await p.tap('5', 0); await p.tap('Plus', 0); await p.tap('6', 50); ok('adding up', await amount() === '₹1,240.50', await amount())
  for (let i = 0; i < 12; i++) await p.tap('Delete digit', 0); await p.wait(400); ok('empty again', await amount() === '₹0', await amount()); await p.tap('Close', 600)
})
await step(p, 'delete category', async () => {
  const before = await places(), key = Object.keys(before)[2]!
  await p.hold(await nth(2), 500); await p.wait(400); await p.tap({ x: 196, y: 852 - 34 - 45 }, 900); await p.run("[...document.querySelectorAll('.sheet .scroll')].at(-1).scrollTop=1e6"); await p.wait(200)
  await p.tap(await p.run("[...document.querySelectorAll('button')].some(b=>b.innerText==='Remove for all')") ? 'Remove for all' : 'Remove category', 400); await p.tap('Remove', 0)
  let seen = 0; for (let i = 0; i < 14; i++) { if (await p.run("document.querySelectorAll('.leaving').length")) seen++; if (i === 7) await p.snap(`${S}touch-leaving.png`); await p.wait(50) }
  await p.wait(900); const after = await places()
  ok('it is swiped away', seen > 3, seen); ok('gone, and no picture left', !(key in after) && !await p.run("document.querySelectorAll('.leaving').length")); ok('no gap and nothing on top of another', new Set(Object.values(after)).size === Object.keys(after).length)
})
await step(p, 'delete in settings', async () => {
  await p.tap('Settings', 700); await p.tap('Categories', 700); const row = "css:.sheet .place", n = () => p.run<number>("document.querySelectorAll('.sheet .place').length"), first = await n(), at = await p.find(row)
  await p.drag(at, -140, 0); await p.tap('Remove', 400); await p.tap('Remove', 120); ok('swiped away there too', await p.run("document.querySelectorAll('.leaving').length") === 1); await p.snap(`${S}touch-settings.png`); await p.wait(900)
  const tops = await p.run<number[]>("[...document.querySelectorAll('.sheet .place')].map(e=>Math.round(e.getBoundingClientRect().top)).sort((a,b)=>a-b)"); ok('one row less, evenly spaced', await n() === first - 1 && tops.every((t, i) => !i || Math.abs(t - tops[i - 1]! - 63) < 2), tops)
  await p.run("document.querySelector('.shade').click()"); await p.wait(800)
})
await step(p, 'delete expense', async () => {
  await p.tap('History', 700); const keys = () => p.run<string[]>("[...document.querySelectorAll('.swipe')].map(e=>e.dataset.key)"), before = await keys()
  await p.drag('css:.swipe', -160, 0); await p.tap('Delete', 400); await p.tap('Delete', 150); ok('the line is swiped away', await p.run("document.querySelectorAll('.leaving').length") === 1); await p.snap(`${S}touch-history.png`); await p.wait(900)
  const after = await keys(); ok('exactly one is gone', before.filter(k => !after.includes(k)).length === 1); await p.tap('Undo', 700); ok('Undo brings it back', (await keys()).includes(before.find(k => !after.includes(k))!))
  await p.drag('css:.swipe', -160, 0); await p.tap('Delete', 400); await p.tap('Cancel', 400); ok('Cancel deletes nothing', (await keys()).length === before.length)
})
console.log('T problems:', p.problems); await p.close(); process.exit()
