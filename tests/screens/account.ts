import { S, ok, openPhone, scroll, step } from './lib.ts'
import { fakeFirestore } from '../server.ts'
import type { Phone } from '../phone.ts'
const cloud = await fakeFirestore()
/** Signs in without Google. Everything after that is the real thing. */
const open = async (uid: string) => {
  const p = await openPhone('http://127.0.0.1:5180/')
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.fakeServer='${cloud.address}';{const me=()=>{const u=localStorage.getItem('fake')||'';return u?{uid:u,email:u+'@example.com',token:async()=>'token-'+u}:undefined};window.fakeGoogle={current:async()=>me(),enter:async()=>{localStorage.setItem('fake',localStorage.getItem('next')||'${uid}');return me()},leave:async()=>localStorage.removeItem('fake')}}` })
  await p.reload(); return p
}
const spend = async (p: Phone, what: string, keys: string) => { await p.tap(what, 700); for (const k of keys) await p.tap(k, 60); await p.tap('Done', 900) }
const signIn = async (p: Phone) => { await menu(p); await p.tap('Google account', 700); await p.tap('Continue with Google', 1200) }
const menu = async (p: Phone) => { for (let i = 0; i < 30 && await p.run("!!document.querySelector('.island.on')"); i++) await p.wait(300); await p.tap('Settings', 700); if (!/No copy online yet|sign in again|Could not copy/.test(await p.text())) await scroll(p, 900); await p.wait(250) }
const away = async (p: Phone) => { await p.tap('Close', 700) }
const net = (p: Phone, offline: boolean) => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
const text = (p: Phone) => p.text(), items = () => [...cloud.docs.keys()]
const a = await open('ann'), b = await open('ann')
await step(a, 'sign in', async () => {
  await spend(a, 'Food', '250'); ok('nothing asked before signing in', cloud.made.asked === 0)
  await menu(a); await a.tap('Google account', 700); await a.snap(S + 'account-off.png'); await a.tap('Continue with Google', 1500); await a.snap(S + 'account-on.png')
  ok('copied', /Everything is copied/.test(await text(a)), (await text(a)).slice(-300)); ok('online', items().filter(k => k.includes('expenses.')).length === 1); await away(a)
})
await step(b, 'second phone', async () => { await signIn(b); await away(b); ok('second phone shows it', /₹\s*250/.test(await text(b)), (await text(b)).slice(0, 300)); await b.snap(S + 'account-second.png') })
await step(a, 'without internet', async () => {
  await net(a, true); await a.wait(300); await spend(a, 'Travel', '70'); await a.wait(2200); ok('added offline', /₹\s*320/.test(await text(a)))
  const n = cloud.made.writes; await net(a, false); await a.wait(1800); ok('copied when back', cloud.made.writes > n)
  await b.run('dispatchEvent(new Event("online"))'); await b.wait(1200); ok('other phone follows', /₹\s*320/.test(await text(b)), (await text(b)).slice(0, 300))
})
await step(a, 'opens again', async () => { await a.reload(); await a.wait(1800); await menu(a); ok('still signed in', /Everything is copied/.test(await text(a)), (await text(a)).slice(-300)); await a.snap(S + 'account-menu.png'); await away(a) })
await step(a, 'free amount used up', async () => { cloud.made.mode = 'full'; await spend(a, 'Food', '5'); await a.wait(2200); await menu(a); ok('says it waits', /goes on tomorrow/.test(await text(a)), (await text(a)).slice(-300)); cloud.made.mode = 'ok'; await a.tap('Google account', 700); await a.tap('Copy now', 1200); ok('goes on', /Everything is copied/.test(await text(a))); await away(a) })
await step(b, 'another account', async () => {
  await b.run('dispatchEvent(new Event("online"))'); await b.wait(1000)
  await menu(b); await b.tap('Google account', 700); await b.tap('Sign out', 900); await b.snap(S + 'account-out.png'); await b.tap('Sign out', 700)
  ok('expenses stay', (await away(b), /₹\s*325/.test(await text(b))), (await text(b)).slice(0, 300))
  await b.run('localStorage.setItem("next","bob")'); await signIn(b); ok('asks first', /Change to bob@example.com/.test(await text(b)), (await text(b)).slice(0, 300)); await b.snap(S + 'account-change.png'); await b.tap('Change', 1800); await away(b)
  ok('starts empty', /₹\s*0/.test(await text(b)) && !/325/.test(await text(b)), (await text(b)).slice(0, 300)); await spend(b, 'Food', '9'); await b.wait(2200)
  ok('kept apart', items().filter(k => k.includes('/bob/items/expenses.')).length === 1 && items().filter(k => k.includes('/ann/items/expenses.')).length === 3, items().filter(k => k.includes('expenses')))
  await a.run('dispatchEvent(new Event("online"))'); await a.wait(1000); ok('nobody else sees it', /₹\s*325/.test(await text(a)))
  await b.run('localStorage.setItem("next","ann")'); await menu(b); await b.tap('Google account', 700); await b.tap('Sign out', 900); await b.tap('Sign out', 700); await b.tap('Continue with Google', 900); await b.tap('Change', 1800); await away(b)
  ok('first account comes back', /₹\s*325/.test(await text(b)), (await text(b)).slice(0, 300))
})
ok('never refused', cloud.made.refused === 0)
console.log('A problems:', [...a.problems, ...b.problems].filter(t => !/ERR_INTERNET_DISCONNECTED|429/.test(t)).join('\n')); await a.close(); await b.close(); cloud.close(); process.exit()
