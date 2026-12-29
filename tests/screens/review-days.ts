import { ok, openPhone, S, step } from './lib.ts'
// By itself, on the first days, only so often. The clock of the page is set for this.
const q = await openPhone('http://127.0.0.1:5180/'), see = () => q.run<boolean>("!!document.querySelector('.review')")
let clock = ''
const day = async (iso: string) => { if (clock) await q.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock }); clock = (await q.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,by=new real('${iso}').getTime()-real.now();globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+by]))}static now(){return real.now()+by}}}` })).identifier; await q.reload(); await q.wait(1700); const on = await see(); return on }
await step(q, 'nothing to show', async () => { ok('a new app shows none', !await day('2027-02-01T10:00:00')) })
await step(q, 'one expense', async () => { await day('2027-01-20T10:00:00'); await q.tap('Food', 700); await q.tap('8', 60); await q.tap('Done', 1500); ok('not in the middle of a month', !await see()) })
await step(q, 'first days', async () => {
  ok('on the 1st it comes', await day('2027-02-01T10:00:00')); await q.snap(`${S}review-one.png`); ok('not again within the hour', !await day('2027-02-01T10:30:00')); ok('later that day it does', await day('2027-02-01T15:00:00')); ok('a third time', await day('2027-02-05T09:00:00')); ok('and then not any more', !await day('2027-02-05T20:00:00'))
  ok('its button is still on Home', await q.run("!!document.querySelector('[data-review]')")); await day('2027-02-06T09:00:00'); ok('until the 5th', !await q.run("!!document.querySelector('[data-review]')"))
  await q.run("localStorage.removeItem('expenses.review')"); ok('on the 6th it does not come', !await day('2027-02-06T09:00:00'))
  await q.run("import('/src/ui/app.ts').then(a=>{a.settings.review.value=0})"); await q.wait(200); ok('switched off it never comes', !await day('2027-02-02T09:00:00')); await q.run("import('/src/ui/app.ts').then(a=>{a.settings.review.value=99})"); await q.wait(200)
  let every = true; for (const h of ['10', '12', '14', '16', '18']) every = await day(`2027-02-03T${h}:00:00`) && every; ok('every time means every time', every)
})
await step(q, 'nothing spent', async () => {
  await q.run("import('/src/ui/app.ts').then(a=>{a.settings.review.value=3})"); ok('the month after, without spending: it comes', await day('2027-03-01T10:00:00')); const t = () => q.run<string>("document.querySelector('.review')?.innerText??''")
  await q.wait(1500); ok('and says so, on one page', /You spent nothing in February/.test(await t()) && await q.run("document.querySelectorAll('.track').length") === 1, await t()); await q.snap(`${S}review-none.png`); await q.tap({ x: 300, y: 350 }, 300); ok('which stays', await see())
  await q.tap('Add expense', 800); ok('+ adds what was forgotten', !await see() && await q.run("/Add a note/.test(document.body.innerHTML)")); await q.tap('Close', 600); await q.tap('Overview', 600); await q.tap('css:.scroll .row button:first-child', 900); ok('Overview has its button', await q.run("!!document.querySelector('.review-button')")); await q.snap(`${S}review-none-overview.png`)
  ok('someone without expenses gets none', !await q.run("import('/src/ui/app.ts').then(async a=>{const r=await import('/src/core/review.ts');return r.hasReview(a.store,new Date(2027,1,1).getTime(),'wife')})")); ok('after three quiet months it does not come', !await day('2027-06-01T10:00:00'))
})
ok('no problems', !q.problems.length, q.problems); await q.close(); process.exit()
