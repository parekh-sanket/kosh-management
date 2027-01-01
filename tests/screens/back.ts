import { ok, openPhone, U } from './lib.ts'
// Coming back to the app after the phone threw away what was drawn, stopped drawing, or opened it while nobody looked.
const p = await openPhone(U + '?demo'); await p.wait(900)
const hide = (on: boolean) => p.run(`Object.defineProperty(document,'hidden',{configurable:true,get:()=>${on}});document.dispatchEvent(new Event('visibilitychange'))`)
const light = () => p.run<number>("(()=>{const c=document.querySelector('.glow'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>30)n++;return n})()")
const lines = () => p.run<string>("import('/src/ui/app.ts').then(a=>a.store.disk.readLog())"), age = () => p.run<number>('performance.now()')
const was = await light(); ok('there is soft light', was > 1000, was)
await hide(true); await p.run("{const c=document.querySelector('.glow');c.width=c.width}"); ok('it is thrown away', await light() === 0); await hide(false); await p.wait(60); ok('back at once', await light() === was, await light())
// Away for 20 minutes, and drawing works: written down, never started again.
const later = (min: number) => p.run(`{const n=Date.now.bind(Date);Date.now=()=>n()+${min}*60000}`)
await hide(true); await later(20); await hide(false); await p.wait(3800); ok('it is in the activity log', /Back after 20 min, drawn after \d+ ms/.test(await lines()), (await lines()).slice(-200)); ok('and nothing started again', await age() > 4000)
// Left again within the 3 seconds: nothing.
await p.run('globalThis.raf=requestAnimationFrame;requestAnimationFrame=()=>0'); await hide(true); await hide(false); await p.wait(1500); await hide(true); await p.wait(2600); ok('left again meanwhile: nothing happens', await age() > 7000)
// Nothing is drawn: it starts again once.
await p.run('globalThis.old=1'); await hide(false); await p.wait(4600); ok('not drawn for 3 seconds: started again', !await p.run('!!globalThis.old')); ok('and the app is there', await p.run("!!document.querySelector('#app button')"))
await p.run('globalThis.old=1;requestAnimationFrame=()=>0'); await hide(true); await hide(false); await p.wait(4600); ok('not again and again', await p.run('!!globalThis.old'))
// It also looks after that when it has just opened.
const dead = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "sessionStorage.setItem('n',Number(sessionStorage.getItem('n')??0)+1);if(sessionStorage.getItem('n')==='1')globalThis.requestAnimationFrame=()=>0" }) as { identifier: string }
await p.run("sessionStorage.removeItem('kosh.redrawn');sessionStorage.removeItem('n')"); await p.reload(); await p.wait(5200); ok('opened, and nothing is drawn: started again', await p.run("sessionStorage.getItem('n')") === '2', await p.run("sessionStorage.getItem('n')")); ok('once', (await p.wait(4000), await p.run("sessionStorage.getItem('n')")) === '2'); await p.send('Page.removeScriptToEvaluateOnNewDocument', dead)
// Opened while nobody looks: a movement does not run then, so the opening picture may not wait for it.
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})" }); await p.reload(); await p.wait(300); ok('the opening picture is gone', !await p.run("!!document.getElementById('wait')"))
ok('the log says so', /Started in the background: page/.test((await lines()).split('\n').filter(l => / open /.test(l)).slice(-1)[0] ?? ''), (await lines()).slice(-250)); await later(41); await hide(false); await p.wait(300); ok('and when it was seen', /Back after 41 min, drawn after/.test((await lines()).slice(-200)), (await lines()).slice(-250))
ok('no errors', !p.problems.length, p.problems); await p.close()
