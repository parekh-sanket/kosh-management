import { ok, openPhone, U } from './lib.ts'
// Finds what changes on the screen without any movement: does something, and looks whether anything moved right after.
const at = (process.env.APP ?? U) + '?demo=6', open = () => openPhone(at)
type P = Awaited<ReturnType<typeof open>>
/** Presses the first button whose name starts like this, in whatever is open on top. */
const press = (p: P, start: string, where = '') => p.run(`(()=>{const start=${JSON.stringify(start)},where=${JSON.stringify(where)},all=s=>[...document.querySelectorAll(s)],at=where?document.querySelector(where):all('.ask:not(.closing)').at(-1)||all('.menu:not(.closing)').at(-1)||all('#app>.fill:not(.closing)>.sheet').at(-1)||all('[role=dialog][aria-modal=true]').at(-1)||document.querySelector('#app>.fill');const named=b=>(b.ariaLabel||b.innerText||'').replace(/\\s+/g,' ').trim(),can=[...at.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.closest('[inert]'));const b=can.find(b=>named(b)===start)||can.find(b=>named(b).startsWith(start));if(!b)throw new Error('no '+start+' among '+[...at.querySelectorAll('button')].map(b=>b.ariaLabel||b.innerText).join('/').replace(/\\s+/g,' ').slice(0,200));b.scrollIntoView({block:'nearest'});b.click()})()`)
const watch = async (p: P, name: string, act: () => Promise<unknown>) => {
  await p.wait(900)
  await p.run(`(()=>{window.before=document.getElementById('app').innerText+document.querySelectorAll('#app *').length;window.seen=new Set();const old=new Set(document.getAnimations()),t0=performance.now();(function look(){for(const a of document.getAnimations())if(!old.has(a)&&!(a.effect?.target?.closest('.press')&&a instanceof CSSTransition&&a.effect.target.matches('.press')&&a.transitionProperty==='transform'))seen.add((a.animationName||a.transitionProperty||'moves')+' '+String(a.effect.target?.className?.baseVal??a.effect.target?.className??'').slice(0,24));if(performance.now()-t0<450)requestAnimationFrame(look)})()})()`)
  try { await act() } catch (e) { console.log('FAIL ', name, String(e).split('\n')[0]); return }
  await p.wait(500); const r = await p.run<{ changed: boolean; seen: string[] }>("({changed:before!==document.getElementById('app').innerText+document.querySelectorAll('#app *').length,seen:[...seen]})")
  ok(`${name} moves`, !r.changed || r.seen.length > 0, 'nothing moved'); if (process.argv[2]) console.log('       ', r.changed ? '' : '(same)', r.seen.slice(0, 7).join(' | '))
}
const [a, b, c, d] = await Promise.all([open(), open(), open(), open()]) as [P, P, P, P]
await Promise.all([(async () => {
  for (const tab of ['Overview', 'Budgets', 'History', 'Home']) await watch(a, `to ${tab}`, () => press(a, tab, '.tabbar'))
  await watch(a, 'another person', async () => { await press(a, 'Person'); await a.wait(400); await press(a, 'Wife') })
  await watch(a, 'open the add page', () => press(a, 'Food')); await watch(a, 'to the note', () => a.tap('Add a note', 0)); await watch(a, 'back from the note', () => a.run('document.activeElement.blur()'))
  await watch(a, 'a suggested note', () => press(a, 'Chai')); await watch(a, 'another category', async () => { await press(a, 'Food'); await a.wait(400); await press(a, 'Travel') }); await watch(a, 'close it', () => press(a, 'Close'))
})(), (async () => {
  await press(b, 'History', '.tabbar'); for (const n of ['Earlier', 'Later']) await watch(b, `history ${n}`, () => press(b, n))
  await watch(b, 'a category', () => press(b, 'Food')); await watch(b, 'all again', () => press(b, 'All')); await watch(b, 'open search', () => press(b, 'Search')); await watch(b, 'close search', () => press(b, 'Close search'))
  await watch(b, 'delete', async () => { await b.run("document.querySelector('.swipe button').click()"); await b.wait(800); await press(b, 'Delete'); await b.wait(400); await press(b, 'Delete') }); await watch(b, 'undo', () => press(b, 'Undo', '.island'))
  await watch(b, 'a list', () => press(b, 'Showing')); await watch(b, 'its choice', () => press(b, 'This year'))
})(), (async () => {
  await press(c, 'Overview', '.tabbar'); await watch(c, 'overview earlier', () => press(c, 'Earlier')); await c.wait(500); for (const n of ['Show all', 'Show less']) await watch(c, n, () => press(c, n))
  await press(c, 'Budgets', '.tabbar'); await watch(c, 'new budget', () => press(c, 'New budget')); await watch(c, 'its category', () => press(c, 'Gifts')); await watch(c, 'its length', async () => { await press(c, 'How long'); await c.wait(300); await press(c, 'Yearly') }); await c.tap('7', 50); await c.tap('0', 50); await c.tap('0', 50); await watch(c, 'saving a budget', () => c.tap('Save', 0))
  await watch(c, 'can I buy it', () => press(c, 'Can I buy it?')); await watch(c, 'its answer', async () => { await c.tap('9', 0); await c.tap('9', 0) })
})(), (async () => {
  await watch(d, 'settings', () => press(d, 'Settings')); await watch(d, 'categories', () => press(d, 'Categories')); await watch(d, 'another person there', () => press(d, 'Wife')); await watch(d, 'open one', () => d.run("document.querySelector('.sheet .place button').click()")); await watch(d, 'its icon', () => d.run("[...document.querySelectorAll('.sheet button[aria-pressed=false]')].filter(b=>b.style.height==='64px')[2].click()")); await watch(d, 'its colour', () => d.run("[...document.querySelectorAll('.sheet button[aria-label=Colour][aria-pressed=false]')][3].click()")); await watch(d, 'saving it', () => press(d, 'Save'))
  await watch(d, 'back', () => press(d, 'Back')); await watch(d, 'overview order', () => press(d, 'Overview screen')); await watch(d, 'hide a section', () => d.run("document.querySelector('.sheet .fill:not([inert]) .place button, .sheet .place button').click()")); await d.wait(600); await d.wait(600); await press(d, 'Back'); await d.wait(700); await watch(d, 'payments', () => press(d, 'Ways to pay')); await watch(d, 'a new one', async () => { await press(d, 'Add'); await d.wait(700); await d.tap('Name', 100); await d.type('Wallet'); await press(d, 'Save') })
  await d.wait(600); await press(d, 'Back'); await d.wait(500); await watch(d, 'home layout', () => press(d, 'Home screen')); await watch(d, 'three in a row', () => press(d, '3')); await d.wait(600); await press(d, 'Back'); await d.wait(500); await press(d, 'Appearance'); await watch(d, 'light', () => press(d, 'Light'))
})()])
console.log('W problems:', [a, b, c, d].flatMap(p => p.problems)); await Promise.all([a, b, c, d].map(p => p.close())); process.exit()
