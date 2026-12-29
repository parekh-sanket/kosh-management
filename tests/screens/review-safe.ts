import { ok, openPhone, step } from './lib.ts'
// The review never changes what is saved, sends nothing, says the same as the rest of the app, and stays away while you are doing something.
const p = await openPhone('http://127.0.0.1:5180/?demo&review'), there = () => p.run<boolean>("!!document.querySelector('.review')")
const app = (code: string) => p.run(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`), saved = () => app("await s.settled();return JSON.stringify([[...s.table.all].sort((a,b)=>a.id<b.id?-1:1),s.data])")
const sum = "((person,m)=>{const d=new Date(),f=new Date(d.getFullYear(),d.getMonth()-m,1).getTime(),t=new Date(d.getFullYear(),d.getMonth()-m+1,1).getTime();return s.table.all.filter(e=>(!person||e.person===person)&&e.date>=f&&e.date<t).reduce((x,e)=>x+e.paise,0)})"
const show = (m: number) => p.run(`import('/src/ui/review.ts').then(r=>r.openReview(r.lastMonth(new Date(new Date().getFullYear(),new Date().getMonth()-${m - 1},2).getTime())))`)
await p.wait(1800); await p.tap('Close', 600)
const before = await saved()
await step(p, 'the same amounts', async () => {
  for (const [i, who] of ((await app("return JSON.stringify([...s.active('people').map(x=>x.id),null])").then(JSON.parse)) as (string | null)[]).entries()) {
    const m = 1 + i % 3; await app(`a.show(${JSON.stringify(who ?? undefined)})`); const paise = await app(`return ${sum}(${JSON.stringify(who)},${m})`); await show(m); await p.wait(1500)
    const said = await p.run<string>("document.querySelector('.review-page .num').getAttribute('aria-label')"); ok(`${who ?? 'All'}, ${m} back: the total is right`, Math.round(Number(said.replace(/[^\d.]/g, '')) * 100) === paise, [said, paise])
    for (let n = 0; n < 7 && await there(); n++) await p.tap({ x: 300, y: 350 }, 80); await p.tap('Close', 500)
  }
  await app("a.show('me')")
})
await step(p, 'without internet', async () => {
  await p.wait(400); const count = () => p.run<number>("performance.getEntriesByType('resource').filter(e=>!e.name.startsWith('data:')).length"), was = await count(); await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
  await p.tap('css:[data-review]', 800); for (let i = 0; i < 6; i++) await p.tap({ x: 300, y: 350 }, 250); ok('all pages work', /One thing for/.test(await p.text())); await p.tap('Close', 500); ok('nothing was asked from the internet', await count() === was, [was, await count()]); await p.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
})
await step(p, 'nothing changed', async () => { ok('what is saved is exactly the same', await saved() === before); await p.reload(); await p.wait(400); ok('also after opening again', await saved() === before) })
await step(p, 'never in the way', async () => {
  for (const [name, open, shut] of [['adding', 'Add expense', 'Close'], ['Settings', 'Settings', 'Close'], ['the list of people', 'Person', '']] as const) { await p.reload(); await p.tap(open, 1500); ok(`not over ${name}`, !await there()); if (shut) await p.tap(shut, 500) }
})
await step(p, 'changes while it is open', async () => {
  await p.reload(); await p.wait(1700); ok('it is open', await there()); const total = () => p.run<string>("document.querySelector('.review-page .num').getAttribute('aria-label')"), was = await total()
  await app("const d=new Date();s.save({id:'late',paise:100000,categoryID:s.data.categories[0].id,person:'me',payment:s.data.payments[0].id,date:new Date(d.getFullYear(),d.getMonth()-1,15).getTime(),note:''});await s.settled()"); await p.wait(1500); ok('one that arrives late is counted at once', await total() !== was, [was, await total()])
  await app("for(const e of s.table.all.filter(e=>e.person==='me'))s.delete({...e});await s.settled()"); await p.wait(700); ok('everything deleted meanwhile: still no error', await there() && !p.problems.length, p.problems); await p.tap('Close', 500); ok('and it closes', !await there()); ok('its button goes away', !await p.run("!!document.querySelector('[data-review]')"))
})
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
