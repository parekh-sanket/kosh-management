// Budgets with a plan: opening and saving one never loses it, and other months stay as they were.
import { S, ok, openPhone, step } from './lib.ts'
const p = await openPhone('http://127.0.0.1:5180/?demo=6'); await p.wait(700)
const text = async () => (await p.text()).replace(/\s+/g, ' '), end = async () => (await text()).slice(-330), clear = async () => { for (let i = 0; i < 9; i++) await p.key('Backspace') }, type = async (n: string) => { for (const k of n) await p.tap(k, 40) }
const tab = async (name: string) => { await p.run(`document.querySelector('[aria-label^=${name}]')?.click()`); await p.wait(700) }, foot = async () => { await p.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=9999"); await p.wait(400) }, top = async () => { await p.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=0"); await p.wait(300) }
await step(p, 'a plan survives', async () => {
  await tab('Budgets'); await p.tap('All spending', 900); await p.tap('From', 500); await p.tap('January 2027', 600); await p.tap('Until', 500); await p.tap('Only January 2027', 600); await clear(); await type('40000'); await p.tap('Save', 1400)
  await p.tap('All spending', 900); ok('stops before the planned change', /Only December/.test(await end()), await end()); ok('tells what comes next', /Then ₹40,000 from January 2027/.test(await end()), await end()); await p.snap(S + 'plan-now.png'); await clear(); await type('26000'); await p.tap('Save', 1400)
  await foot(); ok('January is still planned', /₹40,000 from January 2027/.test(await text()), await end()); await p.tap('₹40,000 from January 2027', 900); ok('opens the planned one', /₹ ?40,000/.test(await text()) && /Only January 2027/.test(await end()), await end()); await p.snap(S + 'plan-coming.png'); await p.tap('Close', 700)
})
await step(p, 'a month that is over', async () => {
  await top(); await tab('Overview'); await p.tap('Earlier', 900); await p.tap(/Over budget/.test(await text()) ? 'Over budget' : 'Left', 900); ok('only that month', /Only November/.test(await end()), await end()); await clear(); await type('28000'); await p.tap('Save', 1400); ok('November changed', /of ₹28,000/.test(await text()), (await text()).slice(0, 200)); await p.tap('Earlier', 900); ok('October did not', /of ₹25,000/.test(await text()), (await text()).slice(0, 200)); await p.tap('Later', 700); await p.tap('Later', 900); ok('December did not', /of ₹26,000/.test(await text()), (await text()).slice(0, 200))
})
await step(p, 'another category', async () => {
  await tab('Budgets'); await p.tap('Fuel', 900); await p.tap('Travel', 500); ok('says the old one stays', /The old budget stays for/.test(await end()), await end()); await p.tap('Save', 900); ok('two of the same are refused', /already have this budget/.test(await text()), await end()); await p.snap(S + 'plan-twice.png')
})
const r = await openPhone('http://127.0.0.1:5180/?demo=6'); await r.wait(700)
const words = async () => (await r.text()).replace(/\s+/g, ' '), low = async () => { await r.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=9999"); await r.wait(400) }, high = async () => { await r.run("[...document.querySelectorAll('.scroll')].at(-1).scrollTop=0"); await r.wait(300) }
await step(r, 'ending, finished and a gap', async () => {
  await r.run("document.querySelector('[aria-label^=Budgets]')?.click()"); await r.wait(700)
  await r.tap('Food', 900); await r.tap('Until', 500); await r.tap('Only December', 600); ok('says it will end', /It ends after December/.test(await words()), (await words()).slice(-200)); await r.tap('Save', 1400); await low(); ok('says when it ends', /Ends after December/.test(await words()), (await words()).slice(-300))
  await r.tap('Ends after December', 900); ok('opens the amount of now', /From December Only December/.test(await words()), (await words()).slice(-300)); await r.tap('Close', 700)
  await high(); await r.tap('Fuel', 900); await r.tap('Delete budget', 600); await r.tap('Stop from December', 900); await low(); await r.tap('Until November', 900); await r.tap('Delete budget', 600); ok('warns about earlier months', /It also goes from the months it was for/.test(await words()), (await words()).slice(-300)); await r.tap('Cancel', 500); await r.tap('Close', 700)
  await high(); await r.tap('New budget', 900); await r.tap('Fuel', 500); await r.tap('From', 500); await r.tap('Next month', 500); await r.tap('Next month', 500); await r.run("[...document.querySelectorAll('.menu button')].find(b=>b.innerText.trim()==='1').click()"); await r.wait(600); for (const k of '2700') await r.tap(k, 40); await r.tap('Save', 1400); await low(); ok('goes on after a gap', /₹2,700 from February 2027/.test(await words()), (await words()).slice(-300))
  await r.tap('₹2,700 from February 2027', 900); await r.tap('Delete budget', 600); ok('offers to keep the past', /Stop from December/.test(await words()), (await words()).slice(-300)); await r.tap('Cancel', 400)
})
console.log('R problems:', r.problems.join('\n')); await r.close()
console.log('P problems:', p.problems.join('\n')); await p.close()
const q = await openPhone('http://127.0.0.1:5180/?demo=6', { width: 375, height: 667 }); await q.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 20, bottom: 0, left: 0, right: 0 } }); await q.wait(700); await q.run("document.querySelector('[aria-label^=Budgets]')?.click()"); await q.wait(700); await q.tap('All spending', 900); await q.tap('How long', 500); await q.tap('Own dates', 700)
ok('the other one stays', /The other budget stays/.test(await q.text())); await q.snap(S + 'plan-small.png')
ok('fits a small phone', await q.run("[...document.querySelectorAll('button')].filter(b=>b.textContent==='0').at(-1).getBoundingClientRect().bottom<=innerHeight"), String(await q.run("[...document.querySelectorAll('button')].filter(b=>b.textContent==='0').at(-1).getBoundingClientRect().bottom+' of '+innerHeight"))); console.log('Q problems:', q.problems.join('\n')); await q.close(); process.exit()
