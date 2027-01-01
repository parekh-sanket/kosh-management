import { ok, openPhone, S, step, U } from './lib.ts'
// Ten years of expenses on a phone four times slower than this computer: every page still answers at once, and its amounts are right.
const p = await openPhone(U + '?demo=120', { iPhone: true }), app = <T>(code: string) => p.run<T>(`(async()=>{const a=await import('/src/ui/app.ts');return ${code}})()`)
await p.wait(1500)
// How long the page was busy without a pause, so a finger would have to wait.
await p.run("window.busy=[];(()=>{let b=performance.now();const c=new MessageChannel;c.port1.onmessage=()=>{const n=performance.now();busy.push(Math.round(n-b));b=n;setTimeout(()=>c.port2.postMessage(0),4)};c.port2.postMessage(0)})()")
const most = 400, all: string[] = []
await p.send('Emulation.setCPUThrottlingRate', { rate: 4 })
async function quick(name: string, act: () => Promise<unknown>, ms = 800) {
  await p.run('busy.length=0'); await act(); await p.wait(ms)
  const [longest, seen] = await p.run<[number, number]>('[Math.max(...busy),busy.length]'); all.push(`${name} ${longest}`); ok(`${name}: at once`, seen > 3 && longest < most, `${longest} ms`)
}
const rows = await app<number>('a.store.table.size'); ok('ten years of expenses', rows > 25_000, rows)
await step(p, 'pages', async () => { for (const t of ['Overview', 'Budgets', 'History', 'Home', 'Overview', 'Budgets', 'History']) await quick(t, () => p.tap(t, 0)); await quick('everyone', () => app('a.show(undefined)')); await quick('one person', () => app("a.show('me')")) })
await step(p, 'history', async () => {
  await quick('list of times', () => p.tap('css:.pill.heading', 0)); await quick('all time', () => p.tap('All time', 0), 1200)
  const shown = await p.run<string>("document.querySelector('[data-land] [aria-label]')?.ariaLabel??document.querySelector('[data-land]').ariaLabel??''"), real = await app<number>("a.store.table.all.reduce((s,r)=>s+(r.person==='me'?r.paise:0),0)")
  ok('the total of ten years is right', Number(shown.replace(/[^\d.]/g, '')) * 100 === real, [shown, real]); await p.snap(S + 'years-history.png')
  await quick('scrolling through a year', () => p.run("(async()=>{const s=[...document.querySelectorAll('.scroll.fill')].at(-1);for(let i=0;i<40;i++){s.scrollTop+=1500;await new Promise(requestAnimationFrame)}})()"))
  await p.run("[...document.querySelectorAll('.scroll.fill')].at(-1).scrollTop=0"); await p.wait(500)
  await quick('search', () => p.tap('Search', 0)); for (const c of 'milk') await quick(`letter ${c}`, () => p.type(c), 400)
  await p.snap(S + 'years-search.png'); await quick('search closed', () => p.tap('Close search', 0))
  await p.tap('css:.pill.heading', 500); await quick('dates to choose', () => p.tap('Choose dates', 0))
})
await step(p, 'overview', async () => {
  await p.tap('Overview', 700); await app("a.show(undefined)"); await p.wait(500)
  await quick('analysis', () => p.run("[...document.querySelectorAll('.scroll.fill button')].find(b=>/Worth a look/.test(b.closest('.glass,.card')?.innerText??'')).click()"), 1200)
  ok('it is open', /Analysis/.test(await p.text())); await p.snap(S + 'years-analysis.png')
})
await step(p, 'the year review', async () => {
  await p.tap('Close', 800); await app("a.show('me')"); await p.tap('Home', 700); const open = (y: number) => p.run(`import('/src/ui/review.ts').then(r=>r.openYear(new Date(new Date().getFullYear()-${y},0,1).getTime()))`)
  for (const y of [0, 1, 5, 9]) {
    await quick(`the year ${y} back`, () => open(y), 1700); const said = await p.run<string>("document.querySelector('.review-page .num').ariaLabel"), real = await app<number>(`a.store.table.all.filter(e=>e.person==='me'&&new Date(e.date).getFullYear()===new Date().getFullYear()-${y}).reduce((s,e)=>s+e.paise,0)`)
    ok('its total is right', Math.round(Number(said.replace(/[^\d.]/g, '')) * 100) === real, [said, real]); for (let i = 0; i < 6; i++) await quick(`year ${y}, page ${i + 2}`, () => p.key('ArrowRight'), 250); await p.key('Escape'); await p.wait(500)
  }
  await app('a.show(undefined)'); await quick('the year of everyone', () => open(1), 1200); await p.snap(S + 'years-review.png'); await p.key('Escape'); await p.wait(500); await app("a.show('me')")
  await p.tap('Settings', 800); await quick('the list of years', () => p.tap('Year review', 0)); ok('every year is in it', await p.run<number>("[...document.querySelectorAll('button')].filter(b=>/^20\\d\\d review$/.test(b.ariaLabel??'')).length") >= 10); await p.tap('Close', 800)
  await p.tap('History', 800); await p.drag({ x: 300, y: 420 }, -215, 0, { last: 500 }); const n = await app<number>('a.store.table.size'); await quick('Again', () => p.tap('Again', 0), 1200); ok('one more', await app<number>('a.store.table.size') === n + 1)
})
await step(p, 'adding', async () => {
  await app("a.show('me')"); await p.reload(); await p.wait(900)
  await p.run("window.busy=[];(()=>{let b=performance.now();const c=new MessageChannel;c.port1.onmessage=()=>{const n=performance.now();busy.push(Math.round(n-b));b=n;setTimeout(()=>c.port2.postMessage(0),4)};c.port2.postMessage(0)})()")
  await p.tap('Home', 500); await quick('a category', () => p.tap('Food', 0)); await p.tap('2', 60); await p.tap('5', 60); await quick('Done', () => p.tap('Done', 0), 1300); ok('and it is there', await app<number>('a.store.table.size') === rows + 2)
  await quick('leaving the app', () => app('a.store.backUp()'), 1200)
})
await step(p, 'opening', async () => { const [ms] = await app<number[]>("a.store.readLog().then(t=>[Number(/data (\\d+)[^\\n]*\\n(?![\\s\\S]*Shown after)/.exec(t)[1])])"); all.push(`reading ${ms}`); ok('ten years are read in a moment', ms! < 1000, `${ms} ms`) })
console.log('Longest, in ms:', all.join(', ')); console.log('Years problems:', p.problems.join('\n')); await p.close(); process.exit()
