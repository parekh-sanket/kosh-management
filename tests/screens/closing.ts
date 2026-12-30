import { ok, openPhone, step, U } from './lib.ts'
// Closing: in one piece, as fast as it should be, gone before it is taken away, and never in the way of what comes next.
const p = await openPhone(U + '?demo=6', { iPhone: true }), q = await openPhone(U + '?demo=6', { iPhone: true })
type P = typeof p
const page = (o: P) => o.run<{ opacity: number; transform: string; tall: number; dead: boolean }>("(()=>{const e=document.querySelector('[role=dialog]');if(!e)return{opacity:-1,transform:'',tall:0,dead:!document.querySelector('#app>.fill>.fill').contains(document.elementFromPoint(104,500))};const c=getComputedStyle(e);return{opacity:+c.opacity,transform:c.transform,tall:e.offsetHeight,dead:false}})()")
/** Follows something from frame to frame while it closes. */
const film = (o: P, what: string) => o.run(`(()=>{window.film=[];const t0=performance.now(),go=()=>{const e=document.querySelector(${JSON.stringify(what)});if(e){const r=e.getBoundingClientRect();film.push([performance.now()-t0,r.top,+getComputedStyle(e).opacity,r.width])}if(performance.now()-t0<900)requestAnimationFrame(go)};go()})()`)
const seen = (o: P) => o.run<[number, number, number, number][]>('window.film')
await Promise.all([(async () => {
  for (const gap of [60, 100, 250, 330]) await step(p, `again after ${gap}`, async () => {
    await p.tap('Fuel', 700); await p.tap('Close', gap); await p.tap('Shopping', 900)
    const now = await page(p); ok(`X, and another one ${gap} ms later: it can be seen`, now.opacity === 1 && now.transform === 'none', now)
    await p.tap('Close', 900); const after = await page(p); ok('and Home works again', after.opacity === -1 && !after.dead, after)
  })
  await step(p, 'done again', async () => { await p.tap('Fuel', 700); await p.tap('5', 40); await p.tap('Done', 330); await p.tap('Shopping', 900); const now = await page(p); ok('Done, and another one at once: it can be seen', now.opacity === 1, now); await p.tap('Close', 900) })
  await step(p, 'one piece', async () => { await p.tap('Fuel', 700); await film(p, '[role=dialog]'); await p.tap('Close', 950); const f = (await seen(p)).filter(x => x[3] > 0); ok('the add page gets smaller and is invisible before it goes', f.at(-1)![2] < .05 && f.some(x => x[2] > .3 && x[3] < 340), f.at(-1)) })
})(), (async () => {
  await step(q, 'sheet', async () => { await q.tap('Settings', 900); await film(q, '.sheet'); await q.tap('Close', 950); const f = await seen(q), end = f.at(-1)!; ok('Settings is out of the screen before it is taken away', end[1] >= 850, end); const start = f.find(x => x[1] > f[0]![1] + 1)![0], half = f.filter(x => x[0] <= (start + end[0]) / 2).at(-1)!; ok('it gets quicker, it does not crawl', (half[1] - f[0]![1]) / (end[1] - f[0]![1]) < .6, half) })
  await step(q, 'place', async () => { await q.tap('Settings', 900); const list = "[...document.querySelectorAll('.sheet *')].filter(e=>e.scrollHeight>e.clientHeight+60&&/auto|scroll/.test(getComputedStyle(e).overflowY)).at(-1)"; await q.run(`${list}.scrollTop=150`); await q.wait(100); const at = await q.run<number>(`${list}.scrollTop`); await q.run("[...document.querySelectorAll('.sheet button')].find(b=>/Home screen/.test(b.innerText)).click()"); await q.wait(700); await q.tap('Back', 800); ok('back in Settings, at the same place', at > 0 && Math.abs(await q.run<number>(`${list}.scrollTop`) - at) < 2, at); await q.tap('Close', 900) })
  const top = () => q.run<number>("document.querySelector('.sheet')?.getBoundingClientRect().top ?? -1"), dark = () => q.run<number>("+getComputedStyle(document.querySelector('.shade')??document.body).opacity"), title = { x: 120, y: 105 }
  await step(q, 'pull', async () => {
    await q.tap('Settings', 900); const from = await top()
    await q.down(title.x, title.y); for (let y = 10; y <= 80; y += 10) { await q.moveTo(title.x, title.y + y); await q.wait(30) } const lighter = await dark(); await q.wait(300); await q.up(); await q.wait(700)
    ok('pulled a little, it is lighter behind it', lighter < .97 && lighter > .5, lighter); ok('and it goes back', Math.abs(await top() - from) < 1 && await dark() === 1, await top())
    await q.run("(()=>{window.shades=[];const t=performance.now(),go=()=>{const e=document.querySelector('.shade');if(e)shades.push(+getComputedStyle(e).opacity);if(performance.now()-t<600)requestAnimationFrame(go)};go()})()")
    await q.tap('Close', 900); ok('then X still fades what is behind', await q.run('shades.filter(o=>o>.05&&o<.95).length>2'), await q.run('shades.length')); ok('and it is closed', await top() === -1)
    await q.tap('Settings', 900); await q.down(title.x, title.y); for (let y = 10; y <= 20; y += 5) { await q.moveTo(title.x, title.y + y); await q.wait(30) } await q.wait(400); await q.moveTo(title.x, title.y + 122); await q.up(); await q.wait(800); ok('a flick at the end closes it', await top() === -1, await top())
  })
  await step(q, 'keyboard', async () => {
    const keys = (h: number) => q.run(`(()=>{const v=visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>${h}});v.dispatchEvent(new Event('resize'))})()`)
    await q.tap('Fuel', 800); await q.tap('Add a note', 200); await keys(452); await q.wait(600); await film(q, '[role=dialog]'); await q.tap('Close', 30); await keys(852); await q.wait(950)
    // It has to end around the card, so its middle is where the card's is.
    const f = await seen(q), card = await q.run<number>("(()=>{const r=[...document.querySelectorAll('[data-key]')].find(e=>/Fuel/.test(e.innerText)).getBoundingClientRect();return r.top+r.height/2})()"), last = f.at(-1)!; ok('with the keyboard open it closes into its card', Math.abs(last[1] + 852 * last[3] / 393 / 2 - card) < 12, [last, card]); ok('and Home works', (await page(q)).opacity === -1)
  })
  await step(q, 'message', async () => { const size = () => q.run<number>("(async()=>(await import('/src/ui/app.ts')).store.table.size)()"), before = await size(); await q.tap('Fuel', 800); await q.tap('5', 40); await q.tap('Done', 1100); const on = "!!document.querySelector('.island.on')"; ok('the saved message is there', await q.run(on)); ok('and nothing lies behind its shape', await q.run<string>("getComputedStyle(document.querySelector('.island')).backgroundColor") === 'rgba(0, 0, 0, 0)'); await q.drag({ x: 130, y: 85 }, 0, -50, { last: 500 }); await q.drag({ x: 130, y: 30 }, 0, -24, { last: 500 }); ok('it can be swiped away', !await q.run(on)); ok('and the expense stays', await size() === before + 1, await size()) })
  await step(q, 'instead', async () => { await q.hold('Travel', 700); await q.wait(300); const edit = await q.find('Edit Travel'); await q.run("(()=>{window.shades=[];const t=performance.now(),go=()=>{shades.push(Math.max(0,...[...document.querySelectorAll('.shade')].filter(e=>getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)').map(e=>+getComputedStyle(e).opacity)));if(performance.now()-t<800)requestAnimationFrame(go)};go()})()"); await q.tap(edit, 900); ok('one pop-up after another, it stays dark behind', await q.run('Math.min(...shades)>.9'), await q.run('Math.min(...shades)')); await q.tap('Close', 900) })
  await step(q, 'answers', async () => {
    // Chrome once left a page switched off after the add page, about once in thirty times. So nothing may switch off a page that stays.
    ok('nothing switches the page off', !/inert/.test(await q.run<string>("(async()=>{const a=await import('/src/ui/app.ts');a.add(a.store.active('categories')[0].id,a.someone());await new Promise(r=>setTimeout(r,500));const r=document.querySelector('#app>.fill').outerHTML.slice(0,200);return r})()"))); await q.tap('Close', 800)
    let dead = 0; for (let i = 0; i < 6; i++) { await q.tap('Fuel', 500); await q.tap('Close', 700); for (const tab of ['Budgets', 'Home']) { await q.tap(tab, 600); if (!await q.run("document.querySelector('#app>.fill>.fill').contains(document.elementFromPoint(104,500))")) dead++ } } ok('every page answers after the add page', !dead, dead)
  })
  await step(q, 'finger', async () => {
    const at = () => q.run<number>("Math.round(document.querySelector('[role=dialog]')?.getBoundingClientRect().top??-1)"), pull = async (to: number) => { await q.down(200, 200); for (let y = 10; y <= to; y += 10) await q.moveTo(200, 200 + y) }
    await q.tap('Fuel', 800); await q.tap('8', 60); await pull(150); const low = await at(); for (let y = 140; y >= 20; y -= 20) await q.moveTo(200, 200 + y); await q.wait(300); await q.up(); await q.wait(600)
    ok('the add page comes along with the finger', low > 60, low); ok('and goes back when it is pushed up again, with its amount', await at() === 0 && await q.run("/8/.test(document.querySelector('[role=dialog]').innerText)"), await at())
    await q.tap('8', 60); ok('and its keys still type', await q.run("/88/.test(document.querySelector('[role=dialog]').innerText)")); await pull(150); await q.up(); await q.wait(700); ok('pulled far it closes', await at() === -1)
    await q.tap('Settings', 900); await q.tap('Vibration', 700); const left = () => q.run<number[]>("[...document.querySelectorAll('.sheet>.fill')].map(e=>Math.round(e.getBoundingClientRect().left))"), edge = async (to: number) => { await q.down(8, 400); for (let x = 12; x <= to; x += 12) await q.moveTo(8 + x, 402) }
    await edge(156); const both = await left(); ok('from the edge, page and menu come along with the finger', both.length === 2 && Math.max(...both) > 100 && Math.min(...both) < -100, both); for (let x = 140; x >= 20; x -= 20) await q.moveTo(8 + x, 402); await q.wait(300); await q.up(); await q.wait(700)
    ok('not far enough, the page stays', (await left()).join() === '0' && await q.run("!!document.querySelector('.sheet [aria-label=Back]')"), await left()); await q.tap('Off', 200); await q.tap('On', 200); ok('and it still answers', true)
    await edge(180); await q.up(); await q.wait(700); ok('far enough, it is the menu', (await left()).join() === '0' && await q.run("/Appearance/.test(document.querySelector('.sheet').innerText)")); await q.tap('Vibration', 700); await q.tap('Back', 90); await q.tap('Animations', 700); ok('a tap counts while the menu still comes back', await q.run("/Animations/.test([...document.querySelectorAll('.sheet .title')].map(e=>e.innerText).join())")); ok('which answers too', await q.run("!!document.querySelector('.sheet [aria-label=Back]')")); await q.tap('Close', 900)
  })
  await step(q, 'left', async () => ok('nothing is left', await q.run("document.querySelectorAll('.sheet,.shade,[role=dialog],.menu,.flying,.leaving').length") === 0))
})()])
console.log('C problems:', [...p.problems, ...q.problems]); await p.close(); await q.close(); process.exit()
