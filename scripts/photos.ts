// Takes every photo for the README and the guides again, with made-up expenses. Run `npm run dev` first, then: node scripts/photos.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { openPhone } from '../tests/phone.ts'

const U = 'http://127.0.0.1:5180/', to = 'docs/photos/', p = await openPhone(U, { width: 520, height: 895, touch: false })
// As if it were the middle of the month, so there is something to see and something left.
const { identifier } = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,by=new real(new real().getFullYear(),new real().getMonth(),20,19,30).getTime()-real.now();globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+by]))}static now(){return real.now()+by}}}` })
await p.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
const open = async (what = '') => { await p.go(`${U}?demo=12${what}`); await p.run(`(()=>{const s=document.createElement('style');s.textContent='html,.desk body{background:transparent!important}.desk #app{box-shadow:0 0 0 10px #000,0 0 0 11px #333!important}';document.head.append(s)})()`); await p.wait(1800) }
const shot = async (name: string, wait = 1200) => {
  await p.wait(wait)
  const [x, y, width, height] = await p.run<[number, number, number, number]>("(()=>{const r=document.querySelector('#app').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
  const r = await p.send('Page.captureScreenshot', { format: 'png', clip: { x: x - 12, y: y - 12, width: width + 24, height: height + 24, scale: 1 } }) as { data: string }
  writeFileSync(`${to}${name}.png`, Buffer.from(r.data, 'base64')); console.log(name)
}
const app = (code: string) => p.run(`import('/src/ui/app.ts').then(a=>{${code}})`)

await open(); await shot('home')
await p.tap('Food', 900); for (const k of '250') await p.tap(k, 80); await shot('add'); await p.run("[...document.querySelectorAll('[role=dialog] button[aria-haspopup=menu]')][0].click()"); await shot('add-category'); await p.key('Escape'); await p.wait(500); await p.tap('Done', 0); await shot('saved', 1500)
await open(); await p.tap('Overview', 1500); await shot('overview'); await p.tap('History', 1200); await shot('history')
await p.tap('Budgets', 1500); await shot('budgets'); await p.tap('Can I buy it?', 1000); for (const k of '1500') await p.tap(k, 80); await shot('buy'); await p.tap('Close', 900)
await p.tap('New budget', 1000); for (const k of '30000') await p.tap(k, 80); await p.tap('From', 700); await shot('start-day'); await p.run("[...document.querySelectorAll('.menu button')].find(b => b.innerText.trim() === '5').click()"); await shot('new-budget'); await p.tap('Close', 900); await p.tap('Settings', 1000); await shot('settings'); await p.tap('Close', 900)
await p.tap('Home', 700); await app('a.show(undefined)'); await shot('all'); await app("a.show('me')")
await open('&review'); await p.wait(600)
for (const [i, name] of ['total', 'top', 'change'].entries()) { if (i) await p.key('ArrowRight'); await shot(`review-${name}`, 2300) }
// A year needs more months than the other pictures.
await p.go(`${U}?demo=30&review=year`); await p.run("(()=>{const s=document.createElement('style');s.textContent='html,.desk body{background:transparent!important}.desk #app{box-shadow:0 0 0 10px #000,0 0 0 11px #333!important}';document.head.append(s)})()"); await p.wait(2600); await p.key('ArrowRight'); await shot('year-months', 2300)
await open(); await p.tap('History', 1200); await p.drag({ x: 380, y: 480 }, -215, 0, { last: 600 }); await shot('again')
await app("a.settings.appearance.value='Light'"); await open(); await shot('home-light')

// The large picture on top of the README.
await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
const picture = (file: string) => `data:image/png;base64,${readFileSync(file).toString('base64')}`
const phones = [['review-total', 'Month review', 'Last month as an animated story'], ['add', 'Quick to add', 'Tap, type, done'], ['home', 'Your month', 'What is left, at a glance'], ['budgets', 'Budgets', 'See what is left in each one'], ['overview', 'Overview', 'See where the money goes']]
const page = `<style>*{margin:0;box-sizing:border-box}body{width:1600px;height:870px;background:radial-gradient(900px 520px at 50% 56%,#2c3452,transparent),radial-gradient(700px 420px at 8% 100%,#3a2447,transparent),radial-gradient(700px 420px at 95% 100%,#173b40,transparent),#060607;color:#f7f7f8;font-family:-apple-system,system-ui,sans-serif;overflow:hidden}
header{display:flex;align-items:center;justify-content:center;gap:20px;padding-top:50px}header img{width:76px;border-radius:18px}h1{font-size:46px;font-weight:600;letter-spacing:-.02em}header p{font-size:21px;color:#a4a4ac;margin-top:2px}
main{display:flex;justify-content:center;gap:22px;margin-top:40px}figure{width:276px;text-align:center}figure img{width:276px;display:block}b{display:block;font-size:20px;font-weight:600;margin-top:14px}span{font-size:15.5px;color:#a4a4ac}</style>
<header><img src="${picture('public/icon-512.png')}"><div><h1>Kosh Management</h1><p>A free expense manager for iPhone and Android. Works without internet.</p></div></header><main>${phones.map(([f, t, s]) => `<figure><img src="${picture(`${to}${f}.png`)}"><b>${t}</b><span>${s}</span></figure>`).join('')}</main>`
await p.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 870, deviceScaleFactor: 1.5, mobile: false }); await p.send('Page.navigate', { url: 'about:blank' }); await p.wait(300)
await p.run(`document.write(${JSON.stringify(page)});document.close()`); await p.wait(1200); await p.snap(`${to}showcase.png`); console.log('showcase')
// What is new, for the README. The same look as the large picture.
const news = [['year-months', 'Your year', 'The whole year as a short story'], ['again', 'The same again', 'Swipe, and it is added today'], ['add-category', 'Add a category on the spot', 'What you typed stays'], ['start-day', 'Budgets from any day', 'The 5th, or the day your salary comes']]
const newsPage = page.replace(/<header>.*<\/main>/s, `<main>${news.map(([f, t, s]) => `<figure><img src="${picture(`${to}${f}.png`)}"><b>${t}</b><span>${s}</span></figure>`).join('')}</main>`).replace('width:1600px;height:870px', 'width:1240px;height:740px').replace('gap:22px;margin-top:40px', 'gap:30px;margin-top:36px')
await p.send('Emulation.setDeviceMetricsOverride', { width: 1240, height: 740, deviceScaleFactor: 1.5, mobile: false }); await p.send('Page.navigate', { url: 'about:blank' }); await p.wait(300)
await p.run(`document.write(${JSON.stringify(newsPage)});document.close()`); await p.wait(1200); await p.snap(`${to}new.png`); console.log('new')
// Other phones: a small one, a usual Android, and one that is folded open.
const sizes = [[360, 640, 'Overview'], [412, 867, ''], [750, 784, 'Budgets']] as const, shots: string[] = []
for (const [width, height, tab] of sizes) {
  const a = await openPhone(`${U}?demo=12`, { width, height, top: 0, bottom: 0, scale: 2 })
  await a.wait(1200); if (tab) await a.tap(tab, 1500)
  shots.push((await a.send('Page.captureScreenshot', { format: 'png' }) as { data: string }).data); await a.close()
}
await p.send('Emulation.setDeviceMetricsOverride', { width: 1240, height: 720, deviceScaleFactor: 1.5, mobile: false }); await p.send('Page.navigate', { url: 'about:blank' }); await p.wait(300)
await p.run(`document.write(${JSON.stringify(`<style>*{margin:0}body{height:720px;background:radial-gradient(700px 460px at 50% 55%,#2c3452,transparent),#0b0b0f;display:flex;align-items:center;justify-content:center;gap:44px}img{display:block;border:8px solid #000;outline:1px solid #55555e;border-radius:34px}</style>${shots.map((s, i) => `<img src="data:image/png;base64,${s}" height="${[455, 616, 557][i]}">`).join('')}`)});document.close()`)
await p.wait(900); await p.snap(`${to}phones.png`); console.log('phones')
if (p.problems.length) console.log(p.problems)
await p.close(); process.exit()
