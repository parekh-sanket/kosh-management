import { look, ok, openPhone, S, step } from './lib.ts'
// Everyone has their own review, of a month and of a year. And what was seen to the last page never opens by itself again.
const D = 'http://127.0.0.1:5180/', next = { x: 300, y: 420 }
const p = await openPhone(`${D}?demo=30&review=year`), text = () => p.run<string>("(document.querySelector('.review')?.innerText??'').replace(/\\s+/g,' ')"), amount = () => p.run<string>("document.querySelector('.review-page .num').getAttribute('aria-label').replace(/[^0-9.]/g,'')")
const real = (who: string, from: string, to: string) => p.run<number>(`import('/src/ui/app.ts').then(a=>a.store.table.all.filter(e=>(${JSON.stringify(who)}==='All'||a.store.name('people',e.person)===${JSON.stringify(who)})&&e.date>=(${from}).getTime()&&e.date<(${to}).getTime()).reduce((s,e)=>s+e.paise,0))`)
const chosen = () => p.run<string>("document.querySelector('.review-people [aria-pressed=true]')?.innerText??''"), pick = (name: string) => p.run(`[...document.querySelectorAll('.review-people button')].find(b=>b.innerText.trim()===${JSON.stringify(name)}).click()`), names = await p.run<string[]>("import('/src/ui/app.ts').then(a=>a.store.active('people').map(x=>x.name))")
const around = async (kind: string, from: string, to: string) => {
  ok(`${kind}: it starts with who is chosen`, await chosen() === names[0], await chosen()); ok(`${kind}: everyone is there`, await p.run("document.querySelectorAll('.review-people button').length") === names.length + 1)
  for (const name of [...names.slice(1), 'All', names[0]!]) {
    for (let i = 0; i < 2; i++) await p.tap(next, 80)
    await pick(name); await p.wait(1500); const sum = await real(name, from, to), t = await text(); ok(`${kind}, ${name}: the first page, with the right total`, await chosen() === name && Number(await amount()) * 100 === sum && /You spent/.test(t), [await amount(), sum, t]); ok(`${kind}, ${name}: it says for whom`, /for /.test(t.match(/You spent.*? in /)?.[0] ?? '') === ![names[0], 'All'].includes(name), t)
    const wrong = await look(p); ok(`${kind}, ${name}: nothing over each other`, !wrong.length, wrong); await p.snap(`${S}people-${kind}-${name}.png`)
  }
}
await step(p, 'the year', async () => { await p.wait(1900); await around('year', 'new Date(new Date().getFullYear()-1,0,1)', 'new Date(new Date().getFullYear(),0,1)') })
await step(p, 'the month', async () => { await p.tap('Close', 700); await p.tap('css:[data-review]', 500); await p.run("[...document.querySelectorAll('.menu button')].at(-1).click()"); await p.wait(1200); await around('month', 'new Date(new Date().getFullYear(),new Date().getMonth()-1,1)', 'new Date(new Date().getFullYear(),new Date().getMonth(),1)') })
await step(p, 'changing', async () => {
  for (let i = 0; i < 12; i++) { await pick(i % 2 ? names[0]! : names[1]!); await p.wait(25) } await p.wait(300); ok('changed quickly 12 times', await chosen() === names[0] && /You spent in/.test(await text()), await text())
  await pick(names[1]!); await p.wait(300); for (let i = 0; i < 9; i++) await p.tap(next, 60); await p.tap('Watch again', 400); ok('watching again stays with them', await chosen() === names[1]); await p.tap('Close', 700); ok('the person of the app stays', await p.run(`import('/src/ui/app.ts').then(a=>a.store.name('people',a.who()))`) === names[0])
  await p.run("import('/src/ui/app.ts').then(a=>{for(const x of a.store.active('people').slice(1))a.store.saveItem('people',{...x,archived:true})})"); await p.wait(400); await p.run("import('/src/ui/review.ts').then(r=>r.openReview(r.lastMonth()))"); await p.wait(700); ok('alone: no row', await p.run("!!document.querySelector('.review')&&!document.querySelector('.review-people')"))
})
ok('no problems', !p.problems.length, p.problems); await p.close()

const q = await openPhone(D), name = () => q.run<string>("document.querySelector('.review')?.ariaLabel??''"), set = (code: string) => q.run(`import('/src/ui/app.ts').then(a=>{${code}})`).then(() => q.wait(250))
let clock = ''
const day = async (iso: string) => { if (clock) await q.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock }); clock = (await q.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,by=new real('${iso}').getTime()-real.now();globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+by]))}static now(){return real.now()+by}}}` })).identifier; await q.reload(); await q.wait(1500); return name() }
const end = async () => { for (let i = 0; i < 9; i++) await q.key('ArrowRight'); await q.wait(150); await q.key('Escape'); await q.wait(500) }
await step(q, 'seen to the end', async () => {
  for (const d of ['2027-11-10', '2027-12-20']) { await day(`${d}T10:00:00`); await q.tap('Food', 700); await q.tap('8', 60); await q.tap('Done', 1400) }
  await set('a.settings.review.value=99'); ok('the year', await day('2028-01-01T09:00:00') === '2027 review'); await end(); ok('then December', await day('2028-01-01T11:00:00') === 'December review', await name()); await q.key('Escape'); await q.wait(500)
  ok('closed halfway: it comes back', await day('2028-01-01T13:00:00') === 'December review'); await end()
  let never = true; for (const t of ['01T15', '02T09', '03T09', '05T20']) never = !await day(`2028-01-${t}:00:00`) && never; ok('seen to the end: never again, also with "Until seen"', never)
  await q.run("localStorage.removeItem('expenses.yearShown');localStorage.removeItem('expenses.review')"); ok('also when only the settings came back, as on a new phone', !await day('2028-01-04T09:00:00'), await name())
  await q.tap('css:[data-review]', 500); await q.run("[...document.querySelectorAll('.menu button')].at(-1).click()"); await q.wait(700); ok('the button still opens it', await name() === 'December review'); await end()
  await q.run("import('/src/ui/review.ts').then(r=>r.openReview(new Date(2027,10,1).getTime()))"); await q.wait(700); await end(); ok('an older month seen later changes nothing', !await day('2028-01-05T09:00:00'))
  await q.run("import('/src/ui/review.ts').then(r=>r.openYear(new Date(2028,0,1).getTime()))"); await q.wait(700); await end(); ok('the year so far does not count as seen', await q.run("import('/src/ui/app.ts').then(a=>a.settings.yearSeen.value)") === 2027)
  await q.tap('Food', 700); await q.tap('9', 60); await q.tap('Done', 1400); ok('the next month comes again', await day('2028-02-01T09:00:00') === 'January review', await name()); await q.key('Escape')
})
ok('no problems by itself', !q.problems.length, q.problems); await q.close(); process.exit()
