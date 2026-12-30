import { ok, openPhone, S, step, U } from './lib.ts'
// What only an Android does: its back button, vibrating, installing, and saving a file.
const p = await openPhone(U + '?demo', { width: 360, height: 732, top: 0, bottom: 0, scale: 3 })
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.felt=[];Object.defineProperty(Navigator.prototype,'vibrate',{value(ms){felt.push(ms);return true}});window.shared=[];Navigator.prototype.canShare=d=>d.files.every(f=>f.type==='text/plain');Navigator.prototype.share=async d=>{shared.push(d.files[0].name)};window.saved=[];HTMLAnchorElement.prototype.click=function(){saved.push(this.download)}` })
await p.reload()
const app = <T = any>(code: string) => p.run<T>(`import('/src/ui/app.ts').then(a=>{const s=a.store,ps=s.active('people'),cs=s.active('categories');${code}})`)
/** As the phone does it. False when there is no step left: then the app closes. */
const back = async (then = 650) => { const { currentIndex: i, entries } = await p.send('Page.getNavigationHistory'), to = entries[i - 1]; if (!to || !to.url.startsWith(U) || i <= start) return false; await p.send('Page.navigateToHistoryEntry', { entryId: to.id }); await p.wait(then); return true }
const place = async () => (await p.send('Page.getNavigationHistory')).currentIndex as number
const start = await place(), open = () => app<string>("return [a.screen.value!=='Home'&&a.screen.value,...a.layers.value.filter(l=>!l.closing).map(()=>'page'),a.entry.value&&'adding',a.panel.value&&'list',a.question.value&&'question'].filter(Boolean).join(' ')")
await step(p, 'one after another', async () => {
  ok('nothing to go back to on Home', !await back())
  for (const tab of ['Overview', 'Budgets', 'History']) await p.tap(tab, 500)
  ok('three pages are one step', await place() === start + 1); await back(); ok('back to Home', await open() === '', await open()); ok('and then the app closes', !await back())
  await p.tap('Food', 800); await back(); ok('closes the add page', await open() === '', await open())
  await p.tap('Food', 800); await p.run("document.querySelector('[role=dialog] [aria-haspopup]').click()"); await p.wait(500); ok('a list is open', await open() === 'adding list', await open()); await back(); ok('first the list', await open() === 'adding', await open()); await back(); ok('then the page', await open() === ''); ok('nothing left', !await back())
  await p.tap('Food', 800); await p.tap('Close', 800); ok('closed with its button: no step left', await place() === start || !await back(), await place())
  await p.tap('Budgets', 600); await p.tap('New budget', 800); await p.tap('From', 600); await back(); await back(); ok('a pop-up on another page', await open() === 'Budgets', await open()); await back(); ok('then Home', await open() === '')
})
await step(p, 'settings', async () => {
  const title = () => p.run<string>("[...document.querySelectorAll('.sheet .title,.sheet .heading')].map(e=>e.innerText).join('|')")
  await p.tap('Settings', 800); await p.tap('Appearance', 700); await back(800); ok('from a page inside back to the menu', await open() === 'page' && /Animations/.test(await p.text()), await title()); await back(); ok('then it closes', await open() === '')
  await p.tap('Settings', 800); await p.tap('Appearance', 700); await p.tap('Back', 700); await back(); ok('after its own back button', await open() === ''); ok('nothing left there', !await back())
  await p.tap('Settings', 800); await p.tap('Appearance', 700); await p.tap('Close', 900); ok('closed from inside: nothing left', !await back(), await place())
  await p.tap('Budgets', 600); await p.tap('Settings', 800); await p.tap('Appearance', 700); await p.tap('Close', 200); await back(); ok('back right after closing it goes on to Home', await open() === '', await open())
})
await step(p, 'search, questions and the review', async () => {
  await p.tap('History', 700); await p.tap('Search', 600); await p.type('chai'); await p.run('document.activeElement.blur()'); await back(); ok('closes the search', await p.run("!document.querySelector('#app input')") && await open() === 'History'); await back()
  await p.tap('History', 700); await p.run("document.querySelector('.swipe button').click()"); await p.wait(800); const n = await app('return s.table.size'); await p.tap('Delete', 500); ok('asks', /question/.test(await open())); await back(); ok('back is Cancel', await open() === 'History adding' && await app('return s.table.size') === n, await open()); await back(); await back()
  await p.run("import('/src/ui/review.ts').then(r=>r.openReview(r.lastMonth()))"); await p.wait(1200); ok('the review is open', await p.run("!!document.querySelector('.review')")); await back(900); ok('closes the review', !await p.run("!!document.querySelector('.review')")); ok('and nothing is left', !await back())
})
await step(p, 'quickly and at random', async () => {
  for (let i = 0; i < 25; i++) { await p.run(`{const all=[...document.querySelectorAll('#app button')].filter(b=>b.checkVisibility()&&!b.closest('[aria-hidden=true]')&&!/Delete|Remove|Connection|Google|website/.test((b.ariaLabel||'')+b.innerText));all[${i * 37}%all.length]?.click()}`); await p.wait(i % 3 ? 120 : 500); if (i % 4 === 3) await back(150) }
  await p.wait(1200); let n = 0; while (await back(500)) if (++n > 12) break
  ok('back always ends on Home, with nothing open', await open() === '' && n <= 12, `${await open()} after ${n}`)
  await p.tap('Budgets', 600); await p.reload(); await p.wait(900); ok('after starting again nothing is left', !await back(), await place())
})
await step(p, 'vibration', async () => {
  await p.tap('Food', 800); await p.run('felt.length=0'); for (const k of '125') await p.tap(k, 60); ok('every key ticks, long enough to feel', await p.run('felt.length===3&&felt.every(ms=>ms>=15&&ms<=30)'), await p.run('felt')); await p.tap('Done', 900); ok('and Done', await p.run('felt.length') === 4); await p.wait(4000)
  await app('a.settings.vibration.value=false'); await p.tap('Food', 800); await p.tap('5', 60); ok('not when it is off', await p.run('felt.length') === 4); await back()
})
await step(p, 'installing', async () => {
  await p.tap('Settings', 800); ok('offers the Home Screen', /Put Kosh on the Home Screen/.test(await p.text())); await p.snap(S + 'android-settings.png')
  await p.tap('Put Kosh on the Home Screen', 600); ok('explains it when the browser has no window for it', /menu of your browser/.test(await p.text())); await p.snap(S + 'android-install.png'); await back()
  await p.run("{const e=new Event('beforeinstallprompt',{cancelable:true});window.asked=0;e.prompt=async()=>{window.asked++};dispatchEvent(e)}"); await p.tap('Put Kosh on the Home Screen', 500); ok("opens the browser's own window", await p.run('window.asked') === 1 && !/menu of your browser/.test(await p.text()))
  await p.run("dispatchEvent(new Event('appinstalled'))"); await p.wait(300); ok('gone once it is there', !/Put Kosh on the Home Screen/.test(await p.text())); await back()
})
await step(p, 'saving a backup', async () => {
  await p.tap('Settings', 800); await p.run("[...document.querySelectorAll('.sheet button')].find(b=>b.innerText.startsWith('Backup and export')).click()"); await p.wait(800); await p.run("[...document.querySelectorAll('.sheet button')].find(b=>/^Save/.test(b.innerText)).click()"); await p.wait(900); await p.snap(S + 'android-backup.png')
  await p.tap('Save on this phone', 500); ok('keeps the file on the phone', await p.run("saved.length===1&&/\\.json$/.test(saved[0])"), await p.run('saved'))
  await p.run("[...document.querySelectorAll('.sheet button')].find(b=>/^Save/.test(b.innerText)).click()"); await p.wait(900); await p.tap('Share', 500); ok('or shares it as text', await p.run("shared.length===1&&/\\.txt$/.test(shared[0])"), await p.run('shared'))
})
await step(p, 'words', async () => ok('never says iPhone', !/iPhone/.test(await p.text())))
ok('no problems', !p.problems.length, p.problems.slice(0, 3)); await p.close()
// Another browser, that makes the page itself lower for the keyboard.
const k = await openPhone(U + '?demo', { width: 360, height: 732, top: 0, bottom: 0 }), size = (height: number) => k.send('Emulation.setDeviceMetricsOverride', { width: 360, height, deviceScaleFactor: 2, mobile: true })
await k.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/100.0.0.0 Mobile Safari/537.36' }); await k.reload()
await step(k, 'a page made lower by the keyboard', async () => {
  const note = () => k.run<number>("Math.round(document.activeElement.getBoundingClientRect().bottom)"), app = () => k.run<number>("document.getElementById('app').getBoundingClientRect().height"); await k.tap('Food', 800); await k.tap('5', 60); await k.tap('Add a note', 200); await size(430); await k.wait(700); await k.snap(S + 'android-keyboard.png')
  ok('the page keeps its height, and the note is above it', await app() === 732 && await note() <= 430 && await note() > 300, [await app(), await note()]); await k.type('Chai'); await k.tap('Finish note', 200); await size(732); await k.wait(900); ok('everything is back in place', await app() === 732 && await k.run("document.getElementById('app').style.top===''")); await k.tap('Done', 900); ok('saved with its note', await k.run("import('/src/ui/app.ts').then(a=>[...a.store.table.all].some(e=>e.note==='Chai'&&e.paise===500))"))
})
await step(k, 'half of the screen while typing an amount', async () => { await k.wait(4200); await k.tap('Food', 800); for (const c of '12') await k.tap(c, 60); await size(420); await k.wait(700); await k.snap(S + 'android-half.png'); ok('the amount and every key are there', /12/.test(await k.text()) && await k.run("[...document.querySelectorAll('[role=dialog] button')].filter(b=>/^([0-9]|Done|Point)$/.test(b.ariaLabel||b.innerText.trim())).every(b=>b.getBoundingClientRect().bottom<=420)")) })
ok('no problems with the keyboard', !k.problems.length, k.problems.slice(0, 3)); await k.close()
// Unfolded, and a tablet.
const f = await openPhone(U + '?demo', { width: 750, height: 784, top: 0, bottom: 0 })
await step(f, 'folded open', async () => { ok('fills the height, in the middle, without a phone around it', await f.run("(()=>{const r=document.getElementById('app').getBoundingClientRect();return r.height===784&&r.width===480&&r.x===135&&!document.documentElement.matches('.desk')})()")); await f.snap(S + 'android-open.png'); await f.tap('Food', 700); await f.tap('5', 60); await f.send('Emulation.setDeviceMetricsOverride', { width: 411, height: 912, deviceScaleFactor: 2, mobile: true }); await f.wait(600); ok('folding it keeps what was typed', /₹\s*5/.test(await f.text()) && await f.run("document.getElementById('app').offsetWidth") === 411) })
await step(f, 'folded open while a note is typed', async () => {
  const size = (width: number, height: number) => f.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }), fits = (h: number) => f.run<boolean>(`document.getElementById('app').getBoundingClientRect().height===${h}&&!document.querySelector('.keys')`)
  await f.tap('Add a note', 300); await f.type('Tea'); await size(750, 784); await f.wait(700); ok('fits, with its keypad', await fits(784) && await f.run("[...document.querySelectorAll('[role=dialog] button')].find(b=>/Done/.test(b.innerText)).checkVisibility({opacityProperty:true,visibilityProperty:true})")); ok('and the note', await f.run("[...document.querySelectorAll('input')].some(i=>i.value==='Tea')"))
  await f.run("document.querySelector('input').focus()"); await size(750, 430); await f.wait(700); ok('half of the screen fits', await f.run("document.getElementById('app').getBoundingClientRect().height===430")); await size(411, 912); await f.wait(700); ok('and back', await fits(912)); await f.tap('Done', 900)
})
await step(f, 'the keyboard put away with the back button', async () => {
  const see = (height: number) => f.run(`(()=>{const v=visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>${height}});v.dispatchEvent(new Event('resize'))})()`)
  await f.wait(4200); await f.tap('Food', 800); await f.tap('5', 60); await f.tap('Add a note', 300); await see(560); await f.wait(500); ok('the keypad makes room', await f.run("!!document.querySelector('.keys')")); await see(912); await f.wait(700); ok('the keypad is back', await f.run("!document.querySelector('.keys')&&!document.activeElement.matches('input')")); await f.tap('Close', 600)
})
ok('no problems when folding', !f.problems.length, f.problems.slice(0, 3)); await f.close()
process.exit()
