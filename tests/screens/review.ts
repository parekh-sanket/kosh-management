import { ok, openPhone, S, step } from './lib.ts'
// The review of last month: when it comes by itself, everything a finger can do with it, and that adding an expense always goes first.
const U = 'http://127.0.0.1:5180/', p = await openPhone(`${U}?demo&review`)
const there = () => p.run<boolean>("!!document.querySelector('.review')"), at = () => p.run<number>("[...document.querySelectorAll('.track>i')].filter(i=>i.classList.contains('run')||i.style.transform==='none').length-1"), text = () => p.run<string>("document.querySelector('.review')?.innerText??''")
const next = { x: 300, y: 350 }, back = { x: 50, y: 350 }
await step(p, 'opens', async () => { ok('Home is there first', !await there()); await p.wait(1900); ok('then the review', await there()); ok('with the total of last month', /You spent in [A-Z]/.test(await text()), await text()) })
await step(p, 'moving', async () => {
  await p.tap(next, 300); ok('a tap goes on', await at() === 1, await at()); await p.tap(back, 300); ok('on the left it goes back', await at() === 0, await at())
  await p.drag(next, -120, 0); ok('a swipe to the left goes on', await at() === 1); await p.drag(back, 120, 0); ok('and to the right back', await at() === 0)
  await p.down(300, 350); await p.wait(6000); ok('it waits while a finger rests on it', await at() === 0, await at()); await p.up(); await p.wait(200); ok('and letting go is not a tap', await at() === 0, await at())
  await p.wait(4800); ok('it goes on by itself', await at() === 1, await at())
  for (let i = 0; i < 8; i++) await p.tap(next, 150); ok('the last page stays', await there() && /One thing for/.test(await text()), await text()); await p.wait(1500); await p.tap('Watch again', 500); ok('and it can be watched again', await at() === 0)
})
await step(p, 'closing', async () => {
  await p.tap('Close', 500); ok('the cross closes it', !await there()); await p.tap('css:[data-review]', 700); ok('the button on Home opens it', await there())
  await p.drag({ x: 200, y: 300 }, 0, 40, { last: 500 }); ok('a small pull does not close it', await there()); await p.drag({ x: 200, y: 300 }, 0, 220, { last: 500 }); ok('a swipe down does', !await there())
  await p.wait(450); await p.tap('css:[data-review]', 700); await p.tap({ x: 200, y: 820 }, 500); ok('so does a tap beside it', !await there())
  await p.wait(450); await p.hold('Add expense', 700); ok('holding + opens it', await there() && !await p.run("/Add a note/.test(document.body.innerHTML)"))
})
await step(p, 'in a hurry', async () => { await p.tap('Add expense', 800); ok('+ closes it and opens the add page', !await there() && await p.run("/Add a note/.test(document.body.innerHTML)")); await p.tap('9', 60); await p.tap('Done', 1500); ok('and the expense is saved', await p.run("import('/src/ui/app.ts').then(a=>a.store.table.all.at(-1).paise===900)")); ok('it does not come back over it', !await there()) })
await step(p, 'budget', async () => { await p.wait(2500); await p.tap('css:[data-review]', 700); for (let i = 0; i < 6; i++) await p.tap(next, 150); const b = await p.run<string>("[...document.querySelectorAll('.review-foot button')].at(-1).innerText"); await p.tap(b, 1000); ok('the last page leads to the budget', !await there() && /(New|Edit) budget/.test(await p.text()), (await p.text()).slice(-300)); await p.tap('Close', 700) })
await step(p, 'overview', async () => { await p.tap('Overview', 700); ok('not for the month that is still running', !await p.run("!!document.querySelector('.review-button')")); await p.tap('css:.scroll .row button:first-child', 900); const name = await p.run<string>("document.querySelector('.review-button')?.getAttribute('aria-label')??''"); ok('a past month in Overview has one', !!name); await p.tap(name, 900); ok('and it opens', await there()); await p.tap('Close', 600) })
await step(p, 'everyone', async () => { await p.tap('Home', 600); await p.run("import('/src/ui/app.ts').then(a=>a.show(undefined))"); await p.wait(400); await p.tap('css:[data-review]', 1500); ok('it works for All', /You spent in/.test(await text())); await p.tap('Add expense', 700); ok('and + asks for whom', /Who is this expense for/.test(await p.text())); await p.tap('Cancel', 500); ok('the review is still there behind it', await there()); await p.tap('Close', 500) })
await step(p, 'switched off', async () => {
  const set = async (name: string) => { await p.tap('Settings', 700); await p.tap('Month review', 700); await p.tap(name, 300); await p.snap(`${S}review-${name}.png`); const t = await p.text(); await p.tap('Close', 700); return t }
  await p.run("import('/src/ui/app.ts').then(a=>a.show('me'))"); ok('Off hides how often', !/Opens by itself/.test(await set('Off'))); ok('no button on Home', !await p.run("!!document.querySelector('[data-review]')"))
  // In January holding + shows the year instead, which has its own switch.
  const january = new Date().getMonth() === 0; await p.hold('Add expense', 700); await p.wait(700); ok(january ? 'holding + shows the year in January' : 'holding + does not open it', january ? /^\d{4} review$/.test(await p.run("document.querySelector('.review')?.ariaLabel??''")) : !await there()); if (january) { await p.tap('Close', 700); await p.run("import('/src/ui/app.ts').then(a=>{a.settings.yearReview.value=false})"); await p.wait(200); await p.hold('Add expense', 700); await p.wait(300); ok('and nothing when that is off too', !await there()) } if (await p.run("/Add a note/.test(document.body.innerHTML)")) await p.tap('Close', 700)
  await p.tap('Overview', 600); await p.tap('css:.scroll .row button:first-child', 900); ok('nor is it in Overview', !await p.run("!!document.querySelector('.review-button')")); await p.tap('Home', 600); await p.reload(); await p.wait(1900); ok('nor by itself, also after opening again', !await there())
  ok('On brings it back, with how often', /Opens by itself/.test(await set('On'))); ok('and its button', await p.run("!!document.querySelector('[data-review]')"))
})
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
