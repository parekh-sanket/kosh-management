import { ok, openPhone, S, step, U } from './lib.ts'
// Tapping a field: the keyboard slides over a page that stays as it is.
const p = await openPhone(U + '?demo=6')
const see = (height: number, top = 0) => p.run(`(()=>{const v=visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>${height}});Object.defineProperty(v,'offsetTop',{configurable:true,get:()=>${top}});v.dispatchEvent(new Event('resize'))})()`)
/** Every frame for a while: how high the page is, and where the note, the amount and the top row are. */
const film = (ms = 900) => p.run(`(()=>{window.seen=[];const t=performance.now(),y=e=>e?Math.round(e.getBoundingClientRect().top*10)/10:-1,go=()=>{const d=document.querySelector('[role=dialog]'),i=document.querySelector('[role=dialog] input[aria-label="Add a note"]');seen.push([document.getElementById('app').getBoundingClientRect().height,y(i),y(d?.querySelector('[aria-label^="₹"]')),y(d?.querySelector('button[aria-label=Close]')),d?.querySelectorAll('button').length??0]);if(performance.now()-t<${ms})requestAnimationFrame(go)};go()})()`)
/** On an iPhone an unseen switch lies over every key, so they are found by their place. */
const key = async (k: string) => p.tap(await p.run<{ x: number; y: number }>(`(()=>{const r=document.querySelector('[role=dialog] button[aria-label="${k}"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), 150)
type Frame = [number, number, number, number, number]
const seen = () => p.run<Frame[]>('seen'), column = (f: Frame[], i: number) => f.map(x => x[i]!), far = (a: number[]) => Math.max(...a) - Math.min(...a), jump = (a: number[]) => Math.max(...a.slice(1).map((v, i) => Math.abs(v - a[i]!)))
const iphone = "Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:()=>true})"
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: iphone }); await p.reload(); await p.wait(500)
for (const [name, height] of [['a keyboard as high as the keypad', 516], ['a keyboard with a bar on top', 471], ['a very high keyboard', 420]] as const) await step(p, name, async () => {
  await p.tap('Food', 800); await key('5')
  for (const again of [false, true]) {
    await film(); await p.tap('Add a note', 230); await see(height); await p.wait(850)
    const f = await seen(), when = `${name}${again ? ', the second time' : ''}`
    ok(`${when}: the page stays as high as it is`, far(column(f, 0)) === 0); ok(`${when}: the top row does not move`, far(column(f, 3)) < 1)
    if (again || height !== 420) ok(`${when}: the note moves no more than needed`, far(column(f, 1)) <= Math.max(0, 491 + 8 - height) + (again ? 2 : 50), far(column(f, 1)))
    ok(`${when}: nothing jumps`, jump(column(f, 1)) < 22 && jump(column(f, 2)) < 22, [jump(column(f, 1)), jump(column(f, 2))])
    ok(`${when}: the note can be seen`, await p.run('document.activeElement.getBoundingClientRect().bottom') <= height); await p.snap(`${S}keyboard-${height}.png`)
    await film(); await p.tap('Finish note', 30); await see(852); await p.wait(900); const b = await seen()
    ok(`${when}: and back without a jump`, far(column(b, 0)) === 0 && jump(column(b, 1)) < 22 && b.at(-1)![1] === f[0]![1], [jump(column(b, 1)), b.at(-1), f[0]])
    ok(`${when}: the keypad is there again`, await p.run("getComputedStyle(document.querySelector('.beneath')).opacity") === '1')
  }
  await key('6'); ok(`${name}: and types`, /56/.test(await p.run("document.querySelector('[role=dialog] [aria-label^=\"₹\"]').ariaLabel"))); await p.tap('Close', 700)
})
await step(p, 'the tick', async () => {
  await p.tap('Food', 800); await p.wait(300)
  const look = (ms: number) => p.run(`(()=>{window.parts=[];const t=performance.now(),go=()=>{const i=document.querySelector('[role=dialog] input[aria-label="Add a note"]'),f=i.parentElement,k=f.querySelector('.finish'),r=e=>e.getBoundingClientRect(),a=r(f),b=r(i),c=r(k);parts.push([b.x-a.x,b.width,Math.round((c.x+c.width/2-a.x)*10)/10,+getComputedStyle(k).opacity,c.width]);if(performance.now()-t<${ms})requestAnimationFrame(go)};go()})()`)
  for (const [name, act] of [['comes', () => p.tap('Add a note', 60)], ['goes', () => p.run('document.activeElement.blur()')]] as const) {
    await look(700); await act(); await see(name === 'comes' ? 471 : 852); await p.wait(800); const f = await p.run<number[][]>('parts'), of = (i: number) => f.map(x => x[i]!)
    ok(`the tick ${name}: the field keeps its place and width`, far(of(0)) < .5 && far(of(1)) < .5, [far(of(0)), far(of(1))]); ok(`the tick ${name}: it stays in its place`, far(of(2)) < .5, far(of(2)))
    const o = of(3), up = o.slice(1).every((v, i) => name === 'comes' ? v >= o[i]! - .001 : v <= o[i]! + .001); ok(`the tick ${name}: softly, in one go`, up && o.some(v => v > .05 && v < .95), o)
  }
  await p.tap('Add a note', 60); await see(471); await p.type('tea'); await p.wait(500)
  const x = () => p.run<number[]>("(()=>{const f=document.querySelector('[role=dialog] input[aria-label=\"Add a note\"]').parentElement.getBoundingClientRect(),c=document.querySelector('[role=dialog] button[aria-label=Clear]').getBoundingClientRect(),k=document.querySelector('.finish').getBoundingClientRect();return [f.right-c.right,k.left-c.right]})()")
  ok('clearing is beside the tick while typing', (await x())[1]! >= 0, await x()); await p.tap('Finish note', 60); await see(852); await p.wait(600); ok('and at the end afterwards', Math.abs((await x())[0]! - 5) < 3, await x()); await p.snap(`${S}keyboard-tick.png`)
  await p.tap('Clear', 200); ok('it clears', await p.run("document.querySelector('[role=dialog] input[aria-label=\"Add a note\"]').value") === ''); await p.tap('Close', 700)
})
await step(p, 'pop-ups', async () => {
  await p.run("[...document.querySelectorAll('button')].find(b=>b.ariaLabel==='Add a category').click()"); await p.wait(700); await p.tap('New category', 900)
  for (const at of ['input[aria-label=Name]', 'input[aria-label^="Search icons"]']) {
    await p.run(`[...document.querySelectorAll('.sheet ${at}')].at(-1).focus()`); await p.wait(200); await see(471); await p.wait(700)
    const r = await p.run("(()=>{const f=document.activeElement.getBoundingClientRect(),s=[...document.querySelectorAll('.sheet')].at(-1),b=s.getBoundingClientRect(),x=[...s.querySelectorAll('button')].find(b=>b.innerText.trim()==='Save').getBoundingClientRect();return [f.top,f.bottom,b.bottom,x.bottom]})()"); ok(`${at}: seen, with Save above the keyboard, and the pop-up goes on behind it`, r[0] > 60 && r[1] < 471 && r[2] === 852 && r[3] <= 471 && r[3] > 440, r); await p.snap(`${S}keyboard-sheet.png`)
    await p.run('document.activeElement.blur()'); await see(852); await p.wait(700)
  }
  for (let i = 0; i < 2; i++) { await p.run("[...document.querySelectorAll('.sheet button[aria-label=Close]')].at(-1)?.click()"); await p.wait(800) }
})
console.log('K problems:', p.problems); await p.close(); process.exit()
