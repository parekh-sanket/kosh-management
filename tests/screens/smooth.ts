import { ok, openPhone, U } from './lib.ts'
// Watches everything that moves, frame by frame, also when it is interrupted halfway by a quick finger. Reports what jumps, what
// vanishes while it can still be seen, and what an iPhone would have to move by itself, which stutters.
// node tests/screens/smooth.ts full: with the numbers.
const full = process.argv.includes('full'), open = () => openPhone(U + '?demo=6')
type P = Awaited<ReturnType<typeof open>>
const record = `(()=>{
  const names='.sheet,.menu,.ask,.island,.slider,.flick,.front,[role=dialog],#app>.fill>.fill,.sheet>.fill,[data-key]',ids=new WeakMap;let n=0
  const id=e=>{if(!ids.has(e))ids.set(e,(e.dataset.key?'card ':'')+(String(e.className).split(' ').slice(0,2).join('.')||e.tagName)+'#'+ ++n);return ids.get(e)}
  const seen=e=>{let o=1;for(let x=e;x&&x.id!=='app';x=x.parentElement)o*=+getComputedStyle(x).opacity;return o}
  window.watch=()=>{window.frames=[];window.heavy=new Set;window.go=true;const me=window.run={};const tick=()=>{if(!go||window.run!==me)return;const t=document.timeline.currentTime;if(frames.length&&t-frames.at(-1)[0]<4){requestAnimationFrame(tick);return}const all={};for(const e of document.querySelectorAll(names)){const r=e.getBoundingClientRect();all[id(e)]=[r.x+r.width/2,r.y+r.height/2,r.width,r.height,seen(e)]}
    for(const a of document.getAnimations()){if(a.playState!=='running'||!a.effect)continue;const own=a.effect.getKeyframes(),bad=own.flatMap(Object.keys).filter(k=>/^(width|height|clipPath|top|left|bottom|right|margin|padding|gridTemplate)/.test(k)),el=a.effect.target;if(bad.length)heavy.add([...new Set(bad)].join('+')+' of '+(String(el.className?.baseVal??el.className).slice(0,20)||el.tagName))}
    frames.push([t,all]);requestAnimationFrame(tick)};tick()}
  window.judge=()=>{go=false;const out=[],keys=new Set(frames.flatMap(f=>Object.keys(f[1])));for(const k of keys){const s=frames.map(f=>[f[0],f[1][k]]);
    for(let i=1;i<s.length-1;i++){const[a,b,c]=[s[i-1],s[i],s[i+1]];if(b[0]-a[0]>45)continue
      if(a[1]&&!b[1]&&a[1][4]>.2&&a[1][1]-a[1][3]/2<innerHeight-24&&a[1][1]+a[1][3]/2>24&&a[1][0]-a[1][2]/2<innerWidth-24&&a[1][0]+a[1][2]/2>24&&!frames.slice(i,i+3).some(f=>f[1][k])){const twin=Object.entries(frames[i][1]).some(([q,v])=>!frames[i-1][1][q]&&Math.hypot(v[0]-a[1][0],v[1]-a[1][1])<90);if(!twin&&!/^(card|slider|front)/.test(k))out.push(k+' vanishes at '+a[1][4].toFixed(2))}
      if(!a[1]||!b[1]||!c[1])continue
      const d=(p,q)=>Math.max(Math.hypot(p[1][0]-q[1][0],p[1][1]-q[1][1]),Math.abs(p[1][2]-q[1][2])),before=i>1&&s[i-2][1]?d(s[i-2],a):0,now=d(a,b),after=d(b,c)
      /* Other things came in its place: that is another page or list, and no jump. */if(b[1][4]<a[1][4]-.12||b[1][4]<.55&&/^(fill#|card|front)/.test(k)||/^(card|front)/.test(k)&&Object.keys(frames[i][1]).length!==Object.keys(frames[i-1][1]).length&&!document.querySelector('.leaving'))continue;if(b[1][4]>.15&&a[1][4]>.15&&now>Math.max(30,b[1][3]*.08)&&now>2.4*Math.max(before,after))out.push(k+' jumps '+Math.round(now)+' px ('+Math.round(before)+', '+Math.round(after)+')')
      const o=(p,q)=>Math.abs(p[1][4]-q[1][4]),ob=i>1&&s[i-2][1]?o(s[i-2],a):0;if(!/^(fill#|card|front)/.test(k)&&o(a,b)>.4&&o(a,b)>2.4*Math.max(ob,o(b,c)))out.push(k+' flashes '+a[1][4].toFixed(2)+' to '+b[1][4].toFixed(2))}}
    return [[...new Set(out)],[...heavy]]}
})()`
const heavy = new Set<string>()
async function see(p: P, name: string, act: () => Promise<any>, ms = 900) {
  try {
    await p.run(record); await p.run('watch()'); await act(); await p.wait(ms)
    const [found, slow] = await p.run<[string[], string[]]>('judge()'); for (const h of slow) heavy.add(h)
    ok(name, !found.length, found.slice(0, full ? 9 : 3).join(' | '))
  } catch (e) { console.log('FAIL ', name, String(e).split('\n')[0]) }
}
/** Straight in the page, because a finger from outside comes too late for the middle of a movement. */
const both = (p: P, first: string, ms: number, then: string) => p.run(`(async()=>{const hit=n=>{const all=[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.closest('[inert]')),name=b=>(b.ariaLabel||b.innerText||'').replace(/\\s+/g,' ').trim(),b=n.startsWith('css:')?document.querySelector(n.slice(4)):all.reverse().find(b=>name(b)===n)||all.find(b=>name(b).startsWith(n));if(!b)throw new Error('no '+n);const r=b.getBoundingClientRect(),at={bubbles:true,cancelable:true,isPrimary:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2};b.dispatchEvent(new PointerEvent('pointerdown',at));b.dispatchEvent(new PointerEvent('pointerup',at));b.dispatchEvent(new MouseEvent('click',at))};hit(${JSON.stringify(first)});await new Promise(r=>setTimeout(r,${ms}));${then ? `hit(${JSON.stringify(then)})` : ''}})()`)
/** Whatever is still open is closed, so one step cannot spoil the next. */
const shut = async (p: P) => { for (let i = 0; i < 3; i++) if (await p.run("!!document.querySelector('.sheet,[role=dialog]')")) await p.tap('Close', 700).catch(() => {}) }
const [a, b, c] = await Promise.all([open(), open(), open()]) as [P, P, P]
await Promise.all([(async () => {
  for (const ms of [60, 130, 220]) {
    await see(a, `add page closed ${ms} ms after opening`, () => both(a, 'Fuel', ms, 'Close')); await a.wait(300)
    await see(a, `add page opened again ${ms} ms after closing`, async () => { await both(a, 'Fuel', 900, 'Close'); await a.wait(ms); await both(a, 'Shopping', 0, '') }); await shut(a)
    await see(a, `list of people closed ${ms} ms after opening`, () => both(a, 'Person', ms, 'css:[aria-hidden=true][tabindex]')); await a.wait(400)
  }
  for (const ms of [60, 140]) await see(a, `tabs, one after another in ${ms} ms`, async () => { await both(a, 'Overview', ms, 'History'); await a.wait(ms); await both(a, 'Budgets', ms, 'Home') })
  await see(a, 'saving', async () => { await a.tap('Fuel', 800); await a.tap('5', 60); await a.tap('Done', 1200) }); await see(a, 'the message goes by itself', () => a.wait(3600))
  await see(a, 'plus', async () => { await a.tap('Add expense', 900); await a.tap('Close', 0) })
  const at = { x: 200, y: 200 }
  await see(a, 'add page pulled down', async () => { await a.tap('Food', 900); await a.down(at.x, at.y); for (let y = 15; y <= 180; y += 15) await a.moveTo(at.x, at.y + y); await a.up() })
  await see(a, 'add page pulled a little', async () => { await a.tap('Food', 900); await a.down(at.x, at.y); for (let y = 10; y <= 40; y += 10) await a.moveTo(at.x, at.y + y); await a.wait(200); await a.up() }); await shut(a)
})(), (async () => {
  for (const ms of [60, 130, 220]) { await see(b, `Settings closed ${ms} ms after opening`, () => both(b, 'Settings', ms, 'Close')); await b.wait(400); await shut(b) }
  await b.tap('Settings', 1000)
  for (const ms of [60, 130, 220]) await see(b, `Settings, back ${ms} ms after opening a page`, () => both(b, 'Vibration', ms, 'Back'))
  await see(b, 'Settings, a page and back', async () => { await b.tap('Vibration', 700); await b.tap('Back', 0) })
  await see(b, 'Settings, back from the edge', async () => { await b.tap('Vibration', 700); await b.down(8, 400); for (let x = 12; x <= 200; x += 8) await b.moveTo(x, 400); await b.up() })
  await shut(b); await b.tap('Budgets', 800)
  for (const ms of [60, 130]) { await see(b, `new budget closed ${ms} ms after opening`, () => both(b, 'New budget', ms, 'Close')); await b.wait(400); await shut(b) }
  await see(b, 'a budget opened and closed', async () => { await b.tap('Can I buy it?', 900); await b.tap('Close', 0) })
  await b.tap('Overview', 800); for (const ms of [60, 130, 400]) await see(b, `month there and back in ${ms} ms`, () => both(b, 'Earlier', ms, 'Later'))
  await see(b, 'show all, and less at once', () => both(b, 'Show all', 90, 'Show less')).catch(() => {})
})(), (async () => {
  await c.tap('History', 800)
  await see(c, 'history, months', async () => { await both(c, 'Earlier', 90, 'Later') }); await see(c, 'a category and all', () => both(c, 'Food', 120, 'All')); await see(c, 'search and close', () => both(c, 'Search', 120, 'Close search'))
  for (const ms of [60, 160]) await see(c, `an expense closed ${ms} ms after opening`, () => both(c, 'css:.swipe button', ms, 'Close'))
  await shut(c); await see(c, 'deleting asked, then no', async () => { await c.tap('css:.swipe button', 900); await both(c, 'Delete', 80, 'Cancel') }); await see(c, 'delete', async () => { await c.tap('Delete', 500); await c.tap('Delete', 0) }, 1200)
  const line = await c.run<{ x: number; y: number }>("(()=>{const r=document.querySelector('.swipe').getBoundingClientRect();return{x:r.x+r.width-40,y:r.y+r.height/2}})()"); await see(c, 'a line swiped open and closed', async () => { await c.drag(line, -150, 0, { last: 500 }); await c.drag({ x: line.x - 150, y: line.y }, 150, 0, { last: 0 }) })
  await c.tap('Home', 800); await see(c, 'pay with, quickly', async () => { await c.tap('Food', 900); await both(c, 'Cash', 70, 'Credit card') }); await see(c, 'pay with, back and forth', () => both(c, 'UPI', 90, 'Credit card'))
})()])
// The year review and "Again", on their own phone.
const d = await openPhone(U + '?demo=30&review=year') as P; await d.wait(1900)
await see(d, 'the year goes to its next page', () => d.key('ArrowRight'), 1600); await see(d, 'five pages quickly', async () => { for (let i = 0; i < 5; i++) { await d.key('ArrowRight') } }, 1500); await see(d, 'the year pulled a little', async () => { await d.drag({ x: 200, y: 300 }, 0, 40, { last: 500 }) }); await see(d, 'the year closed', () => d.tap('Close', 0))
await see(d, 'the list on the button, and a year from it', async () => { await d.tap('css:[data-review]', 500); await d.tap(String(new Date().getFullYear() - 1), 0) }, 1500); await see(d, 'the year swiped away', () => d.drag({ x: 200, y: 300 }, 0, 220, { last: 0 })); await d.wait(500)
await see(d, 'a year from Settings', async () => { await d.tap('Settings', 700); await d.tap('Year review', 700); await d.run("[...document.querySelectorAll('.sheet button')].find(b=>/^20.. review$/.test(b.ariaLabel??'')).click()") }, 1700); await see(d, 'and + over it', () => d.tap('Add expense', 0)); await d.tap('Close', 700)
await d.tap('History', 900); const row = await d.run<{ x: number; y: number }>("(()=>{const r=[...document.querySelectorAll('.swipe')].find(e=>e.getBoundingClientRect().top>330).getBoundingClientRect();return{x:300,y:r.top+30}})()")
await see(d, 'a line swiped for its three buttons', () => d.drag(row, -215, 0, { last: 0 })); await see(d, 'again', () => d.tap('Again', 0), 1500); await see(d, 'its message goes by itself', () => d.wait(3600))
console.log('An iPhone moves these by itself:', [...heavy].join(' | ') || 'none'); console.log('S problems:', [a, b, c, d].flatMap(p => p.problems)); await Promise.all([a, b, c, d].map(p => p.close())); process.exit()
