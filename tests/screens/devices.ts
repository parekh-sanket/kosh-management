import { devices } from '../devices.ts'
import { look, ok, openPhone, S, step, U } from './lib.ts'
// The whole app on every phone of tests/devices.ts: nothing over something else, cut off, under the camera or out of the screen, and every button can be reached.
// `node tests/screens/devices.ts S25` does those with that in their name, `2/6` the second of six parts. PICTURES=1 keeps a picture of every page, LETTERS=Verdana takes other letters, LOOK=Light the light look.
const [what = ''] = process.argv.slice(2), part = /^(\d+)\/(\d+)$/.exec(what), letters = process.env.LETTERS
const chosen = devices.filter((d, i) => part ? i % Number(part[2]) === Number(part[1]) - 1 : d.name.includes(what))
for (const d of chosen) {
  const { name, width, height, top = 0, bottom = 0, scale } = d, p = await openPhone(U + '?demo', { width, height, top, bottom, scale, iPhone: !d.android })
  // Android has other letters. Arial is about as wide as Roboto, and has no medium weight, as on many phones.
  const face = letters ?? (d.android ? 'Arial' : '')
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(face ? `body{font-family:${face}!important}.b{font-weight:700!important}` : '')};document.head.append(s)})` })
  await p.reload()
  if (process.env.LOOK) await p.run(`import('/src/ui/app.ts').then(a=>{a.settings.appearance.value=${JSON.stringify(process.env.LOOK)}})`)
  let bad = 0, seen = 0
  const problems = async (page: string) => {
    // On half of a screen, Home scrolls below the tab bar.
    const found = (await look(p)).filter(t => height > 500 || !/ \/ (Home|Overview|Budgets|History)/.test(t))
    found.push(...await p.run<string[]>(`(()=>{const app=document.getElementById('app'),out=[],high=innerHeight,top=${top},end=high-${bottom}
      if(app.offsetHeight!==high||app.offsetWidth!==(innerWidth>500?480:innerWidth)||innerWidth<320)out.push('the app is '+app.offsetWidth+' by '+app.offsetHeight+' on '+innerWidth+' by '+high)
      if(document.scrollingElement.scrollWidth>innerWidth||document.scrollingElement.scrollTop)out.push('the page itself can scroll')
      for(const e of app.querySelectorAll('button,input,.menu,.ask,[role=dialog]')){if(e.closest('[aria-hidden=true],.behind,.tap,.island')||e.tabIndex===-1&&e.tagName==='BUTTON'||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
        let s=false;for(let a=e.parentElement;a&&a!==app;a=a.parentElement)if(/auto|scroll/.test(getComputedStyle(a).overflowY)&&a.scrollHeight>a.clientHeight+1)s=true
        const r=e.getBoundingClientRect(),n=(e.ariaLabel||e.placeholder||e.innerText||e.className).trim().slice(0,30);if(s||!r.width)continue
        if(r.bottom>(e.matches('button,input')?end:high)+1)out.push('below the screen: '+n+' by '+Math.round(r.bottom-end));if(r.top<top-1&&e.matches('button,input'))out.push('under the clock: '+n)
        if(e.matches('button')&&(r.height<28&&r.width<40||r.width<22))out.push('too small to tap: '+n+' '+Math.round(r.width)+'x'+Math.round(r.height))}
      for(const e of app.querySelectorAll('.menu>.scroll,.sheet>.scroll,.page>.scroll')){if(e.checkVisibility()&&!e.closest('[aria-hidden=true]')&&e.clientHeight<90&&e.scrollHeight>e.clientHeight+8)out.push('hardly any room to scroll: '+e.clientHeight)}
      return[...new Set(out)].slice(0,6)})()`))
    seen++; if (found.length) { bad++; ok(`${name}, ${page}`, false, found) }
    if (found.length || process.env.PICTURES) await p.snap(`${S}device-${process.env.TAG ?? ''}${name.replace(/\W+/g, '-')}-${page.replace(/\W+/g, '-')}.png`)
  }
  const roll = "[...document.querySelectorAll('#app .scroll')].filter(e=>e.checkVisibility()&&!e.closest('[aria-hidden=true]')&&e.scrollHeight>e.clientHeight+8).at(-1)"
  const down = async (page: string) => { await problems(page); for (let i = 1; i < 7; i++) { if (!await p.run(`(()=>{const s=${roll};if(!s)return false;const was=s.scrollTop;s.scrollTop+=s.clientHeight*.8;return s.scrollTop>was+4})()`)) break; await p.wait(250); await problems(`${page} ${i}`) } await p.run(`{const s=${roll};if(s)s.scrollTop=0}`); await p.wait(150) }
  const app = (code: string) => p.run(`import('/src/ui/app.ts').then(a=>{const s=a.store,ps=s.active('people'),cs=s.active('categories');${code}})`), shut = async () => { await app('a.closePanel()'); await p.wait(500) }
  const lists = async (page: string) => { const all = "[...document.querySelectorAll('#app [aria-haspopup]')].filter(b=>!b.closest('[aria-hidden=true]')&&b.checkVisibility())", n = await p.run<number>(all + '.length'); for (let i = 0; i < n; i++) { await p.run(`${all}[${i}]?.scrollIntoView({block:'nearest'})`); await p.wait(60); await p.run(`${all}[${i}]?.click()`); await p.wait(420); if (await p.run("!!document.querySelector('#app .menu')")) await problems(`${page}, list ${i + 1}`); await shut() } }
  const go = (page: string, f: () => Promise<any>) => step(p, `${name}, ${page}`, async () => { try { await f() } catch (e) { bad++; await p.snap(`${S}stopped-${name.replace(/\W+/g, '-')}-${page}.png`); await p.reload(); throw e } })
  const type = async (digits: string) => { for (const k of digits) await p.tap(k === '.' ? 'Point' : k, 40) }
  await go('home', async () => { for (const look of ['Glasses', 'Line', 'Ball']) { await app(`a.settings.homeTop.value='${look}'`); await p.wait(400); await problems(`home as ${look}`) } await down('home'); await lists('home') })
  await go('tabs', async () => { for (const tab of ['Overview', 'Budgets', 'History']) { await p.tap(tab, 900); await down(tab); await lists(tab) } })
  await go('all together', async () => { await app('a.show(undefined)'); for (const tab of ['Home', 'Overview', 'Budgets', 'History']) { await p.tap(tab, 800); await problems(`all, ${tab}`) } await app('a.show(ps[0].id)') })
  await go('adding', async () => { await p.tap('Home', 700); await p.tap('Food', 800); await problems('adding, empty'); await lists('adding'); await type('1250.5'); await problems('adding'); await p.tap('Add a note', 500); await p.type('Lunch with everyone from work'); await problems('adding, a note'); await p.tap('Finish note', 500); await p.tap('Done', 700); await problems('saved'); await p.wait(1700); await problems('saved, small'); await p.wait(2300) })
  await go('changing', async () => { await p.tap('History', 800); await p.run("document.querySelector('.swipe button').click()"); await p.wait(800); await problems('changing'); await p.tap('Delete', 500); await problems('question'); await p.tap('Cancel', 400); await p.tap('Close', 600) })
  await go('budgets', async () => { await p.tap('Budgets', 700); await p.tap('New budget', 800); await type('2500'); await problems('new budget'); await lists('new budget'); await p.run("document.querySelectorAll('.pad').forEach(e=>e.scrollTop=0)"); await p.tap('Close', 600); await p.tap('Can I buy it?', 800); await type('500'); await problems('can I buy it'); await lists('can I buy it'); await p.run("document.querySelectorAll('.pad').forEach(e=>e.scrollTop=0)"); await p.tap('Close', 600); await p.run("[...document.querySelectorAll('#app button')].filter(b=>/(left|over)/.test(b.innerText)&&b.offsetHeight>80)[0].click()"); await p.wait(800); await problems('a budget'); await lists('a budget'); await p.run("document.querySelectorAll('.pad').forEach(e=>e.scrollTop=0)"); await p.tap('Close', 600) })
  await go('settings', async () => {
    await p.tap('Home', 700); await p.tap('Settings', 800); await down('settings')
    const rows = await p.run<string[]>("[...document.querySelectorAll('.sheet button')].filter(b=>b.offsetHeight>40&&b.offsetWidth>200).map(b=>b.innerText.split('\\n')[0])")
    for (const r of rows) { await p.run(`[...document.querySelectorAll('.sheet button')].filter(b=>b.innerText.startsWith(${JSON.stringify(r)})).at(-1)?.click()`); await p.wait(550); await down('settings, ' + r); if (await p.run("[...document.querySelectorAll('.sheet button')].some(b=>b.ariaLabel==='Back')")) await p.tap('Back', 500); else { await app('a.question.value=undefined'); await p.wait(300) } }
    await app('a.closeLayers()'); await p.wait(500)
  })
  await go('editors', async () => { for (const [file, part] of [['category', 'CategoryEditor'], ['category', 'AddCategory'], ['analysis', 'Analysis']]) { await p.run(`Promise.all([import('/src/ui/app.ts'),import('/src/pages/${file}.tsx'),import('/node_modules/.vite/deps/preact.js')]).then(([a,b,h])=>{const s=a.store,c=s.active('categories')[0],w=s.active('people')[0].id;a.present(close=>h.h(b.${part},{category:c,person:w,categoryID:c.id,month:Date.now(),close}))})`); await p.wait(900); await down(part!); await lists(part!); await app('a.closeLayers()'); await p.wait(500) } })
  await go('month review', async () => { await p.tap('Home', 700); if (!await p.run("!!document.querySelector('.review-button')")) return; await p.run("document.querySelector('.review-button').click()"); await p.wait(1500); for (let i = 1; i < 9 && await p.run("!!document.querySelector('.review')"); i++) { await problems(`month review ${i}`); await p.run("[...document.querySelectorAll('.review button')].find(b=>/^Next/.test(b.ariaLabel||b.innerText))?.click()"); await p.wait(900) } })
  if (p.problems.length) { bad++; ok(`${name}: no problems`, false, p.problems.slice(0, 2)) }
  ok(`${name}, ${width} by ${height}: ${seen} pages`, !bad, `${bad} with something wrong`); await p.close()
}
process.exit()
