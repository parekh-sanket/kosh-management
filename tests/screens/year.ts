import { look, ok, openPhone, S, step } from './lib.ts'
// The review of a whole year: every page, when it comes, that it and the month never come in a row, and switching each off alone. With `fit`: every size, long names and large amounts.
const D = 'http://127.0.0.1:5180/', fit = process.argv[2] === 'fit', next = { x: 300, y: 350 }
if (fit) {
  const p = await openPhone(`${D}?demo=30&review=year`), app = (code: string) => p.run(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`)
  const size = (width: number, height: number) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
  const wrong = () => p.run<string[]>(`(()=>{const b=e=>e.getBoundingClientRect(),c=b(document.querySelector('.review')),bad=[],name=e=>(e.className||e.tagName)+' '+(e.textContent||'').slice(0,30);if(c.left<0||c.right>innerWidth+.5||c.top<0||c.bottom>innerHeight)bad.push('the pop-up itself');
    for(const e of document.querySelectorAll('.review-page .stage *, .review-page>.col span, .review-foot *')){if(e.closest('.sparks,.wave-out,.hoop,.halo,.shine-over,svg,[aria-hidden],.tube')||e.matches('.ball *'))continue;const r=b(e);if(r.width&&(r.left<c.left+3||r.right>c.right-3))bad.push('wide: '+name(e))}
    const said=document.querySelector('.review-page>.col:last-child'),foot=document.querySelector('.review-foot>*'),s=b(said.lastElementChild);if(foot&&s.bottom>b(foot).top+1)bad.push('text on the buttons by '+Math.round(s.bottom-b(foot).top));
    for(const e of document.querySelectorAll('.review-foot .grid2 .heading,.review-foot .inner.pill')){if(b(e).height>(e.matches('.heading')?28:54))bad.push('more than one line: '+name(e));for(const k of e.children)if(b(k).right>b(e.closest('.inner,.pill')).right-2||b(k).left<b(e.closest('.inner,.pill')).left+2)bad.push('out of its box: '+name(k))}let low=0,high=1e4;for(const e of document.querySelectorAll('.stage .dish,.stage .jar,.stage .date,.stage .medal,.stage .small,.stage .ball,.stage .drop,.stage .tubes')){low=Math.max(low,b(e).bottom);if(!e.closest('.drop'))high=Math.min(high,b(e).top)}if(high<b(document.querySelector('.track')).bottom)bad.push('picture on the lines at the top');if(low>b(said.firstElementChild).top+1)bad.push('picture on the text by '+Math.round(low-b(said.firstElementChild).top));return bad})()`)
  await p.wait(1800); await p.tap('Close', 600)
  const round = async (name: string) => { const bad: string[] = []; await p.run("import('/src/ui/review.ts').then(r=>r.openYear(r.lastYear()))"); await p.wait(500); const n = await p.run<number>("document.querySelectorAll('.track').length"); for (let i = 0; i < n; i++) { await p.wait(1650); for (const w of await wrong()) bad.push(`page ${i + 1}: ${w}`); await p.snap(`${S}year-${name}-${i}.png`); if (i < n - 1) await p.key('ArrowRight') } ok(`${name}: everything fits, ${n} pages`, n >= 6 && !bad.length, bad); await p.tap('Close', 500) }
  for (const [w, h] of [[393, 852], [320, 568]] as const) await step(p, `${w}`, async () => { await size(w, h); await p.wait(400); await round(`${w}`) })
  await app("for(const c of s.active('categories'))s.saveItem('categories',{...c,name:(c.name+' vegetables milk and everything else').slice(0,24)});const y=new Date().getFullYear()-1,c=s.categoriesFor('me');for(let i=0;i<3;i++)for(const m of [2,8])s.save({id:'big'+i+m,paise:99999999900-i*1e9-m,categoryID:c[i].id,person:'me',payment:s.data.payments[0].id,date:new Date(y,m,12+i).getTime(),note:'WWWWWWWW WWWWWWWWWW WWWWWWWWW'});await s.settled()"); await p.wait(4800)
  for (const [w, h] of [[320, 568], [440, 956]] as const) await step(p, `long ${w}`, async () => { await size(w, h); await p.wait(400); await round(`long ${w}`) })
  ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
}

const p = await openPhone(`${D}?demo=30&review=year`), there = () => p.run<boolean>("!!document.querySelector('.review')"), text = () => p.run<string>("(document.querySelector('.review')?.innerText??'').replace(/\\s+/g,' ')"), called = () => p.run<string>("document.querySelector('.review')?.ariaLabel??''")
const last = new Date().getFullYear() - 1, saved = () => p.run<string>("import('/src/ui/app.ts').then(async a=>{await a.store.settled();return JSON.stringify([a.store.table.all,a.store.data])})")
await step(p, 'the pages', async () => {
  await p.wait(1900); ok('the year opens', await called() === `${last} review`, await called()); const before = await saved(), real = await p.run<number>(`import('/src/ui/app.ts').then(a=>a.store.table.all.filter(e=>e.person==='me'&&new Date(e.date).getFullYear()===${last}).reduce((s,e)=>s+e.paise,0))`)
  ok('the total is that of every expense of the year', Number((await p.run<string>("document.querySelector('.review-page .num').getAttribute('aria-label')")).replace(/[^\d.]/g, '')) * 100 === real, real)
  const n = await p.run<number>("document.querySelectorAll('.track').length"), all: string[] = []; for (let i = 0; i < n; i++) { all.push(await text()); await p.tap(next, 250) }
  for (const word of ['cost the most', `Most of ${last}`, `next to ${last - 1}`, 'Your costliest day', 'Well done', 'One thing']) ok(`it says: ${word}`, all.some(t => t.includes(word)), all.join(' | ')); ok('no strange words', !/NaN|undefined|Infinity|null|-₹|₹-/.test(all.join(' ')), all.join(' | '))
  for (let i = 0; i < 2; i++) { await p.tap('Watch again', 500); ok(`watched again, time ${i + 1}`, /You spent in/.test(await text()), await text()); for (let j = 0; j < 8; j++) await p.tap(next, 60) }
  const b = await p.run<string>("[...document.querySelectorAll('.review-foot button')].at(-1).innerText"); await p.tap(b, 1000); ok('the last page leads to the budget', !await there() && /(New|Edit) budget/.test(await p.text())); await p.tap('Close', 700); ok('nothing that is saved changed', await saved() === before)
})
await step(p, 'one button, two reviews', async () => {
  await p.tap('css:[data-review]', 500); await p.snap(S + 'year-menu.png'); await p.tap(String(last), 900); ok('the button on Home asks: the year', await called() === `${last} review`); await p.tap('Close', 700)
  await p.tap('css:[data-review]', 500); await p.run("[...document.querySelectorAll('.menu button')].at(-1).click()"); await p.wait(900); ok('or the month', await there() && !/\d/.test(await called()), await called()); await p.tap('Add expense', 800); ok('+ goes first', !await there() && await p.run("/Add a note/.test(document.body.innerHTML)")); await p.tap('Close', 700)
})
const page = async (name: string) => { await p.tap('Settings', 700); await p.tap(name, 700) }, shut = () => p.tap('Close', 800)
await step(p, 'each has its own switch', async () => {
  await page('Year review'); await p.snap(S + 'year-settings.png'); ok('it starts switched on, with the years', await p.run("document.querySelector('[aria-pressed=true]')&&/Look back/.test(document.querySelector('#app').innerText)")); const wrong = await look(p); ok('nothing over each other', !wrong.length, wrong)
  await p.tap(`${last} review`, 1300); ok('a year from the list opens, and Settings is gone', await called() === `${last} review` && !/Look back/.test(await p.text())); await p.tap('Close', 700)
  await page('Year review'); await p.tap(`${last + 1} review`, 1300); ok('also the year that is running', /so far/.test(await text()), await text()); await p.tap('Close', 700)
  await page('Year review'); await p.tap('Off', 400); ok('off hides the years', !/Look back/.test(await p.text())); await shut(); await p.tap('css:[data-review]', 900); ok('without the year the button opens the month at once', await there() && !/\d/.test(await called()), await called()); await p.tap('Close', 700)
  await page('Month review'); ok('the month is still on', /Opens by itself/.test(await p.text())); await p.tap('Off', 300); await shut(); ok('both off: no button', !await p.run("!!document.querySelector('[data-review]')"))
  await page('Year review'); await p.tap('On', 300); await shut(); await p.tap('css:[data-review]', 900); ok('only the year on: the button opens the year', await called() === `${last} review`); await p.tap('Close', 700)
  await p.reload(); await p.wait(900); ok('the choices are kept', await p.run("import('/src/ui/app.ts').then(a=>a.settings.review.value===0&&a.settings.yearReview.value===true)"))
})
await step(p, 'everyone', async () => { await p.wait(1200); if (await there()) await p.tap('Close', 700); await p.run("import('/src/ui/app.ts').then(a=>a.show(undefined))"); await p.wait(400); await p.tap('css:[data-review]', 1500); ok('it works for All', /You spent in/.test(await text())); await p.tap('Close', 600) })
ok('no problems', !p.problems.length, p.problems); await p.close()

// By itself, with the clock of the page set for it.
const q = await openPhone(D), name = () => q.run<string>("document.querySelector('.review')?.ariaLabel??''")
let clock = ''
const day = async (iso: string) => { if (clock) await q.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock }); clock = (await q.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,by=new real('${iso}').getTime()-real.now();globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+by]))}static now(){return real.now()+by}}}` })).identifier; await q.reload(); await q.wait(1500); return name() }
const add = async () => { await q.key('Escape'); await q.wait(500); await q.tap('Food', 700); await q.tap('8', 60); await q.tap('Done', 1400) }
await step(q, 'in January', async () => {
  await day('2027-11-10T10:00:00'); await add(); await day('2027-12-31T23:00:00'); await add(); ok('not on 31 December', !await name())
  ok('on 1 January the year', await day('2028-01-01T09:00:00') === '2027 review', await name()); ok('not the month right after it', !await day('2028-01-01T09:20:00'), await name()); ok('later that day December', await day('2028-01-01T12:00:00') === 'December review', await name())
  ok('the year does not come again', await day('2028-01-02T12:00:00') === 'December review', await name()); await q.key('Escape'); await q.wait(500); ok('both on one button until the 5th', await q.run("document.querySelector('[data-review]').ariaLabel") === 'Reviews'); await day('2028-01-06T09:00:00'); ok('and then it is gone', !await q.run("!!document.querySelector('[data-review]')") && !await name())
  await q.run("localStorage.removeItem('expenses.yearShown')"); ok('someone who opens it later in January still gets the year', await day('2028-01-20T09:00:00') === '2027 review', await name())
  await q.run("localStorage.removeItem('expenses.yearShown');import('/src/ui/app.ts').then(a=>{a.settings.yearReview.value=false})"); await q.wait(300); ok('switched off it never comes', !await day('2028-01-21T09:00:00'))
  await q.run("import('/src/ui/app.ts').then(a=>{a.settings.yearReview.value=true;a.settings.review.value=0})"); await q.wait(300); ok('nor in February', !await day('2028-02-01T09:00:00'))
})
ok('no problems by itself', !q.problems.length, q.problems); await q.close(); process.exit()
