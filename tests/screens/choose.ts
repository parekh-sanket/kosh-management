import { ok, openPhone, S, step, U } from './lib.ts'
// The category while adding an expense: someone else without it gets their own first one, and a new one can be made there.
const p = await openPhone(U + '?demo=6'); await p.wait(500)
const app = <T,>(code: string) => p.run<T>(`import('/src/ui/app.ts').then(async a=>{const s=a.store,by=n=>s.data.categories.find(c=>c.name===n),who=n=>s.data.people.find(c=>c.name===n)?.id;${code}})`)
const page = "[...document.querySelectorAll('[role=dialog]')].find(e=>e.querySelector('[data-amount]'))"
const now = () => p.run<string>(`(()=>{const e=${page};return e?[...e.querySelectorAll('button[aria-haspopup=menu]')].slice(0,2).map(b=>b.ariaLabel?.startsWith('Person: ')?b.ariaLabel.slice(8):b.innerText.trim()).join()+','+e.querySelector('[data-amount]').innerText.replace(/\\s/g,''):'closed'})()`)
const asks = () => p.run<boolean>("!!document.querySelector('.ask')"), pill = `[...${page}.querySelectorAll('[aria-label^="Person: "]')][0]`
const swipe = async (dy: number, last = 500) => { const at = await p.run<{ x: number; y: number }>(`(()=>{const r=${pill}.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`); await p.drag(at, 0, dy, { steps: 5, last }) }
const to = async (name: string) => { for (let i = 0; i < 9 && !(await now()).includes(`,${name},`); i++) await swipe(-50) }
const open = async (category: string, person: string) => { await app(`a.closeLayers();a.closePanel();a.entry.value=undefined;await new Promise(o=>setTimeout(o,500));a.show(who('${person}'));a.add(by('${category}').id,who('${person}'))`); await p.wait(900) }
const chooser = async () => { await p.run(`${page}.querySelector('button[aria-haspopup=menu]').click()`); await p.wait(500) }
const last = () => app<string>("await s.settled();const e=s.undo.value?.expense;return e?[s.name('people',e.person),s.name('categories',e.categoryID),e.paise/100].join():''")
const firstOf = (name: string) => app<string>(`return s.categoriesFor(who('${name}'))[0].name`)

await step(p, 'someone without the category', async () => {
  const first = await firstOf('Wife'); ok('the example fits: Wife does not have it, and it is not Me\'s first', await app("return !s.belongs(by('Education'),who('Wife'))&&s.categoriesFor(who('Me'))[0].name!=='Education'"))
  await open('Education', 'Me'); for (const k of '45') await p.tap(k, 40); await to('Wife')
  ok('no question', !await asks()); ok('their first category, and the amount stays', await now() === `${first},Wife,₹45`, await now()); await p.snap(S + 'choose-wife.png')
  await to('Me'); ok('back again, the chosen one is back', await now() === 'Education,Me,₹45', await now())
  for (let i = 0; i < 9; i++) await swipe(-50, 0); await p.wait(500); ok('quickly through everybody: never a question, and always one they have', !await asks() && await p.run<boolean>(`import('/src/ui/app.ts').then(a=>{const [c,w]=${JSON.stringify(await now())}.split(','),s=a.store;return s.belongs(s.data.categories.find(x=>x.name===c),s.data.people.find(x=>x.name===w).id)})`), await now())
  await to('Wife'); await p.tap('Done', 1300); ok('saved like that', await last() === `Wife,${first},45`, await last()); ok('the category did not change for anybody', await app("return !s.belongs(by('Education'),who('Wife'))"))
})
await step(p, 'chosen from the list', async () => {
  await open('Education', 'Me'); await p.run(`${pill}.click()`); await p.wait(500); await p.tap('Wife', 600); ok('also from the list of people', !await asks() && (await now()).startsWith(`${await firstOf('Wife')},Wife`), await now())
})
await step(p, 'a new category', async () => {
  await open('Food', 'Me'); for (const k of '12') await p.tap(k, 40); await chooser(); await p.snap(S + 'choose-list.png'); await p.tap('Add category', 900); await p.snap(S + 'choose-add.png')
  await p.tap('New category', 900); await p.tap('Name', 300); await p.type('Gym 99'); await p.wait(200); await p.key('Enter'); await p.snap(S + 'choose-new.png'); await p.tap('Save', 1200)
  ok('it is chosen, and the amount stays', await now() === 'Gym 99,Me,₹12', await now()); ok('nothing is open above it', await p.run("!document.querySelector('.sheet')&&!document.querySelector('.menu')")); await p.snap(S + 'choose-back.png')
  ok('only for Me', await app("const c=by('Gym 99');return s.belongs(c,who('Me'))&&!s.belongs(c,who('Wife'))")); await p.tap('Done', 1300); ok('saved with it', await last() === 'Me,Gym 99,12', await last())
})
await step(p, 'one that someone else has', async () => {
  await open('Food', 'Me'); await p.tap('8', 40); await chooser(); await p.tap('Add category', 900); await p.tap('Salon', 1000)
  ok('it is chosen, for both now', await now() === 'Salon,Me,₹8' && await app("return s.belongs(by('Salon'),who('Me'))&&s.belongs(by('Salon'),who('Wife'))"), await now())
})
await step(p, 'changed my mind', async () => {
  await open('Food', 'Me'); await p.tap('7', 40); await chooser(); await p.tap('Add category', 900); await p.tap('New category', 900); const count = await app("return s.data.categories.length")
  await p.run("[...document.querySelectorAll('.sheet')].at(-1).querySelector('[aria-label=Close]').click()"); await p.wait(700); await p.run("[...document.querySelectorAll('.sheet')].at(-1).querySelector('[aria-label=Close]').click()"); await p.wait(800)
  ok('everything is as it was', await now() === 'Food,Me,₹7' && await app("return s.data.categories.length") === count, await now())
})
await step(p, 'made for someone else', async () => {
  await open('Food', 'Me'); await chooser(); await p.tap('Add category', 900); await p.tap('New category', 900); await p.tap('Name', 300); await p.type('Only Wife'); await p.key('Enter'); await p.wait(200)
  await p.run("(()=>{const s=[...document.querySelectorAll('.sheet')].at(-1),b=n=>[...s.querySelectorAll('button')].find(e=>e.innerText.trim()===n);b('Wife').click()})()"); await p.wait(200); await p.run("(()=>{const s=[...document.querySelectorAll('.sheet')].at(-1);[...s.querySelectorAll('button')].find(e=>e.innerText.trim()==='Me').click()})()"); await p.wait(200); await p.tap('Save', 1200)
  ok('a category this person does not have is not chosen', await now().then(n => n.startsWith('Food,Me')) && await app("return !!by('Only Wife')&&!s.belongs(by('Only Wife'),who('Me'))"), await now())
})
await step(p, 'an old expense', async () => {
  await app("a.closeLayers();a.entry.value=undefined;await new Promise(o=>setTimeout(o,500));s.save({id:'OLD',paise:33300,categoryID:by('Education').id,person:who('Me'),payment:s.usable('payments'),date:Date.now(),note:'fees'});a.edit(s.undo.value.expense)"); await p.wait(900)
  await to('Wife'); ok('goes to their first one', !await asks() && (await now()).startsWith(`${await firstOf('Wife')},Wife`), await now()); await to('Me'); ok('and back to what it was', (await now()).startsWith('Education,Me,₹333'), await now())
  await to('Wife'); await p.tap('Close', 700); ok('closed without Done, nothing is changed', await app("const e=s.table.get('OLD');return s.name('categories',e.categoryID)+s.name('people',e.person)") === 'EducationMe')
})
await step(p, 'someone without any category', async () => {
  await app("s.saveItem('people',{id:'NEW1',name:'Ravi',icon:'person',archived:false});for(const c of s.active('categories'))if(s.belongs(c,'NEW1'))s.saveItem('categories',{...c,people:s.active('people').map(x=>x.id).filter(x=>x!=='NEW1'&&s.belongs(c,x))});await s.settled()")
  ok('the example fits', await app("return s.categoriesFor('NEW1').length===0")); await open('Food', 'Me'); await p.tap('6', 40); await p.run(`${pill}.click()`); await p.wait(500); await p.tap('Ravi', 600); ok('only then it asks', await asks()); await p.snap(S + 'choose-none.png')
  await p.tap('Cancel', 500); ok('cancelled: stays', await now() === 'Food,Me,₹6', await now()); await p.run(`${pill}.click()`); await p.wait(500); await p.tap('Ravi', 600); await p.tap('Add one', 900); await p.tap('Travel', 1000); ok('added: goes on with that person', await now() === 'Travel,Ravi,₹6', await now())
})
console.log('P problems:', p.problems); await p.close(); process.exit()
