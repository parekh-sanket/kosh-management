// What was on the phone is gone. Does it come back from online?
import { S, ok, openPhone, step } from './lib.ts'
import { fakeFirestore } from '../server.ts'
const cloud = await fakeFirestore(), p = await openPhone('http://127.0.0.1:5180/')
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.fakeServer='${cloud.address}';{const me=()=>{const u=sessionStorage.getItem('fake')||'';return u?{uid:u,email:u+'@example.com',token:async()=>'token-'+u}:undefined};window.fakeGoogle={current:async()=>me(),enter:async()=>{sessionStorage.setItem('fake','ann');return me()},leave:async()=>sessionStorage.removeItem('fake')}}` })
await p.reload()
const text = () => p.text(), wipe = (names: string[]) => p.run(`Promise.all(${JSON.stringify(names)}.map(n=>new Promise(k=>{const r=indexedDB.deleteDatabase(n);r.onsuccess=r.onerror=()=>k(1);r.onblocked=()=>setTimeout(()=>k(2),500)})))`)
await step(p, 'first', async () => {
  ok('a new phone offers to bring it back', /Used Kosh before\?/.test(await text())); await p.snap(S + 'welcome.png')
  await p.tap('Used Kosh before?', 900); await p.tap('Continue with Google', 1500); await p.tap('Close', 800); ok('gone after signing in', !/Used Kosh before\?/.test(await text()))
  await p.tap('Food', 700); for (const k of '250') await p.tap(k, 60); await p.tap('Done', 900); await p.wait(2500); ok('online', [...cloud.docs.keys()].some(k => k.includes('expenses.')))
})
await step(p, 'only the expenses are gone', async () => { await wipe(['expenses']); await p.reload(); await p.wait(3000); ok('back by itself', /₹\s*250/.test(await text()), (await text()).slice(0, 200)) })
await step(p, 'everything is gone', async () => {
  await wipe(['expenses', 'expenses-sync']); await p.run('localStorage.clear();sessionStorage.clear()'); await p.reload(); await p.wait(1500)
  ok('empty', !/₹\s*250/.test(await text())); await p.tap('Used Kosh before?', 900); await p.tap('Continue with Google', 2000); await p.tap('Close', 800); ok('back after signing in', /₹\s*250/.test(await text()), (await text()).slice(0, 200))
  await p.reload(); await p.wait(700); ok('and stored on the phone again', /₹\s*250/.test(await text()))
})
console.log('R problems:', p.problems.join('\n')); await p.close(); process.exit()
