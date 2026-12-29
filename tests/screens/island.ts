import { ok, openPhone, S, step, U } from './lib.ts'
// The message that comes out of the camera: its shape at every moment, what it says in every case, and phones without that camera.
type P = Awaited<ReturnType<typeof openPhone>>
const phone = async (width = 393, height = 852, top = 59) => {
  const p = await openPhone(U + '?demo', { width, height })
  await p.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom: 0, left: 0, right: 0 } }); await p.run('dispatchEvent(new Event("resize"))'); await p.wait(300)
  return p
}
const add = async (p: P, keys: string, then = 1200) => { await p.tap('Food', 700); for (const k of keys) await p.tap(k === '.' ? 'Point' : k, 30); await p.tap('Done', then) }
const shown = (p: P) => p.run<boolean>('!!document.querySelector(".island.on")')
/** Its black shape as one box, and whether all of its corners are equally round. */
const shape = (p: P) => p.run<{ x: number; y: number; w: number; h: number; r: number }>(`(()=>{const b=[...document.querySelectorAll('.island .body i')].map(e=>e.getBoundingClientRect()),l=Math.min(...b.map(r=>r.left)),t=Math.min(...b.map(r=>r.top)),c=b.slice(2);
  return {x:l,y:t,w:Math.max(...b.map(r=>r.right))-l,h:Math.max(...b.map(r=>r.bottom))-t,r:c.every(r=>Math.abs(r.width-r.height)<.5&&Math.abs(r.width-c[0].width)<.5)?c[0].width/2:-1}})()`)
/** What is outside of it, or cut off. */
const wrong = (p: P) => p.run<string>(`(()=>{const i=document.querySelector('.island').getBoundingClientRect(),o=[];for(const e of document.querySelectorAll('.island .one,.island .pill,.island .beside')){const r=e.getBoundingClientRect();if(r.left<i.left+8||r.right>i.right-8||r.bottom>i.bottom-6||r.top<i.top+4)o.push('outside '+e.innerText);if(e.scrollWidth>e.clientWidth+1&&e.classList.contains('one'))o.push('cut '+e.innerText);if(i.top<20&&i.height>100&&r.top<48&&r.right>134&&r.left<259)o.push('behind the camera '+e.innerText)}return o.join('; ')})()`)
const at = (p: P, ms: number) => p.run(`document.querySelector('.island').getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=${ms}})`)
const until = (p: P, on: boolean) => p.run(`new Promise(ok=>{const f=()=>!!document.querySelector('.island.on')===${on}&&document.querySelector('.island').getAnimations({subtree:true}).length?ok(1):requestAnimationFrame(f);f()})`)

// One phone after another, so that the computer stays free for other work.
for (const part of [
  async () => {
    const p = await phone()
    await step(p, 'its shape', async () => {
      await add(p, '250', 0); await until(p, true); let was = 0
      for (const ms of [1, 60, 130, 220, 320]) { await at(p, ms); const s = await shape(p); if (ms === 1) ok('starts as the camera', Math.abs(s.w - 124) < 8 && Math.abs(s.h - 36) < 6 && Math.abs(s.y - 11) < 2, s); ok(`a true pill after ${ms} ms`, s.r > 0 && s.w >= was && s.x >= 0 && s.x + s.w <= 393, s); was = s.w }
      await p.run("document.querySelector('.island').getAnimations({subtree:true}).forEach(a=>a.play())"); await p.wait(700); const s = await shape(p)
      ok('371 by 160, as Apple allows', Math.abs(s.w - 371) < 1 && Math.abs(s.h - 160) < 1 && Math.abs(s.r - 44) < 1, s)
      await p.wait(2200); const c = await shape(p); ok('gets small beside the camera', c.w > 180 && c.w < 260 && Math.abs(c.h - 37) < 1, c); await p.wait(1700); ok('and goes away', !await shown(p))
    })
    await step(p, 'the add page goes first', async () => {
      await p.tap('Food', 900); await p.tap('5', 40)
      await p.run(`window.both=0;window.came=0;window.saved=0;window.stop=0;(function f(){const on=!!document.querySelector('.island.on'),d=[...document.querySelectorAll('#app button')].find(b=>/^(Done|Saved)/.test((b.ariaLabel||b.innerText||'').trim())),g=d?.closest('[role=dialog]');if(on&&g&&+getComputedStyle(g).opacity>.05)both++;if(on)came||=performance.now();if(!stop)requestAnimationFrame(f)})();addEventListener('click',()=>saved=performance.now(),{capture:true,once:true})`)
      await p.tap('Done', 40); const kept = await p.run<boolean>("import('/src/ui/app.ts').then(a=>a.store.undo.value?.kind==='added')"); await p.wait(1000)
      const [both, after] = await p.run<[number, number]>('stop=1,[both,came-saved]')
      ok('saved at once', kept); ok('the message never shares the screen with the add page', !both && after > 0, [both, after]); ok('and still comes quickly', after < 600, after); await p.wait(4500)
    })
    await step(p, 'another page', async () => { await add(p, '5', 900); const was = await shown(p); await p.run("[...document.querySelectorAll('#app button')].find(b=>b.ariaLabel==='Settings').click()"); await p.wait(700); ok('it does not cover a page that opens', was && !await shown(p)); await p.tap('Close', 700) })
    await step(p, 'a big amount', async () => { await add(p, '9999999.99'); ok('fits', !await wrong(p), await wrong(p)); await p.snap(S + 'island-big.png') })
    await step(p, 'changed', async () => { await p.tap('Edit, ', 900); await p.tap('Delete digit', 60); await p.tap('Done', 1200); ok('shows the new amount', /9\.9/.test(await p.text()) && !await wrong(p), await wrong(p)); await p.wait(4500) })
    const many = () => p.run<number>("import('/src/ui/app.ts').then(a=>a.store.table.size)")
    await step(p, 'delete', async () => {
      const before = await many(); await add(p, '7'); const at = await p.find('Delete, '); await p.tap(at, 40); await p.tap(at, 500); ok('asks first, and a double tap deletes nothing', await many() === before + 1 && /Delete ₹7\?/.test(await p.text())); await p.snap(S + 'island-ask.png')
      await p.tap('Cancel', 500); ok('Cancel: it stays', await many() === before + 1 && !await shown(p)); await add(p, '8'); await p.tap('Delete, ', 500); await p.tap('Delete', 700); ok('deletes only this one', await many() === before + 1); await p.wait(2300)
    })
    await step(p, 'edit opens out of it', async () => {
      await add(p, '250'); const y = "(()=>{const e=[...document.querySelectorAll('[role=dialog] [data-amount]')].at(-1),r=e.getBoundingClientRect();return r.y+r.height/2})()"
      const was = await p.run<number>("(()=>{const r=document.querySelector('.island .said .b').getBoundingClientRect();return r.y+r.height/2})()"), button = await p.find('Edit, ')
      await p.run(`window.seen=[];(function f(){const e=document.querySelector('[role=dialog]');if(e&&seen.length<60){const r=e.getBoundingClientRect();seen.push([${y},r.bottom])}if(seen.length<60)requestAnimationFrame(f)})()`); await p.tap(button, 1300)
      const seen = await p.run<number[][]>('seen'), up = seen.map(s => s[0]!), low = seen.map(s => s[1]!)
      ok('the amount starts where it was', Math.abs(up[0]! - was) < 60, [was, up.slice(0, 4)]); ok('it only goes down, never back', up.every((v, i) => !i || v >= up[i - 1]! - .5) && low.every((v, i) => !i || v >= low[i - 1]! - .5), up.slice(0, 20)); ok('it moves, and arrives', up.at(-1)! - up[0]! > 80 && Math.abs(low.at(-1)! - 852) < 1, [up.at(-1), low.at(-1)])
      await p.tap('Close', 900); ok('closed again', !await p.run("!!document.querySelector('[role=dialog]')"))
    })
    await step(p, 'the finger', async () => {
      const small = () => p.run<boolean>("!!document.querySelector('.island.little')")
      await add(p, '6'); await p.drag({ x: 196, y: 90 }, 0, -40); ok('swiping up makes it small', await small()); await p.drag({ x: 100, y: 30 }, 0, -24); ok('and once more away', !await shown(p))
      await add(p, '6'); await p.drag({ x: 100, y: 145 }, 0, -40); ok('also from a button, without pressing it', await small() && !await p.run("!!document.querySelector('[role=dialog]')")); await p.tap('Show Edit and Delete', 700); ok('the small one opens again', await shown(p) && !await small()); await p.wait(5500)
    })
    await step(p, 'switched off', async () => { const before = await many(); await p.run("import('/src/ui/app.ts').then(a=>{a.settings.message.value=false})"); await add(p, '6'); ok('off: saved without a message', !await shown(p) && await many() === before + 1); await p.run("import('/src/ui/app.ts').then(a=>{a.settings.message.value=true})"); await p.wait(500); ok('on again: nothing old comes out', !await shown(p)) })
    ok('no problems', !p.problems.length, p.problems); await p.close()
  },
  async () => {
    const p = await phone(); await p.run("import('/src/ui/app.ts').then(a=>{a.settings.appearance.value='Light'})"); await p.wait(300)
    await step(p, 'light', async () => { await add(p, '50'); ok('light: fits', !await wrong(p), await wrong(p)); await p.snap(S + 'island-light.png') }); await p.close()
  },
  ...([[375, 812, 47], [375, 667, 20]] as const).map(([w, h, top]) => async () => {
    const p = await phone(w, h, top)
    await step(p, `${w} by ${h}`, async () => { await add(p, '250'); const s = await shape(p); ok(`${h}: below the clock`, s.y >= top && s.h < 135 && !await wrong(p), [s, await wrong(p)]); await p.snap(S + `island-${h}.png`) }); await p.close()
  }),
]) await part()
process.exit()
