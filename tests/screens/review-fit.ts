import { ok, openPhone, S, step } from './lib.ts'
// Nothing is cut or on top of something else, on every size of phone, with very long names and very large amounts. And how it behaves in impatient hands.
const p = await openPhone('http://127.0.0.1:5180/?demo&review'), there = () => p.run<boolean>("!!document.querySelector('.review')")
const app = (code: string) => p.run(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`), size = (width: number, height: number) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
/** What sticks out of the pop-up, or text that lies on the picture or on the buttons below it. */
const wrong = () => p.run<string[]>(`(()=>{const c=document.querySelector('.review').getBoundingClientRect(),bad=[],b=e=>e.getBoundingClientRect(),name=e=>(e.className||e.tagName)+' '+(e.textContent||'').slice(0,30);
  if(c.left<0||c.right>innerWidth+.5||c.top<0||c.bottom>innerHeight)bad.push('the pop-up itself');
  for(const e of document.querySelectorAll('.review-page .stage *, .review-page>.col span, .review-foot *')){if(e.closest('.sparks,.wave-out,.hoop,.halo,.shine-over,svg,[aria-hidden]')||e.matches('.ball *'))continue;const r=b(e);if(r.width&&(r.left<c.left+3||r.right>c.right-3))bad.push('wide: '+name(e))}
  const said=document.querySelector('.review-page>.col:last-child'),foot=document.querySelector('.review-foot>*'),s=b(said.lastElementChild);if(foot&&s.bottom>b(foot).top+1)bad.push('text on the buttons by '+Math.round(s.bottom-b(foot).top));
  let low=0,high=1e4;for(const e of document.querySelectorAll('.stage .dish,.stage .jar,.stage .date,.stage .medal,.stage .small,.stage .ball,.stage .drop')){low=Math.max(low,b(e).bottom);if(!e.closest('.drop'))high=Math.min(high,b(e).top)}if(high<b(document.querySelector('.track')).bottom)bad.push('picture on the lines at the top');if(low>b(said.firstElementChild).top+1)bad.push('picture on the text by '+Math.round(low-b(said.firstElementChild).top));return bad})()`)
const round = async (name: string) => { const bad: string[] = []; await p.tap('css:[data-review]', 500); const n = await p.run<number>("document.querySelectorAll('.track').length"); for (let i = 0; i < n; i++) { await p.wait(1700); for (const w of await wrong()) bad.push(`page ${i + 1}: ${w}`); await p.snap(`${S}fit-${name}-${i}.png`); if (i < n - 1) await p.run("dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))") } ok(`${name}: everything fits, ${n} pages`, !bad.length, bad); await p.tap('Close', 500) }
await p.wait(1800); await p.tap('Close', 600)
if (process.argv[2] !== 'hands') {
  const long = process.argv[2] === 'long'
  if (long) { await app("for(const c of s.active('categories'))s.saveItem('categories',{...c,name:(c.name+' vegetables milk and everything else').slice(0,24)});const d=new Date(),c=s.categoriesFor('me');for(let i=0;i<3;i++)s.save({id:'big'+i,paise:99999999900-i*1e9,categoryID:c[i].id,person:'me',payment:s.data.payments[0].id,date:new Date(d.getFullYear(),d.getMonth()-1,12).getTime(),note:'WWWWWWWW WWWWWWWWWW WWWWWWWWW'});await s.settled()"); await p.wait(4800) }
  for (const [w, h] of [[393, 852], [375, 667], [320, 568], [440, 956]] as const) await step(p, `${w}`, async () => { await size(w, h); await p.wait(400); await round(`${long ? 'long ' : ''}${w}`) })
} else {
  const next = { x: 300, y: 350 }, open = async (then = 700) => { await p.wait(450); await p.tap('css:[data-review]', then) }
  await step(p, 'impatient', async () => {
    await open(60); await p.tap('Add expense', 800); ok('+ while it is still opening adds an expense', !await there() && await p.run("/Add a note/.test(document.body.innerHTML)")); await p.tap('Close', 700)
    await open(270); await p.tap({ x: 196, y: 92 }, 0); await p.wait(700); ok('closed while it is still opening', !await there()); await open(); for (let i = 0; i < 25; i++) await p.tap(next, 15); await p.wait(300); ok('25 quick taps end on the last page', /One thing for/.test(await p.text()))
    for (let i = 0; i < 12; i++) await p.tap({ x: 50, y: 350 }, 15); await p.wait(300); ok('and back to the first', /You spent in/.test(await p.text())); await p.run("(()=>{const b=document.querySelector('.review-close');b.click();b.click()})()"); await p.wait(600); ok('two taps on the cross close it once', !await there())
    await p.tap('Overview', 600); ok('and the app can be used', await p.run("[...document.querySelectorAll('button')].some(b=>/Overview/.test(b.innerText)&&b.className.includes('on'))") || /a day/.test(await p.text())); await p.tap('Home', 600)
  })
  await step(p, 'going away', async () => {
    const away = (hidden: boolean) => p.run(`Object.defineProperty(document,'hidden',{configurable:true,get:()=>${hidden}});document.dispatchEvent(new Event('visibilitychange'))`), page = () => p.run<string>("document.querySelector('.review-page').innerText.split('\\n')[0]")
    await open(); const was = await page(); await away(true); await p.wait(6000); ok('it waits while Kosh is not on the screen', await page() === was); await away(false); await p.wait(5200); ok('and goes on after that', await page() !== was, was)
    await p.key('Escape'); await p.wait(300); ok('Escape closes it', !await there())
  })
  await step(p, 'animations off', async () => {
    await app('a.settings.speed.value=0'); await p.wait(300); await open(120); ok('the amount is there at once', await p.run("(()=>{const n=document.querySelector('.review-page .num');return n.innerText.replace(/[^0-9.]/g,'')===n.getAttribute('aria-label').replace(/[^0-9.]/g,'')})()")); ok('nothing moves', await p.run("document.querySelector('.review').getAnimations({subtree:true}).filter(a=>a.playState==='running').length") === 0)
    for (let i = 0; i < 6; i++) { await p.snap(`${S}fit-still-${i}.png`); await p.tap(next, 120) } ok('all pages can be reached', /One thing for/.test(await p.text())); await p.tap('Close', 200); ok('it closes', !await there()); await app('a.settings.speed.value=1')
  })
  await step(p, 'many times', async () => { const nodes = () => p.run<number>("document.querySelectorAll('*').length"), was = await nodes(); for (let i = 0; i < 12; i++) { await open(120); await p.run("document.querySelector('.review-close').click()"); await p.wait(300) } await p.wait(500); ok('opened 12 times, nothing is left behind', Math.abs(await nodes() - was) < 15, [was, await nodes()]) })
}
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
