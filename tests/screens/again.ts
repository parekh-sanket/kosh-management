import { look, ok, openPhone, S, step } from './lib.ts'
// "Again" in History: the same expense once more, today. Once for one tap, with everything it had, and never for something that was removed.
const p = await openPhone('http://127.0.0.1:5180/?demo=12'), app = <T = any>(code: string) => p.run<T>(`import('/src/ui/app.ts').then(async a=>{const s=a.store;${code}})`), count = () => app<number>('return s.table.size')
const first = async () => app<any>("const id=[...document.querySelectorAll('.swipe[data-key]')].find(e=>{const r=e.getBoundingClientRect();return r.top>330&&r.bottom<720}).dataset.key,e=s.table.get(id),r=document.querySelector('.swipe[data-key=\"'+id+'\"]').getBoundingClientRect();return {...e,x:300,y:r.top+30}")
const open = async () => { const e = await first(); await p.drag({ x: e.x, y: e.y }, -215, 0, { last: 500 }); return e }, seen = () => p.run<string[]>("[...document.querySelectorAll('.swipe.open .behind button')].map(b=>b.ariaLabel)")
await step(p, 'one more', async () => {
  await p.tap('History', 900); await p.tap('css:.scroll .row button:first-child', 900)
  const e = await open(), was = await count(), spent = await app<number>("return s.spentOn({person:'me'})"); ok('three buttons behind a line', (await seen()).join() === 'Again,Edit,Delete', await seen()); await p.snap(S + 'again-swipe.png')
  const bad = await p.run<string[]>("(()=>{const r=[...document.querySelectorAll('.swipe.open .behind button')].map(b=>b.getBoundingClientRect());return r.flatMap((a,i)=>[a.left<0||a.right>innerWidth?'off the screen':'',r[i+1]&&a.right>r[i+1].left?'over each other':'']).filter(Boolean)})()"); ok('beside each other', !bad.length, bad)
  await p.tap('Again', 1500); await p.snap(S + 'again-saved.png'); const now = await app<any>("return s.table.all.at(-1)")
  ok('one expense more', await count() === was + 1, [was, await count()]); ok('the same amount, category, person, way to pay and note', ['paise', 'categoryID', 'person', 'payment', 'note'].every(k => now[k] === e[k]), [e, now]); ok('today, now', Math.abs(now.date - Date.now()) < 5000); ok('the old one stays as it was', await app<boolean>(`const o=s.table.get('${e.id}');return o.date===${e.date}&&o.paise===${e.paise}`))
  ok('the total goes up by it', await app<number>("return s.spentOn({person:'me'})") === spent + e.paise); ok('the message at the top says so', await p.run("!!document.querySelector('.island')&&getComputedStyle(document.querySelector('.island')).opacity!=='0'")); ok('the line is closed again', !(await seen()).length)
  await p.reload(); await p.wait(700); ok('it is still there after opening again', await count() === was + 1)
})
await step(p, 'quick fingers', async () => {
  await p.tap('History', 900); await open(); let was = await count(); const at = await p.find('Again'); for (let i = 0; i < 5; i++) await p.tap(at, 25); await p.wait(1400); ok('five quick taps add one', await count() === was + 1, [was, await count()])
  if (await p.run("/Add a note/.test(document.body.innerHTML)")) await p.tap('Close', 600)
  was = await count(); const e = await first(); await p.wait(3500); await p.hold({ x: e.x, y: e.y }, 700); await p.snap(S + 'again-hold.png'); await p.tap('Again', 1300); ok('holding a line has it too', await count() === was + 1, [was, await count()])
})
await step(p, 'without the message', async () => { await app('a.settings.message.value=false'); await p.wait(3500); await open(); await p.tap('Again', 900); ok('it is said in a window', /Added again/.test(await p.text())); await p.snap(S + 'again-off.png'); await p.tap('OK', 500); await app('a.settings.message.value=true') })
await step(p, 'everyone', async () => {
  await app('a.show(undefined)'); await p.wait(900); const was = await count(); await open(); await p.tap('Again', 700); ok('All only shows: it asks to switch', await count() === was && /Switch to/.test(await p.text())); await p.tap('Switch to', 1400); ok('and then adds one, for that person', await count() === was + 1); await app("a.show('me')")
})
await step(p, 'what was removed', async () => {
  await p.wait(3000); const e = await first(); await app(`s.saveItem('categories',{...s.category('${e.categoryID}'),archived:true});await s.settled()`); await p.wait(600); await p.drag({ x: e.x, y: e.y }, -215, 0, { last: 500 }); ok('nothing new for a removed category', (await seen()).join() === 'Edit,Delete', await seen()); await app(`s.saveItem('categories',{...s.category('${e.categoryID}'),archived:false})`)
})
await step(p, 'the smallest phone', async () => { await p.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await p.reload(); await p.wait(700); await p.tap('History', 900); await p.run("[...document.querySelectorAll('.scroll.fill')].at(-1).scrollTop=260"); await p.wait(500); await p.run("(()=>{})()"); const e = await app<any>("const l=[...document.querySelectorAll('.swipe[data-key]')].find(e=>{const r=e.getBoundingClientRect();return r.top>130&&r.bottom<430}).getBoundingClientRect();return {x:290,y:l.top+30}"); await p.drag(e, -215, 0, { last: 500 }); await p.snap(S + 'again-320.png'); ok('they fit', (await seen()).length === 3 && await p.run("[...document.querySelectorAll('.swipe.open .behind button')].every(b=>b.getBoundingClientRect().left>=0)")); // The line itself is pulled aside, on purpose.
  const wrong = (await look(p)).filter(w => !w.startsWith('sticks out')); ok('nothing over each other', !wrong.length, wrong) })
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
