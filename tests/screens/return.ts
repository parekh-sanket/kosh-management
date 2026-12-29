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
const dot = () => p.run("!!document.querySelector('.unsafe')")
await step(p, 'warns', async () => {
  ok('no warning while copied', !await dot()); await p.run("sessionStorage.removeItem('fake')"); await p.reload(); await p.wait(2500); ok('warns when signed out by itself', await dot()); await p.snap(S + 'unsafe.png')
  await p.tap('Settings', 700); ok('says why', /Please sign in again/.test(await text())); await p.tap('Close', 700)
  await p.run("sessionStorage.setItem('fake','ann')"); await p.reload(); await p.wait(2500); ok('warning goes away', !await dot())
})
await step(p, 'only the expenses are gone', async () => { await wipe(['expenses']); await p.reload(); await p.wait(3000); ok('back by itself', /₹\s*250/.test(await text()), (await text()).slice(0, 200)) })
await step(p, 'everything is gone', async () => {
  await wipe(['expenses', 'expenses-sync']); await p.run('localStorage.clear();sessionStorage.clear()'); await p.reload(); await p.wait(1500)
  ok('no warning without expenses', !await dot()); ok('empty', !/₹\s*250/.test(await text())); await p.tap('Used Kosh before?', 900); await p.tap('Continue with Google', 2000); await p.tap('Close', 800); ok('back after signing in', /₹\s*250/.test(await text()), (await text()).slice(0, 200))
  await p.reload(); await p.wait(700); ok('and stored on the phone again', /₹\s*250/.test(await text()))
})
await step(p, 'an expense before signing in, and slow internet', async () => {
  // On the first phone Cash was removed and there was a limit; then the app was deleted and added again.
  const app = (code: string) => p.run(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`); await app("s.saveBudget({id:'LIMIT',paise:2500000,period:1,person:'me'});s.removeItem('categories',s.data.categories.find(c=>c.name==='Fun'));await s.settled()"); await p.wait(3500)
  const forget = async () => { await wipe(['expenses', 'expenses-sync']); await p.run('localStorage.clear();sessionStorage.clear()'); await p.reload(); await p.wait(1200) }
  const slow = (latency: number) => p.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 })
  await forget(); await p.tap('Used Kosh before?', 900); await slow(2500); await p.tap('Continue with Google', 500); await p.tap('Close', 700); ok('Home says the expenses are coming', /Getting your expenses/.test(await text()), (await text()).slice(0, 300)); await p.snap(S + 'coming.png')
  await p.wait(8500); ok('then they are there, and it is gone', /₹\s*250/.test(await text()) && !/Getting your expenses/.test(await text()), (await text()).slice(0, 300)); await slow(0)
  await forget(); await p.tap('Food', 700); for (const k of '40') await p.tap(k, 60); await p.tap('Done', 5500); await p.tap('Settings', 700); await p.tap('Google account', 800); await p.tap('Continue with Google', 3500); await p.tap('Close', 800)
  ok('both the old and the new one count', await app("return s.spentOn({person:'me'})") === 29000, await app("return s.spentOn({person:'me'})")); ok('the limit is back, and what was removed stays away', await app("return s.data.budgets.length===1&&s.data.budgets[0].paise===2500000&&!s.active('categories').some(c=>c.name==='Fun')")); await p.snap(S + 'back.png')
})
await step(p, 'never signed in', async () => {
  await wipe(['expenses', 'expenses-sync']); await p.run('localStorage.clear();sessionStorage.clear()'); await p.reload(); await p.wait(1000)
  await p.tap('Food', 700); await p.tap('9', 60); await p.tap('Done', 900); ok('warns after the first expense', await dot()); await p.wait(5500); await p.tap('Settings', 700); { const t = await text(); ok('Settings says it first', t.includes('No copy online yet') && t.indexOf('No copy online yet') < t.indexOf('Appearance')) }; await p.snap(S + 'unsafe-settings.png')
})
await step(p, 'inside the app, like on an iPhone', async () => {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.assign(window.fakeGoogle,{inside:true,goToGoogle:()=>{history.replaceState(null,'','/#state=1&'+(sessionStorage.getItem('nobody')?'error=access_denied':'id_token=x'));location.reload()},arrived:async a=>{if(a.get('error'))throw Object.assign(new Error(),{code:'user-cancelled'});sessionStorage.setItem('fake','ann');return window.fakeGoogle.current()}})` })
  await p.run("sessionStorage.setItem('nobody','1')"); await p.reload(); await p.wait(800)
  const enter = async () => { await p.tap('Settings', 700); await p.tap('Google account', 800); await p.tap('Continue with Google', 2500) }
  await enter(); ok('cancelled: just goes on', !/Could not|Signed in/.test(await text()) && await dot())
  await p.run("sessionStorage.removeItem('nobody')"); await enter(); ok('signed in after coming back', /Signed in/.test(await text()) && /₹\s*299/.test(await text()), (await text()).slice(-400)); await p.tap('OK', 600); await p.wait(1500)
  ok('nothing left in the address', await p.run('location.hash') === ''); ok('no warning any more', !await dot()); await p.reload(); await p.wait(1500); ok('says it only once', !/Signed in/.test(await text()))
})
await step(p, 'signed in on top of the app', async () => {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.fakeGoogle.goToGoogle=()=>({close(){window.closedIt=true}})` })
  await p.run("localStorage.removeItem('expenses.account');sessionStorage.removeItem('fake')"); await p.reload(); await p.wait(800); ok('signed out', await dot())
  await p.tap('Settings', 700); await p.tap('Google account', 800); await p.tap('Continue with Google', 600)
  await p.run("sessionStorage.setItem('fake','ann');localStorage.setItem('expenses.account','ann@example.com');localStorage.setItem('expenses.signed',String(Date.now()))"); await p.wait(3500)
  ok('the app below follows', /Signed in/.test(await text()) && /Everything is copied/.test(await text()), (await text()).slice(-300)); ok("Google's page is closed", await p.run('window.closedIt')); await p.tap('OK', 500); ok('no warning', !await dot())
})
await step(p, 'the phone says nothing is visible', async () => {
  const high = () => p.run("document.getElementById('app').getBoundingClientRect().height")
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Object.getOwnPropertyDescriptor(VisualViewport.prototype,'height').get;window.seen=0;Object.defineProperty(VisualViewport.prototype,'height',{get(){return window.seen??real.call(this)}})}` })
  await p.reload(); await p.wait(700); ok('not a black screen', await high() === 852, await high())
  await p.run('window.seen=500'); await p.tap('Food', 800); await p.run("document.querySelector('input').focus();visualViewport.dispatchEvent(new Event('resize'))"); await p.wait(300); ok('the page stays as high as it is, and the note is above the keyboard', await high() === 852 && await p.run('document.activeElement.getBoundingClientRect().bottom') <= 500, await high())
  await p.run("document.activeElement.blur()"); await p.wait(600); ok('full again after it', await high() === 852, await high())
})
console.log('R problems:', p.problems.join('\n')); await p.close(); process.exit()
