import { openPhone, S, U } from './lib.ts'
// A restless finger: taps, holds, drags, swipes, types and is interrupted, by chance. After every few, nothing may be stuck, hidden, moved or lost.
// node tests/screens/monkey.ts [seed] [seconds] [small]     The same seed does the same again.
let seed = Number(process.argv[2] ?? 1); const first = seed, seconds = Number(process.argv[3] ?? 50), small = process.argv[4] === 'small', W = small ? 375 : 393, H = small ? 667 : 852
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 }, pick = <T>(all: T[]) => all[Math.floor(random() * all.length)]!, between = (a: number, b: number) => a + random() * (b - a)
const p = await openPhone((process.env.APP ?? U) + '?demo=6', { width: W, height: H }), done: string[] = [], found = new Map<string, string>()
// Leaves the app, or needs a person.
const never = /Google|backup|Export|activity log|Sign|Copy now/i
const height = (h: number) => p.run(`Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>${h}});visualViewport.dispatchEvent(new Event('resize'))`), typing = () => p.run<boolean>("!!document.activeElement?.matches('input:not([type=checkbox])')")
const spot = async () => { const all = await p.run<{ name: string; x: number; y: number }[]>(`[...document.querySelectorAll('#app button, #app input, #app .place, #app .swipe')].flatMap(e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!r.width||x<1||y<1||x>=innerWidth||y>=innerHeight)return[];const h=document.elementFromPoint(x,y);return h&&(e.contains(h)||h.contains(e))?[{name:(e.ariaLabel||e.placeholder||e.innerText||'').slice(0,24).replace(/\\s+/g,' '),x,y}]:[]})`); return pick(all.filter(a => !never.test(a.name))) ?? { name: 'nothing', x: W / 2, y: H / 2 } }
const actions: [number, string, (at: { x: number; y: number }) => Promise<unknown>][] = [
  [10, 'tap', at => p.tap(at, between(0, 350))], [2, 'double tap', async at => { await p.tap(at, 30); await p.tap(at, 60) }], [3, 'hold', at => p.hold(at, between(250, 650))],
  [3, 'hold and drag', at => p.drag(at, between(-200, 200), between(-250, 250), { first: 420, steps: 8, last: 100 })], [3, 'swipe', at => p.drag(at, between(-220, 220), between(-15, 15), { steps: 6, last: 80 })], [3, 'scroll', at => p.drag(at, 0, between(-300, 300), { steps: 6, last: 80 })],
  [2, 'stopped hold', async at => { await p.down(at.x, at.y); await p.wait(between(200, 500)); await p.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }) }],
  [1, 'hidden while held', async at => { await p.down(at.x, at.y); await p.wait(400); await p.run("document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new Event('blur'))"); await p.up() }],
  [1, 'two fingers', async at => { const t = (type: string, points: object[]) => p.send('Input.dispatchTouchEvent', { type, touchPoints: points }); await t('touchStart', [{ x: at.x, y: at.y, id: 1 }]); await p.wait(330); await t('touchStart', [{ x: at.x, y: at.y, id: 1 }, { x: W / 2, y: H / 2, id: 2 }]); await p.wait(60); await t('touchEnd', [{ x: at.x, y: at.y, id: 1 }]); await t('touchEnd', []) }],
  // The phone forgets to say that the finger is gone. And a held card has to stay under it.
  [5, 'lost lift', async at => {
    // Mostly on something that can be moved.
    at = await p.run<{ x: number; y: number } | null>(`(()=>{const l=[...document.querySelectorAll('.place')].filter(e=>e.offsetWidth&&!e.closest('[inert]')).map(e=>{const r=e.getBoundingClientRect();return {e,x:r.x+r.width/2,y:r.y+r.height/2}}).filter(s=>s.e.contains(document.elementFromPoint(s.x,s.y)));const s=l[Math.floor(${random()}*l.length)];return s?{x:s.x,y:s.y}:null})()`) ?? at
    const deaf = (on: boolean) => p.run(`(()=>{const f=window.deaf??=e=>e.stopPropagation();for(const k of ['pointerup','pointercancel'])document.getElementById('app').${on ? 'add' : 'remove'}EventListener(k,f,true)})()`)
    await deaf(true); await p.down(at.x, at.y); await p.wait(450)
    const off = await p.run<string>(`(()=>{const e=document.querySelector('.lifted');if(!e)return '';const r=e.getBoundingClientRect();return ${at.x}<r.left-3||${at.x}>r.right+3||${at.y}<r.top-3||${at.y}>r.bottom+3?e.innerText.slice(0,9):''})()`)
    if (off && !found.has('off')) found.set('off', `a held card is not under the finger: ${off}`)
    await p.up(); await p.wait(700); if (await p.run<number>("document.querySelectorAll('.lifted').length")) found.set('stuck', 'a card stays lifted'); await deaf(false)
  }],
  [2, 'type', async () => { if (await typing()) { await height(H - 380); await p.type(pick(['tea', 'x', 'auto 12', ' '])) } }],
]
const wrong = () => p.run<string[]>(`(async()=>{const bad=[],app=document.getElementById('app'),q=s=>[...app.querySelectorAll(s)],typing=!!document.activeElement?.matches('input:not([type=checkbox])'),a=app.getBoundingClientRect()
  for(const s of ['.lifted','.leaving','.gone','.closing'])if(q(s).length)bad.push('left behind: '+s)
  if(!typing&&(a.top||a.height!==innerHeight))bad.push('page is '+a.top+' + '+a.height)
  if(typing){const r=document.activeElement.getBoundingClientRect(),v=visualViewport;if(r.bottom>v.offsetTop+v.height+1||r.top<v.offsetTop)bad.push('field not in sight '+r.top+'-'+r.bottom+' of '+v.height)}
  for(const e of [app,...q('*')]){const c=getComputedStyle(e);if(e.matches('input'))continue;if(c.overflowY==='hidden'&&e.scrollTop||c.overflowX==='hidden'&&e.scrollLeft)bad.push('pushed: '+e.className)}
  const lists=new Map();for(const e of q('.place')){const l=lists.get(e.parentElement)??[];l.push(e);lists.set(e.parentElement,l)}
  for(const l of lists.values()){const r=l.map(e=>e.getBoundingClientRect());for(let i=0;i<r.length;i++)for(let j=0;j<i;j++){const x=Math.min(r[i].right,r[j].right)-Math.max(r[i].left,r[j].left),y=Math.min(r[i].bottom,r[j].bottom)-Math.max(r[i].top,r[j].top);if(x>3&&y>3)bad.push('on top of each other: '+l[i].innerText.slice(0,9)+' / '+l[j].innerText.slice(0,9))}for(const e of l)if(+getComputedStyle(e).opacity<1||getComputedStyle(e).visibility!=='visible')bad.push('cannot be seen: '+e.innerText.slice(0,9))}
  if(q('.swipe .front').filter(e=>e.style.transform).length>1)bad.push('two lines open')
  if(/NaN|undefined|Infinity|\\[object/.test(app.innerText))bad.push('odd text '+app.innerText.match(/.{0,20}(NaN|undefined|Infinity|\\[object).{0,20}/)[0])
  const {store,layers,entry,question,panel}=await import('/src/ui/app.ts');if(!layers.value.length&&!entry.value&&!question.value&&!panel.value&&!typing){const t=q('.tabbar button').at(-1);if(t){const r=t.getBoundingClientRect();if(!t.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))bad.push('the + cannot be tapped')}}
  if(!entry.value&&!document.querySelector('.sheet,.menu,.ask,[role=dialog],.shade')&&![250,380,500,600].some(y=>app.querySelector(':scope>.fill>.fill').contains(document.elementFromPoint(app.getBoundingClientRect().x+104,y))))bad.push('page takes no taps');return bad})()`)
const data = () => p.run<string>("(async()=>{const {store}=await import('/src/ui/app.ts');await store.settled();return JSON.stringify([store.table.size,store.summary({}).paise,store.data.categories,store.data.people,store.data.payments,store.data.budgets])})()")
const end = Date.now() + seconds * 1000, all = actions.flatMap(a => Array(a[0]).fill(a) as typeof a[])
let n = 0, reloads = 0; const kinds = new Map<string, number>()
while (Date.now() < end) {
  // Back to Home now and then, where most of it happens.
  if (random() < .3) { await p.run(`(async()=>{const a=await import('/src/ui/app.ts');a.closePanel();a.question.value=undefined;a.closeLayers();a.entry.value=undefined;a.screen.value='Home'})()`); await p.wait(700) }
  for (let i = 0; i < 6; i++) { const at = await spot(), [, name, run] = pick(all); done.push(`${name} "${(at as { name: string }).name}"`); n++; kinds.set(name, (kinds.get(name) ?? 0) + 1); await run(at) }
  if (!await typing()) await height(H)
  await p.wait(1000)
  for (const bad of await wrong()) if (!found.has(bad.replace(/[\d.]+/g, '#'))) { found.set(bad.replace(/[\d.]+/g, '#'), `${bad}\n        after: ${done.slice(-9).join(' > ')}`); await p.snap(`${S}monkey-${first}-${found.size}.png`) }
  if (random() < .12) { const before = await data(); await p.reload(); reloads++; await height(H); if (before !== await data()) found.set('data', `not the same after opening again\n        after: ${done.slice(-9).join(' > ')}`) }
}
console.log(`finger ${first}${small ? ', small phone' : ''}: ${n} actions, opened again ${reloads} times, ${found.size} problems  (${[...kinds].map(k => k.join(' ')).join(', ')})`); for (const f of found.values()) console.log('FAIL ', f)
if (p.problems.length) console.log('FAIL  errors:', [...new Set(p.problems)].slice(0, 4)); await p.close(); process.exit()
