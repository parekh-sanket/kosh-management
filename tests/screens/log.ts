import { ok, openPhone, S, scroll, step, U } from './lib.ts'
// The activity log in the phone's own storage: only the old part goes, by hand, and nothing else is touched.
const p = await openPhone(U)
const log = () => p.run<string[]>("import('/src/ui/app.ts').then(async a=>(await a.store.readLog()).trim().split('\\n').filter(Boolean))")
const today = () => p.run<number>("import('/src/ui/app.ts').then(a=>a.store.table.all.reduce((s,e)=>s+e.paise,0))")
/** Lines as they would have been written so many days ago. */
const write = (days: number[], each: number) => p.run(`import('/src/ui/app.ts').then(async a=>{const db=await new Promise(ok=>{const r=indexedDB.open(a.store.disk.name);r.onsuccess=()=>ok(r.result)}),tx=db.transaction('log','readwrite'),l=tx.objectStore('log');l.clear();for(const d of ${JSON.stringify(days)}){const t=new Date();t.setDate(t.getDate()-d);const day=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');for(let i=0;i<${each};i++)l.add(day+' 10:00:00 add     line '+d+' '+i+' '+'x'.repeat(400))}await new Promise(ok=>{tx.oncomplete=ok});db.close()})`)
const open = async () => { await p.tap('Settings', 700); await scroll(p, 2000); await p.wait(250); await p.tap('Backup and export', 800) }
await step(p, 'only new lines', async () => { await p.tap('Food', 800); await p.tap('7', 60); await p.tap('Done', 4500); await open(); await scroll(p, 2000); await p.wait(200); await p.snap(S + 'log.png'); await p.tap('Remove the old activity log', 600); ok('says when there is nothing old', /Nothing to remove/.test(await p.text())); await p.tap('OK', 400); await p.tap('Close', 700) })
await step(p, 'old lines', async () => {
  const money = await today(); await write([60, 30, 7, 6, 2, 0], 1500); ok('9,000 lines, nothing removed by itself', (await log()).length === 9000)
  await open(); await scroll(p, 2000); await p.wait(500); ok('says how large it is', /4\.\d of 5 MB used/.test(await p.text()), (await p.text()).slice(-400)); await p.snap(S + 'log-full.png')
  await p.tap('Remove the old activity log', 700); ok('asks first', /Remove the activity log from before/.test(await p.text())); await p.snap(S + 'log-ask.png'); await p.tap('Cancel', 500); ok('Cancel keeps all', (await log()).length === 9000)
  await p.tap('Remove the old activity log', 700); await p.tap('Remove', 1500); const left = await log(); ok('only the last 7 days are left', left.length === 4500 && left[0]!.includes('line 6 0'), [left.length, left[0]?.slice(0, 40)])
  ok('the size is new', /2\.\d of 5 MB used/.test(await p.text())); ok('expenses as before', await today() === money); await p.tap('Close', 700)
})
await step(p, 'afterwards', async () => { const was = (await log()).length; await p.tap('Food', 800); await p.tap('5', 60); await p.tap('Done', 1500); const now = await log(); ok('the log goes on', now.length === was + 1 && /₹5 Food/.test(now.at(-1)!), now.at(-1)); const money = await today(); await p.reload(); ok('all is there after closing', await today() === money && (await log()).length >= was + 1) })
await step(p, 'full', async () => { await write([3, 0], 5100); await p.run("import('/src/ui/app.ts').then(async a=>{for(let i=0;i<400;i++)a.store.log('test','n'+i);await new Promise(r=>setTimeout(r,2500))})"); const n = (await log()).length; ok('never more than about 10,000 lines', n >= 10_000 && n <= 10_250, n) })
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
