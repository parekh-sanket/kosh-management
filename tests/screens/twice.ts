import { ok, openPhone, S, step, U } from './lib.ts'
// Taps that come twice, a second finger, and tapping something while the keyboard is up. The second tap was never meant for what is behind.
const at = (process.env.APP ?? U) + '?demo=6', now = <T>(p: Awaited<ReturnType<typeof openPhone>>, code: string) => p.run<T>(`(async()=>{const a=await import('/src/ui/app.ts');return ${code}})()`)
const phones = await Promise.all([0, 1, 2].map(() => openPhone(at))), [p, q, r] = phones as [Awaited<ReturnType<typeof openPhone>>, Awaited<ReturnType<typeof openPhone>>, Awaited<ReturnType<typeof openPhone>>]
const double = async (o: typeof p, what: string | { x: number; y: number }, gap = 110) => { const a = typeof what === 'string' ? await o.find(what) : what; await o.tap(a, gap); await o.tap(a, 900) }
const home = async (o: typeof p) => { await now(o, '(a.closePanel(),a.question.value=undefined,a.closeLayers(),a.entry.value=undefined,a.screen.value="Home",0)'); await o.wait(900) }
const middle = (o: typeof p, css: string) => o.run<{ x: number; y: number }>(`(()=>{const r=document.querySelector(${JSON.stringify(css)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
const taps = async () => {
  await step(p, 'close twice', async () => { await p.tap('Food', 800); await double(p, 'Close'); ok('X twice does not open Settings', !await now(p, 'a.layers.value.length')); await home(p) })
  await step(p, 'card twice', async () => {
    let bad = ''
    for (const n of [0, 2, 4, 6]) { await double(p, await p.run(`(()=>{const r=document.querySelectorAll('#app>.fill .place')[${n}].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), 60 + n * 20); const s = await p.run<string>("document.querySelector('[role=dialog]')?(document.querySelector('[role=dialog] [aria-label^=\"₹\"]').ariaLabel+' '+(document.querySelector('[role=dialog] input[type=text]').value||'')+' '+(document.activeElement.matches('input[type=text]')?'typing':'')).trim():'closed'"); if (s !== '₹0') bad += `${n}: ${s}; `; await home(p) }
    ok('a card twice only opens the page', !bad, bad)
  })
  await step(p, 'question twice', async () => {
    await p.tap('History', 800); for (const b of ['Cancel', 'Delete']) { await p.drag('css:.swipe', -160, 0); await p.tap('Delete', 500); await double(p, b); ok(`${b} twice opens nothing behind`, !await now(p, '!!a.entry.value')); await now(p, '(a.entry.value=undefined,0)'); await p.wait(500) }
    await p.hold('css:.swipe button', 700); await double(p, { x: 20, y: 600 }); ok('beside a menu twice opens nothing behind', !await now(p, '!!a.entry.value||!!a.panel.value')); await home(p)
  })
  await step(p, 'settings twice', async () => { await p.tap('Settings', 800); const look = await now(p, 'a.settings.appearance.value'); await double(p, 'Appearance', 330); ok('a row twice changes nothing', await now(p, 'a.settings.appearance.value') === look); await now(p, `(a.settings.appearance.value='${look}',0)`); await home(p) })
  await step(p, 'tab twice', async () => {
    await now(p, '(a.show(a.store.active("people")[1].id),0)'); await p.wait(300); const who = await now(p, 'a.person.value'); await double(p, 'History', 120); ok('another tab twice keeps the person', await now(p, 'a.person.value') === who)
    await double(p, 'History', 120); ok('the open tab twice still goes back to the first', await now(p, 'a.person.value') === null || await now(p, 'a.person.value===undefined')); await home(p)
  })
}
const fingers = async () => {
  await step(q, 'second finger', async () => {
    const t = (type: string, ...points: [number, number, number][]) => q.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) })
    await q.tap('Settings', 800); await t('touchStart', [150, 130, 1]); for (let y = 140; y < 220; y += 10) { await t('touchMove', [150, y, 1]); await q.wait(16) } await t('touchStart', [150, 210, 1], [300, 600, 2]); await q.wait(40); await t('touchEnd', [150, 210, 1]); await t('touchEnd'); await q.wait(900)
    const s = await q.run<string>("(()=>{const e=document.querySelector('.sheet');return e?String(Math.round(e.getBoundingClientRect().top)):'closed'})()"); ok('a page pulled with two fingers does not hang', s === '67' || s === 'closed', s); await home(q)
  })
  await step(q, 'hold and slide', async () => {
    await q.tap('History', 800); const a = await middle(q, '.swipe button'); await q.down(a.x + 60, a.y); await q.wait(650); for (let i = 1; i < 12; i++) { await q.moveTo(a.x + 60 - i * 14, a.y); await q.wait(16) } await q.up(); await q.wait(500)
    ok('sliding after a hold opens no line behind', !await q.run("[...document.querySelectorAll('.swipe .front')].some(e=>e.style.transform)")); await home(q)
  })
  await step(q, 'one page after another', async () => {
    await q.hold(await middle(q, '#app>.fill .place'), 600); await q.wait(500); await q.run("[...document.querySelectorAll('.sheet button')].find(b=>/^Edit /.test(b.innerText)).click()")
    const dark: number[] = []; for (let i = 0; i < 16; i++) { dark.push(await q.run<number>("[...document.querySelectorAll('.shade')].reduce((s,e)=>{const c=getComputedStyle(e);return Math.max(s,c.backgroundColor==='rgba(0, 0, 0, 0)'?0:+c.opacity)},0)")); await q.wait(30) }
    ok('the page behind stays dark', dark.slice(3).every((d, i, all) => !i || Math.abs(d - all[i - 1]!) < .6), dark.map(d => d.toFixed(1)).join()); await home(q)
  })
}
const typing = async () => {
  await step(r, 'icon while typing', async () => {
    await r.tap('Settings', 800); await now(r, '0'); await r.run("[...document.querySelectorAll('.sheet button')].find(b=>/^Categories/.test(b.innerText)).click()"); await r.wait(700); await r.tap('css:.sheet .place button', 900)
    await r.tap('Search icons', 300); await r.type('milk'); await r.wait(400); const name = await r.run<string>("[...document.querySelectorAll('.sheet button[aria-pressed]')].filter(b=>b.style.height==='64px')[0].ariaLabel"); await r.tap(name, 600)
    ok('an icon tapped while searching is chosen', await r.run(`!!document.querySelector('.sheet button[aria-label="${name}"][aria-pressed=true]')||[...document.querySelectorAll('.sheet button[aria-pressed=true]')].some(b=>b.ariaLabel==='${name}')`)); await home(r)
  })
  await step(r, 'note while typing', async () => { await r.tap('Food', 800); await r.tap('Add a note', 300); await r.type('ch'); await r.wait(300); await r.tap('Chai', 700); ok('a note tapped while typing is used', await r.run("document.querySelector('[role=dialog] input[type=text]').value") === 'Chai'); await home(r) })
  await step(r, 'new person', async () => {
    await r.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:()=>true})" }); await r.reload(); await r.wait(500)
    await r.tap('Settings', 800); await r.run("[...document.querySelectorAll('.sheet button')].find(b=>/^People/.test(b.innerText)).click()"); await r.wait(700); await r.tap('Add person', 2200); ok('a new person: the page keeps its full height', await r.run("document.getElementById('app').offsetHeight") === 852, await r.run("document.getElementById('app').offsetHeight")); await r.snap(`${S}twice-person.png`)
  })
}
await Promise.all([taps(), fingers(), typing()])
console.log('V problems:', phones.flatMap(o => o.problems)); await Promise.all(phones.map(o => o.close())); process.exit()
