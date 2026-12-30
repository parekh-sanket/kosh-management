import { mkdirSync } from 'node:fs'
import { openPhone, type Phone } from '../phone.ts'
export { openPhone }
/** Pictures of what was on the screen end up here. */
export const S = new URL('../../node_modules/.pictures/', import.meta.url).pathname, U = 'http://127.0.0.1:5180/'
mkdirSync(S, { recursive: true })
export const scroll = (p: Phone, y: number) => p.run(`(()=>{const s=[...document.querySelectorAll('.scroll.fill')].at(-1);s.scrollTop=${y}})()`)
export const ok = (name: string, good: unknown, more: unknown = '') => console.log(good ? '  ok ' : 'FAIL ', name, good ? '' : more)
export const step = async (p: Phone, name: string, f: () => Promise<any>) => { try { await f() } catch (e) { console.log('FAIL ', name, String(e).split('\n')[0]); await p.snap(`${S}fail-${name.replaceAll(' ', '_')}.png`) } }
/** What is wrong on the screen now: text or buttons over each other, cut off, or out of the screen. It goes by the real box of every piece of text that can be seen. */
export const look = (p: Phone) => p.run<string[]>(`(()=>{
  const app=document.getElementById('app'),wide=innerWidth,out=[],all=[],walk=document.createTreeWalker(app,NodeFilter.SHOW_TEXT)
  for(let n;n=walk.nextNode();){
    const e=n.parentElement;if(!n.data.trim()||e.closest('svg,.behind,.digits,[aria-hidden=true]')||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
    const g=document.createRange();g.selectNodeContents(n);const r=g.getBoundingClientRect();let l=r.left,t=r.top,q=r.right,b=r.bottom,side=false,cut=''
    for(let a=e;a&&a!==app;a=a.parentElement){const c=getComputedStyle(a),k=a.getBoundingClientRect();if(c.overflowX==='visible')continue
      const scroll=/auto|scroll/.test(c.overflowX)&&a.scrollWidth>a.clientWidth+1;if(scroll)side=true
      if(!scroll&&!side&&(q>k.right+1.5||l<k.left-1.5)&&(c.textOverflow!=='ellipsis'||/flex|grid/.test(c.display))&&c.webkitLineClamp==='none')cut||='cut without dots'
      l=Math.max(l,k.left);q=Math.min(q,k.right);if(c.overflowY!=='visible'){t=Math.max(t,k.top);b=Math.min(b,k.bottom)}}
    if(q-l<2||b-t<2||t>innerHeight||b<0)continue
    const h=e.closest('button,.ask,.menu,.glass,.pill'),hb=h&&h.getBoundingClientRect();if(hb&&!cut&&(q>hb.right+1||l<hb.left-1||b>hb.bottom+3||t<hb.top-3))cut='out of its button'
    if(/₹|^[\\d,.]+$/.test(n.data)&&!/[a-z]{3}/i.test(n.data)&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).textOverflow==='ellipsis')cut||='an amount is cut'
    if(!side&&(q>wide-3||l<3))cut||='off the screen'
    const x=Math.min(Math.max((l+q)/2,1),wide-1),top=document.elementFromPoint(x,Math.min(Math.max((t+b)/2,1),innerHeight-1));if(!top||!(top.contains(e)||e.contains(top)))continue
    const name=n.data.trim().slice(0,22);if(cut)out.push(cut+': '+name);if(name.length<2)continue;all.push({e,l,t,r:q,b,name})}
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],c=all[j],w=Math.min(a.r,c.r)-Math.max(a.l,c.l),h=Math.min(a.b,c.b)-Math.max(a.t,c.t);if(w>2&&h>5&&a.e.closest('.scroll')===c.e.closest('.scroll')&&!a.e.contains(c.e)&&!c.e.contains(a.e))out.push('over each other: '+a.name+' / '+c.name)}
  const seen=e=>{let r=e.getBoundingClientRect(),l=r.left,t=r.top,q=r.right,b=r.bottom;for(let a=e.parentElement;a&&a!==app;a=a.parentElement){const c=getComputedStyle(a);if(c.overflowX!=='visible'){const k=a.getBoundingClientRect();l=Math.max(l,k.left);q=Math.min(q,k.right);t=Math.max(t,k.top);b=Math.min(b,k.bottom)}}return{l,t,r:q,b}}
  const parts=[...app.querySelectorAll('button,input[type=text],.circle')].filter(e=>!e.closest('[aria-hidden=true],.behind,.tap,.digits')&&e.tabIndex!==-1&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>({e,...seen(e),name:(e.ariaLabel||e.placeholder||e.innerText||e.className).trim().slice(0,24)})).filter(p=>{if(p.r-p.l<3||p.b-p.t<3)return false;const top=document.elementFromPoint((p.l+p.r)/2,(p.t+p.b)/2);return top&&(p.e.contains(top)||top.contains(p.e))})
  /* A page scrolls behind the bars, that is meant so. */const roll=e=>e.closest('.island,.scroll'),hits=(a,c)=>roll(a.e)===roll(c.e)&&Math.min(a.r,c.r)-Math.max(a.l,c.l)>2&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>2&&!a.e.contains(c.e)&&!c.e.contains(a.e)
  for(let i=0;i<parts.length;i++){for(let j=i+1;j<parts.length;j++)if(hits(parts[i],parts[j])&&!(getComputedStyle(parts[i].e).position==='absolute'&&parts[i].e.parentElement.contains(parts[j].e)))out.push('controls over each other: '+parts[i].name+' / '+parts[j].name);for(const a of all)if(hits(parts[i],a)&&!a.e.closest('.tabs,.bar'))out.push('text under a control: '+a.name+' / '+parts[i].name)}
  // Buttons that push each other off, or stick out.
  for(const e of app.querySelectorAll('button,.glass')){if(e.closest('.side,[aria-hidden=true],.behind,.island')||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;let s=false;for(let a=e.parentElement;a&&a!==app;a=a.parentElement)if(/auto|scroll/.test(getComputedStyle(a).overflowX)&&a.scrollWidth>a.clientWidth+1)s=true;const r=e.getBoundingClientRect();if(!s&&r.width&&r.width<wide&&r.bottom>0&&r.top<innerHeight&&(r.right>wide+1||r.left<-1))out.push('sticks out: '+(e.ariaLabel||e.innerText).slice(0,30))}
  return [...new Set(out)].slice(0,6)})()`)
