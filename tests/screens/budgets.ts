// A budget that changes, ends or has its own dates, seen on every page.
import { S, ok, openPhone, step } from './lib.ts'
const p = await openPhone('http://127.0.0.1:5180/?demo=6'); await p.wait(700)
const text = async () => (await p.text()).replace(/\s+/g, ' '), clear = async () => { for (let i = 0; i < 9; i++) await p.key('Backspace') }, type = async (n: string) => { for (const k of n) await p.tap(k, 40) }
const home = async (tab: string) => { await p.run(`document.querySelector('[aria-label^=${tab}]')?.click()`); await p.wait(700) }
await step(p, 'change from now on', async () => {
  await home('Budgets'); ok('starts at 25,000', /of ₹25,000/.test(await text())); await p.tap('All spending', 900); await clear(); await type('30000')
  ok('says what happens to earlier months', /Before December it stays ₹25,000/.test(await text()), (await text()).slice(-260)); await p.snap(S + 'budget-change.png'); await p.tap('Save', 1400)
  ok('now 30,000', /of ₹30,000/.test(await text()), (await text()).slice(0, 200)); await home('Home'); ok('Home follows', /of ₹30,000|₹9,140/.test(await text()), (await text()).slice(0, 120))
  await home('Overview'); ok('Overview now', /of ₹30,000/.test(await text())); await p.tap('Earlier', 900); ok('November is still 25,000', /November/.test(await text()) && /of ₹25,000/.test(await text()), (await text()).slice(0, 220)); await p.snap(S + 'budget-november.png')
})
await step(p, 'only one month', async () => {
  await home('Budgets'); await p.tap('All spending', 900); await p.tap('From', 500); await p.tap('January 2027', 600); await p.tap('Until', 500); await p.tap('Only January 2027', 600); await clear(); await type('40000')
  ok('other months stay', /Other months stay ₹30,000/.test(await text()), (await text()).slice(-200)); await p.tap('Save', 1400); ok('December stays', /of ₹30,000/.test(await text()))
  ok('is coming up', /Coming up.*₹40,000 from January 2027/.test(await text()), (await text()).slice(-400)); await p.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=9999"); await p.wait(400); await p.snap(S + 'budget-coming.png')
})
await step(p, 'own dates', async () => {
  await p.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=0"); await p.wait(300); await p.tap('New budget', 900); await p.tap('Travel', 500); await p.tap('How long', 500); await p.tap('Own dates', 600); await clear(); await type('14000')
  ok('counts the days', /\d+ days?, ₹[\d,]+ a day/.test(await text()), (await text()).slice(-200)); await p.snap(S + 'budget-dates.png'); await p.tap('Save', 1400); ok('shown as a glass', /of ₹14,000, .*\d+ (Dec|Jan)/.test(await text()), (await text()).slice(0, 600))
})
await step(p, 'stop', async () => {
  await p.tap('Fuel', 900); await p.tap('Delete budget', 600); ok('offers to keep the past', /Stop from December/.test(await text())); await p.snap(S + 'budget-stop.png'); await p.tap('Stop from December', 900); ok('in Finished', /Finished.*Fuel for Me Until November/.test(await text()), (await text()).slice(-400))
})
console.log('B problems:', p.problems.join('\n')); await p.close(); process.exit()
