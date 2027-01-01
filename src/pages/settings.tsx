import { arrive } from '../ui/flow.ts'
import type { ComponentChildren, RefObject, VNode } from 'preact'
import { flushSync } from 'preact/compat'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { backupText, readBackup, spreadsheet } from '../core/backup.ts'
import { dayMonth, sameYear, year } from '../core/dates.ts'
import { yearsOf } from '../core/review.ts'
import { newFilter } from '../core/filter.ts'
import { localDay } from '../core/store.ts'
import { brief, choiceIcon, listed, meID, newID, nouns, paymentIcons, peopleIcons, type Category, type Choice } from '../core/model.ts'
import { account, getReady, signIn, signOut, status, syncNow, unsafe } from '../online/account.ts'
import { useBack } from '../ui/back.ts'
import { canInstall, install } from '../ui/install.ts'
import { calm, confirm, demo, filter, iPhone, isAll, noteCounts, present, question, reviewCounts, settings, someone, speeds, store, tell, touch, warnChoices, who, root } from '../ui/app.ts'
import { moves, pause, place, still } from '../ui/motion.ts'
import { Pour } from '../ui/liquid.tsx'
import { safeTop } from '../ui/overlays.tsx'
import { colour } from '../ui/theme.ts'
import { ReorderList, Swipe } from '../ui/move.tsx'
import { BottomBar, Button, CategoryIcon, Chevron, ChoiceIcon, cx, EditorPage, Glow, hexOfChoice, IconGrid, IconTile, MainButton, NameField, nextHex, Pill, RemoveButton, Scroll, SheetBar, Sign, Tick } from '../ui/parts.tsx'
import { openYear, yearName } from '../ui/review.ts'
import { fresh, internet, look, site, update } from '../ui/updates.ts'
import { arrange, sweep } from '../ui/sweep.ts'
import { layoutText, readLayout, sectionHint, sectionTitle, type Section } from '../ui/sections.ts'
import { AddCategory, CategoryEditor } from './category.tsx'
import { HomeLayoutOptions, HomeTopOptions } from './home.tsx'

type Page = 'appearance' | 'speed' | 'vibration' | 'message' | 'review' | 'year' | 'notes' | 'warnings' | 'home' | 'overview' | 'categories' | 'people' | 'payments' | 'account' | 'backup' | 'connection'
interface PageProps { back: () => void; close: () => void }
const warning = (percent: number) => percent ? `When ${percent}% is spent` : 'Only when it is over'
const Info = ({ children, side = 6 }: { children: ComponentChildren; side?: number }) => <span class="small m" style={{ display: 'block', padding: `4px ${side}px 12px` }}>{children}</span>

/** The settings menu. Each row opens its own page, which slides in over the menu. */
export function Settings({ close, page: first }: { close: () => void; page?: Page }) {
  const [at, setAt] = useState<{ page: Page | undefined; from: Page | 'menu' | undefined; held?: boolean }>({ page: first, from: undefined }), menuAt = useRef(0)
  const divs = useRef(new Map<string, HTMLElement>()), was = useRef(new Map<string, string>()), finger = useRef({ id: -1, x: 0, y: 0, then: 0, on: false, page: first })
  /** Where both pages are, also halfway, so that the next movement goes on from there. */
  const look = () => { was.current = new Map([...divs.current].map(([name, el]) => [name, place(el).transform])) }
  const go = (page?: Page) => { calm(); if (at.page === page && !at.held) return; look(); setAt(old => ({ page, from: old.page === page ? old.from : old.page ?? 'menu' })) }, back = () => go()
  // Both pages move together. The one that leaves stays until it is out of sight.
  const pages = at.from ? [at.from, at.page ?? 'menu'] as const : [at.page ?? 'menu'] as const
  useLayoutEffect(() => {
    if (!at.from || at.held) return
    const done = () => setAt(now => now.from === at.from && now.page === at.page ? { page: now.page, from: undefined } : now), deeper = !!at.page, time = { ...moves(260), fill: 'both' as const }
    for (const el of divs.current.values()) el.style.transform = ''
    if (still()) { done(); return }
    const run = (name: string, start: string, end: string) => { const el = divs.current.get(name), old = was.current.get(name); return el?.animate([{ transform: old ?? start }, { transform: end }], time) }
    const all = [run(at.from, 'none', `translateX(${deeper ? -100 : 100}%)`), run(at.page ?? 'menu', `translateX(${deeper ? 100 : -100}%)`, 'none')], end = setTimeout(done, time.duration)
    return () => { clearTimeout(end); for (const a of all) a?.cancel() }
  }, [at])
  // Swipe from the left edge to go back, as everywhere on iPhone. The page comes along with the finger, and the menu behind it.
  const hold = (x: number) => { const by = Math.max(x, 0), wide = root().offsetWidth, page = divs.current.get(finger.current.page!), menu = divs.current.get('menu'); if (page) page.style.transform = `translateX(${by}px)`; if (menu) menu.style.transform = `translateX(${by - wide}px)` }
  // An Android does this for the whole app with its own swipe (src/ui/back.ts).
  const seenMenu = useRef(!first)
  if (!at.page && !at.held) seenMenu.current = true
  useBack('settings', at.page && !at.held && seenMenu.current ? back : undefined)
  const touches = !iPhone && touch ? {} : {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0]!; if (finger.current.on) return; finger.current = { id: at.page && !at.from && e.touches.length === 1 && t.clientX < 30 ? t.identifier : -1, x: t.clientX, y: t.clientY, then: performance.now(), on: false, page: at.page } },
    onTouchMove: (e: TouchEvent) => {
      const f = finger.current, t = [...e.touches].find(t => t.identifier === f.id)
      if (!t) return
      const dx = t.clientX - f.x
      if (!f.on) { if (Math.abs(t.clientY - f.y) > 12 && Math.abs(t.clientY - f.y) > dx) { f.id = -1; return } if (dx < 10) return; f.on = true; flushSync(() => setAt({ page: undefined, from: f.page!, held: true })) }
      if (e.cancelable) e.preventDefault()
      e.stopPropagation(); hold(dx)
    },
    onTouchEnd: (e: TouchEvent) => {
      const f = finger.current, t = [...e.changedTouches].find(t => t.identifier === f.id)
      if (!t) return
      const dx = t.clientX - f.x, far = dx > 70 || dx > 24 && dx / Math.max(performance.now() - f.then, 1) > .5
      if (!f.on) { f.id = -1; return }
      f.id = -1; f.on = false; look(); calm()
      setAt(far && e.type !== 'touchcancel' ? { page: undefined, from: f.page! } : { page: f.page, from: 'menu' })
    },
  }
  return <><Glow />{pages.map(page => <div key={page} ref={el => { if (el) divs.current.set(page, el); else divs.current.delete(page) }} class="fill" aria-hidden={page === at.from} style={{ pointerEvents: page === at.from ? 'none' : 'auto' }} {...touches} onTouchCancel={(touches as { onTouchEnd?: (e: TouchEvent) => void }).onTouchEnd}>
    {page === 'menu' ? <Menu open={go} close={close} at={menuAt} /> : <Content page={page} back={back} close={close} />}
  </div>)}</>
}

function Group({ title, inset = 66, rows }: { title?: string; inset?: number; rows: VNode[] }) {
  return <div class="col" style={{ gap: 8 }}>{title && <span class="small b m" style={{ paddingLeft: 12 }}>{title}</span>}
    <div class="glass card">{rows.map((row, i) => <div key={row.key ?? i}>{i > 0 && <div class="line" style={{ marginLeft: inset }} />}{row}</div>)}</div></div>
}
const Item = ({ icon, color, title, detail, onClick, arrow }: { icon: string; color: number; title: string; detail: string; onClick: () => void; arrow?: boolean }) =>
  <Button class="row" style={{ width: '100%', gap: 12, minHeight: 68, padding: '0 18px 0 14px' }} onClick={onClick}><IconTile name={icon} hex={color} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{title}</span><span class="small m one">{detail}</span></span>{arrow && <span class="m"><Sign name="right" size={12} weight={1.7} /></span>}</Button>

function Menu({ open, close, at }: { open: (page: Page) => void; close: () => void; at: { current: number } }) {
  // Coming back, it is where you left it.
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const el = list.current!; el.scrollTop = at.current; const keep = () => { at.current = el.scrollTop }; el.addEventListener('scroll', keep, { passive: true }); return () => el.removeEventListener('scroll', keep) }, [])
  const suggested = settings.suggested.value, notes = settings.notes.value, parts = readLayout(settings.sections.value), names = (list: 'people' | 'payments') => { const all = store.active(list); return `${all.length}: ${all.map(i => i.name).join(', ')}` }
  const row = (page: Page, icon: string, color: number, title: string, detail: string) => <Item icon={icon} color={color} title={title} detail={detail} onClick={() => open(page)} arrow />
  // On top while something is wrong with it.
  const first = unsafe(), online = () => row('account', 'person', 0xA9CFFF, 'Google account', account.value === undefined ? unsafe() ? 'No copy online yet. Sign in' : 'Keep a copy online' : statusText())
  return <Scroll scroller={list as RefObject<HTMLDivElement>} top={<SheetBar title="Settings" close={close} />}><div class="col" style={{ gap: 20, padding: '8px 16px calc(24px + var(--bottom))' }}>
    {fresh.value === 'ready' && <Group rows={[row('connection', 'suggested', 0xA6EBC3, 'A new version is ready', 'Tap to update')]} />}
    {first && <Group rows={[online()]} />}
    {canInstall() && <Group rows={[<Item icon="phone" color={0xA9CFFF} title="Put Kosh on the Home Screen" detail="Opens like an app" onClick={install} arrow />]} />}
    <Group title="Look" rows={[
      row('appearance', 'appearance', 0xC5B4FF, 'Appearance', settings.appearance.value),
      row('speed', 'speed', 0xFFDF8C, 'Animations', speedName(settings.speed.value)),
      ...(iPhone || 'vibrate' in navigator && touch ? [row('vibration', 'vibration', 0xFFC2A0, 'Vibration', settings.vibration.value ? 'On' : 'Off')] : []),
      row('message', 'phone', 0x9EE4E2, 'Pop-up after saving', settings.message.value ? 'On' : 'Off'),
      row('review', 'review', 0xC5B4FF, 'Month review', settings.review.value ? `On, ${reviewTimes(settings.review.value).toLowerCase()}` : 'Off'),
      row('year', 'calendar', 0xFFB0D2, 'Year review', settings.yearReview.value ? 'On' : 'Off'),
      row('home', 'squares', 0xA9CFFF, 'Home screen', `${settings.homeTop.value} on top, ${settings.perRow.value} in a row, ${suggested ? `${suggested} suggested` : 'no suggestions'}`),
      row('overview', 'overview', 0xA6EBC3, 'Overview screen', `${parts.filter(p => !p.hidden).length} of ${parts.length} sections shown`),
      row('notes', 'note', 0x9EE4E2, 'Note suggestions', notes ? `${notes} while adding` : 'Off')]} />
    <Group title="Budgets" rows={[row('warnings', 'bell', 0xFFA9A6, 'Warn me', warning(settings.warnAt.value))]} />
    <Group title="Your lists" rows={[
      row('categories', 'tag', 0xFFC2A0, 'Categories', `${store.active('categories').length} in all, sorted by person`),
      row('people', 'person.2', 0xA6EBC3, 'People', names('people')), row('payments', 'creditcard', 0xFFDF8C, 'Ways to pay', names('payments'))]} />
    <Group title="Your data" rows={[...(!first && (demo === null || import.meta.env.DEV) ? [online()] : []), row('backup', 'drive', 0xFFB0D2, 'Backup and export', 'Save, restore or open in Excel'),
      ...(fresh.value === 'ready' ? [] : [row('connection', 'wifi', 0x9EE4E2, 'Connection and updates', 'What is connected, and new versions')])]} />
    <span class="small m center">{account.value === undefined ? 'Everything stays on this phone.' : 'On this phone, with a copy online.'}</span>
  </div></Scroll>
}

function Content({ page, back, close }: { page: Page } & PageProps) {
  const both = { back, close }, [tries, setTries] = useState(0)
  switch (page) {
    case 'appearance': return <Choose title="Appearance" info={`The colours of the whole app. Auto changes with your ${iPhone ? 'iPhone' : 'phone'}, for example in the evening.`} options={['Light', 'Dark', 'Auto'] as const} value={settings.appearance.value} onPick={v => { settings.appearance.value = v }} {...both} />
    case 'speed': return <Choose title="Animations" info="How fast pages open, charts draw themselves and liquid moves, everywhere in the app. Saving an expense is quick at every speed." options={speeds} name={speedName} value={settings.speed.value} onPick={v => { settings.speed.value = v; setTries(tries + 1) }} {...both}><SpeedSample key={tries} /></Choose>
    case 'vibration': return <Choose title="Vibration" info={iPhone ? 'A light tick for every number you type. Your iPhone decides: System Haptics must be on in its Sounds & Haptics settings, and some iOS versions do not allow it.' : 'A light tick for every number you type. Your phone decides: on silent, or with its own touch vibration off, it can stay still.'} options={['On', 'Off'] as const} value={settings.vibration.value ? 'On' : 'Off'} onPick={v => { settings.vibration.value = v === 'On' }} {...both} />
    case 'message': return <Choose title="Pop-up after saving" info={`After you save an expense, it grows out of the ${safeTop.value >= 51 ? 'camera' : 'top'} on every page, with Edit and Delete. It gets small and goes away by itself. Swipe it up to make it small at once, and once more to send it away. When it is off, the expense is saved just the same, but you see budgets that are nearly used up only on Home and on the Budgets page.`} options={['On', 'Off'] as const} value={settings.message.value ? 'On' : 'Off'} onPick={v => { settings.message.value = v === 'On' }} {...both} />
    case 'review': return <ReviewSettings {...both} />
    case 'year': return <YearSettings {...both} />
    case 'notes': return <Choose title="Note suggestions" info="On the page where you add an expense: notes you used before in that category, above the note. Tap one instead of typing it again." options={noteCounts} name={v => v ? `${v} notes` : 'Off'} value={settings.notes.value} onPick={v => { settings.notes.value = v }} {...both} />
    case 'warnings': return <Choose title="Warn me" info={`When a budget counts as nearly used up. You see it on the Budgets page and on Home${settings.message.value ? ', and in the pop-up after saving' : ''}.`} options={warnChoices} name={warning} value={settings.warnAt.value} onPick={v => { settings.warnAt.value = v }} {...both} />
    case 'home': return <Scroll top={<SheetBar title="Home screen" {...both} />}><div class="col" style={{ padding: '8px 16px calc(16px + var(--bottom))' }}>
      <HomeTopOptions /><div class="glass card" style={{ padding: 16, marginTop: 26 }}><HomeLayoutOptions /></div>
      <span class="small m" style={{ padding: '16px 8px 0', textWrap: 'pretty' }}>The top and the cards of Home. Suggested cards are the categories you used most in the last 60 days. To move a card, hold it on Home and drag.</span></div></Scroll>
    case 'overview': return <Sections {...both} />
    case 'categories': return <Categories {...both} />
    case 'people': return <Choices list="people" title="People" info="Whose expenses you keep apart. You choose one with the name at the top right of every page. Tap to rename, hold and drag to reorder." {...both} />
    case 'payments': return <Choices list="payments" title="Ways to pay" info="How you paid, on the page where you add an expense. The first one is picked for you. Tap to rename, hold and drag to reorder." {...both} />
    case 'account': return <Account {...both} />
    case 'backup': return <Backup {...both} />
    case 'connection': return <Connection {...both} />
  }
}

const reviewTimes = (v: number) => v === 1 ? 'Once' : v === 99 ? 'Until seen' : `${v} times`
const speedName = (v: number) => ({ 0: 'Off', .6: 'Fast', 1: 'Normal', 1.5: 'Slow', 2: 'Very slow' })[v] ?? 'Normal'
/** Shows the chosen speed: it plays again with every choice. */
const SpeedSample = () => <div class="glass card" style={{ height: 132, marginBottom: 8, animation: 'grow calc(.35s * var(--span)) var(--snappy)' }} aria-hidden="true"><Pour h={132} level={.55} color={colour(0xA9CFFF)} calm={5} pour="" /></div>

/** One setting with its choices, the chosen one ticked. */
function Choose<T extends string | number>({ title, info, options, name = String, value, onPick, back, close, children }: { children?: ComponentChildren; title: string; info: string; options: readonly T[]; name?: (v: T) => string; value: T; onPick: (v: T) => void } & PageProps) {
  return <Scroll top={<SheetBar title={title} back={back} close={close} />}><div class="col" style={{ gap: 10, padding: '8px 16px calc(16px + var(--bottom))' }}>{children}
    <Group inset={20} rows={options.map(o => <Button key={o} aria-pressed={o === value} class="row" style={{ width: '100%', padding: '0 20px', minHeight: 56 }} onClick={() => onPick(o)}><span class={cx('grow', o === value && 'b')}>{name(o)}</span>{o === value && <Tick size={17} />}</Button>)} />
    <span class="small m" style={{ padding: '0 20px' }}>{info}</span></div></Scroll>
}
/** On or off, and only when it is on how often. */
function ReviewSettings({ back, close }: PageProps) {
  const times = settings.review.value, on = times > 0, last = useRef(on ? times : 3)
  if (on) last.current = times
  const row = (name: string, chosen: boolean, pick: () => void) => <Button key={name} aria-pressed={chosen} class="row" style={{ width: '100%', padding: '0 20px', minHeight: 56 }} onClick={pick}><span class={cx('grow', chosen && 'b')}>{name}</span>{chosen && <Tick size={17} />}</Button>
  return <Scroll top={<SheetBar title="Month review" back={back} close={close} />}><div class="col" style={{ gap: 10, padding: '8px 16px calc(16px + var(--bottom))' }}>
    <Group inset={20} rows={[row('On', on, () => { settings.review.value = last.current }), row('Off', !on, () => { settings.review.value = 0 })]} />
    <span class="small m" style={{ padding: '0 20px 10px' }}>{on ? 'Last month as a short animated story. Hold the + to see it on any day, or open a past month in Overview.' : 'It never opens, and its buttons on Home and in Overview are gone. Your expenses stay as they are.'}</span>
    {on && <div class="col fade" style={{ gap: 10 }}><Group title="Opens by itself" inset={20} rows={reviewCounts.filter(v => v).map(v => row(reviewTimes(v), v === times, () => { settings.review.value = v }))} />
      <span class="small m" style={{ padding: '0 20px' }}>When you open Kosh from the 1st to the 5th. It comes back after an hour or later. Once you have seen its last page, it does not come again. The + stays there, so you can always add an expense first.</span></div>}
  </div></Scroll>
}
/** On or off, and the years there are to look back at. */
function YearSettings({ back, close }: PageProps) {
  const on = settings.yearReview.value, now = Date.now(), years = yearsOf(store, who(), now)
  const row = (name: string, chosen: boolean, pick: () => void) => <Button key={name} aria-pressed={chosen} class="row" style={{ width: '100%', padding: '0 20px', minHeight: 56 }} onClick={pick}><span class={cx('grow', chosen && 'b')}>{name}</span>{chosen && <Tick size={17} />}</Button>
  return <Scroll top={<SheetBar title="Year review" back={back} close={close} />}><div class="col" style={{ gap: 10, padding: '8px 16px calc(16px + var(--bottom))' }}>
    <Group inset={20} rows={[row('On', on, () => { settings.yearReview.value = true }), row('Off', !on, () => { settings.yearReview.value = false })]} />
    <span class="small m" style={{ padding: '0 20px 10px' }}>{on ? 'The whole year as a short animated story. It opens by itself once in January. The review of December comes later that day, if Month review is on.' : 'It never opens, and its button on Home is gone. Month review stays as you set it.'}</span>
    {on && years.length > 0 && <div class="col fade" style={{ gap: 10 }}><Group title="Look back" inset={20} rows={years.map(at => <Button key={at} label={yearName(at)} class="row" style={{ width: '100%', padding: '0 20px', minHeight: 56 }} onClick={() => { close(); setTimeout(() => openYear(at), pause(300)) }}><span class="grow">{year(at)}{sameYear(at, now) && <span class="m">, so far</span>}</span><Sign name="right" size={13} /></Button>)} />
      <span class="small m" style={{ padding: '0 20px' }}>{store.active('people').length > 1 ? `It starts with ${isAll() ? 'everyone together' : brief(store.name('people', who() ?? someone()))}. Inside it you can choose someone else.` : 'Every year with expenses.'}</span></div>}
  </div></Scroll>
}
const Handle = () => <span class="m" style={{ opacity: .6 }}><Sign name="lines" size={16} weight={1.4} /></span>

/** The parts of the Overview: hold and drag to move one, tap to hide or show it. */
function Sections({ back, close }: PageProps) {
  const items = readLayout(settings.sections.value), usual = layoutText(readLayout('')), put = (next: typeof items) => { settings.sections.value = layoutText(next) }
  return <Scroll top={<SheetBar title="Overview screen" back={back} close={close} />}><div style={{ padding: '0 16px calc(16px + var(--bottom))' }}><Info>What you see on the Overview page, under the ring. Hold and drag to move a section, tap to hide or show it.</Info>
    <ReorderList ids={items.map(i => i.section)} height={65} onDrop={ids => put(ids.map(id => items.find(i => i.section === id)!))} draw={id => {
      const item = items.find(i => i.section === id)!, hint = sectionHint[id as Section]
      return <Button aria-pressed={!item.hidden} class="inner tile row" style={{ width: '100%', height: 60, gap: 12, opacity: item.hidden ? .4 : 1, padding: '0 18px 0 16px' }} onClick={() => put(items.map(i => i === item ? { ...i, hidden: !i.hidden } : i))}>
        <span class="row grow" style={{ gap: 12 }}><span style={{ width: 26 }}><Sign name={item.hidden ? 'eyeoff' : 'eye'} size={22} /></span><span class="col grow" style={{ gap: 1 }}><span class="b one">{sectionTitle[item.section]}</span>{hint && <span class="small m one">{hint}</span>}</span></span><Handle /></Button>
    }} />
    {layoutText(items) !== usual && <div class="row" style={{ justifyContent: 'center', paddingTop: 12 }}><Pill class="small b" onClick={() => { settings.sections.value = usual }}>Back to the usual order</Pill></div>}
  </div></Scroll>
}

/** People or ways to pay: tap to edit, hold and drag to reorder, swipe to remove, and one button under the thumb to add. */
function Choices({ list, title, info, back, close }: { list: 'people' | 'payments'; title: string; info: string } & PageProps) {
  const all = store.active(list), byId = new Map(all.map(c => [c.id, c])), open = (choice: Choice) => present(done => <ChoiceEditor first={choice} list={list} close={done} />)
  return <Scroll top={<SheetBar title={title} back={back} close={close} />} bottom={<BottomBar><MainButton title={`Add ${nouns[list]}`} onClick={() => open({ id: newID(), name: '', archived: false })} /></BottomBar>}><div style={{ padding: '0 16px' }}><Info>{info}</Info>
    <ReorderList ids={all.map(c => c.id)} height={65} onDrop={ids => { store.reorder(list, ids.map(id => byId.get(id)!)) }} draw={id => {
      const c = byId.get(id)!, line = <Button class="inner tile row" style={{ width: '100%', height: 60, gap: 12, padding: '0 18px 0 10px' }} onClick={() => open(c)}><ChoiceIcon choice={c} /><span class="b one grow">{c.name}</span>{c.id === meID && list === 'people' && <span class="small m">Always here</span>}<Handle /></Button>
      // The first person cannot be removed.
      return c.id === meID && list === 'people' ? line : <Swipe actions={() => [{ name: 'Remove', sign: 'trash', red: true, run: () => askRemove(list, c) }]}>{line}</Swipe>
    }} />
  </div></Scroll>
}
const askRemove = (list: 'people' | 'payments', c: Choice, then?: () => void) => confirm(`Remove ${brief(c.name)}?`, 'Old expenses stay. Add the same name again to bring it back.', 'Remove', () => sweep(c.id, () => { if (store.removeItem(list, c)) then?.() }))

function ChoiceEditor({ first, list, close }: { first: Choice; list: 'people' | 'payments'; close: () => void }) {
  const [c, set] = useState(first), old = store.item(list, first.id), closed = useRef(false), payment = list === 'payments', name = c.name.trim(), icon = choiceIcon(c, payment), [hex] = useState(() => old ? hexOfChoice(first.id) : nextHex(list))
  // The name field can still answer after the page closed, which must not bring back something removed.
  const save = () => { if (closed.current || !name || !store.saveItem(list, c)) return; closed.current = true; close(); arrive(c.id, !old) }
  return <EditorPage title={`${old ? 'Edit' : 'New'} ${nouns[list]}`} hex={hex} ready={!!name} close={close} save={save}>
    <div class="col" style={{ gap: 18, alignItems: 'center' }}><span key={icon} class="bubble"><IconTile name={icon} hex={hex} size={104} /></span><NameField value={c.name} onType={name => set({ ...c, name })} focus={!old} onDone={save} /></div>
    {/* Follows the name until you pick one. */}
    <IconGrid title="Icon" icons={payment ? paymentIcons : peopleIcons} selected={icon} hex={hex} onPick={icon => { set(now => ({ ...now, icon })); (document.activeElement as HTMLElement | null)?.blur() }} />
    {old && store.active(list).length > 1 && !(first.id === meID && list === 'people') && <RemoveButton title={`Remove ${nouns[list]}`} onClick={() => askRemove(list, old as Choice, () => { closed.current = true; close() })} />}
  </EditorPage>
}

/** Categories, one section for each person, in the order of that person's Home. Moving or removing one here changes only that person. One section is open at a time, so the page stays short. */
function Categories({ back, close }: PageProps) {
  const [opened, setOpened] = useState<string>(), open = store.usable('people', opened), who = store.name('people', open)
  const sharing = (c: Category) => { const others = store.owners(c).filter(p => p.id !== open).map(p => p.name); return !c.people.length ? 'Shared with all' : others.length ? `Shared with ${listed(others)}` : `Only ${who}` }
  const remove = (c: Category) => confirm(`Remove ${brief(c.name)} for ${brief(who)}?`, store.isShared(c) ? 'Others keep it. Old expenses stay.' : 'Nobody else uses it. Old expenses stay.', 'Remove', () => sweep(c.id, () => { store.take(c, open) }))
  return <Scroll top={<SheetBar title="Categories" back={back} close={close} />} bottom={<BottomBar><MainButton title={`Add for ${who}`} onClick={() => present(done => <AddCategory person={open} close={done} />)} /></BottomBar>}><div style={{ padding: '0 16px' }}>
    <Info>The cards on Home. Each person has their own, in their own order. Hold and drag to reorder, tap to edit, swipe to remove.</Info>
    {store.active('people').map(p => {
      const all = store.categoriesFor(p.id), byId = new Map(all.map(c => [c.id, c])), on = p.id === open
      return <div key={p.id} data-key={`of-${p.id}`} style={{ paddingBottom: on ? 10 : 0 }}>
        <Button aria-expanded={on} disabled={on} class="glass card row" style={{ width: '100%', gap: 12, minHeight: 66, padding: '0 18px 0 12px', marginBottom: 7 }} onClick={() => arrange(() => setOpened(p.id))}><ChoiceIcon choice={p} /><span class="col grow" style={{ gap: 1 }}><span class="heading b one">{p.name}</span><span class="small m">{all.length === 1 ? '1 category' : `${all.length} categories`}</span></span><Chevron open={on} /></Button>
        {on && <div class="fade" style={{ paddingLeft: 14 }}><ReorderList ids={all.map(c => c.id)} height={63} onDrop={ids => { store.arrange(p.id, ids.map(id => byId.get(id)!)) }} draw={id => { const c = byId.get(id)!; return <Swipe actions={() => [{ name: 'Remove', sign: 'trash', red: true, run: () => remove(c) }]}>
          <Button class="inner tile row" style={{ width: '100%', height: 58, gap: 12, padding: '0 18px 0 11px' }} onClick={() => present(done => <CategoryEditor category={c} close={done} />)}><CategoryIcon category={c} size={38} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{c.name}</span><span class="small m one">{sharing(c)}</span></span><Handle /></Button></Swipe> }} /></div>}
      </div>
    })}
  </div></Scroll>
}

// MARK: Account

const statusText = () => ({ off: '', working: 'Copying…', done: 'Everything is copied', offline: 'Waiting for internet', full: 'Free amount used up, goes on tomorrow', signin: 'Please sign in again', problem: 'Could not copy, trying again soon' })[status.value]
function Account({ back, close }: PageProps) {
  useEffect(getReady, [])
  const on = account.value !== undefined, again = status.value === 'signin'
  return <Scroll top={<SheetBar title="Google account" back={back} close={close} />} bottom={!on || again ? <BottomBar><MainButton title="Continue with Google" onClick={() => { void signIn() }} /></BottomBar> : undefined}><div class="col" style={{ gap: 20, padding: '8px 16px calc(24px + var(--bottom))' }}>
    {on ? <><Group rows={[
      <Item icon="person" color={0xA9CFFF} title={account.value || 'Signed in'} detail={statusText()} onClick={() => { void syncNow() }} />]} />
      <Group rows={[<Item icon="history" color={0xA6EBC3} title="Copy now" detail="It also happens by itself" onClick={() => { void syncNow() }} />,
        <Item icon="leave" color={0xFFA9A6} title="Sign out" detail="Your expenses stay on this phone" onClick={() => { void signOut() }} />]} /></>
      : <Info side={12}>Sign in to keep a copy of your expenses online. You get them back on a new phone, and other people who use the app never see them. The owner of this app's Firebase could open the online copy.</Info>}
    <Info side={12}>The app always works without internet. What you add is copied when you are online again.</Info>
  </div></Scroll>
}

// MARK: Connection and updates

/** Green or grey, never red: the app does not need any of it. */
const Connected = ({ icon, color, title, detail, on, say }: { icon: string; color: number; title: string; detail: string; on: boolean | undefined; say?: string | undefined }) =>
  <div class="row" style={{ gap: 12, minHeight: 68, padding: '0 18px 0 14px' }}><IconTile name={icon} hex={color} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{title}</span><span class="small m one">{detail}</span></span>
    <span class="row small" style={{ gap: 7, flex: 'none' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: on ? 'light-dark(#2f9e63, #7fe0a7)' : 'var(--muted)' }} />{say ?? (on === undefined ? 'Checking…' : on ? 'Connected' : 'Not connected')}</span></div>
function Connection({ back, close }: PageProps) {
  useEffect(() => { void look(); const now = () => { void look() }; addEventListener('online', now); return () => removeEventListener('online', now) }, [])
  const signed = account.value !== undefined, copy = status.value, ready = fresh.value === 'ready'
  return <Scroll top={<SheetBar title="Connection and updates" back={back} close={close} />} bottom={ready ? <BottomBar><MainButton title="Update now" onClick={update} /></BottomBar> : undefined}><div class="col" style={{ gap: 20, padding: '8px 16px calc(24px + var(--bottom))' }}>
    <Group rows={[
      <Connected icon="wifi" color={0x9EE4E2} title="Internet" detail="Wi-Fi or mobile data" on={internet.value} />,
      <Connected icon="laptopcomputer" color={0xC5B4FF} title="App website" detail={location.host} on={site.value} />,
      <Connected icon="drive" color={0xA9CFFF} title="Online copy" detail={signed ? statusText() : 'Google Firebase'} on={signed ? copy === 'working' ? undefined : copy === 'done' || copy === 'full' : false} say={!signed || copy === 'signin' ? 'Not signed in' : undefined} />]} />
    <Group title="Version" rows={[<div key={fresh.value ?? 'none'} class="col" style={{ gap: 2, padding: '14px 18px' }}><span class="b">{ready ? 'A new version is ready' : fresh.value ? 'Getting a new version…' : site.value ? 'You have the newest version' : site.value === undefined ? 'Looking for a new version…' : 'Kosh works as usual'}</span>
      <span class="small m">{ready ? 'Tap Update now, or it is there the next time you open the app.' : site.value === false ? 'It looks for a new version again by itself.' : 'It looks by itself when you open the app.'}</span></div>]} />
    <Info side={12}>Kosh is kept on this phone and opens without any of these. The website is only used to get new versions. The online copy goes to Firebase, not through the website.</Info>
  </div></Scroll>
}

// MARK: Backup

/** Hands a file to the phone, which asks where to keep it. A computer puts it with the downloads. */
async function hand(text: string, name: string, end: string, type: string) {
  const day = new Date(), two = (n: number) => String(n).padStart(2, '0'), file = new File([text], `${name} ${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.${end}`, { type })
  const save = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file); link.download = file.name; link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  }
  const share = async () => {
    // Some phones only pass on plain text. Never a download here: it opens on top of a Home Screen app, without a way back.
    const send = [file, new File([text], `${file.name}.txt`, { type: 'text/plain' })].find(f => navigator.canShare({ files: [f] }))
    try { if (!send) throw new Error('No way to share a file'); await navigator.share({ files: [send] }) }
    catch (e) { if ((e as Error).name !== 'AbortError') { store.log('problem', `Share: ${e}`); tell('Could not share the file', 'Please try again.') } }
    return
  }
  if (!touch || !navigator.canShare) save()
  else if (iPhone) await share()
  // On an Android, sharing often has no way to just keep a file.
  else question.value = { title: file.name, text: 'Keep it in the Downloads of this phone, or send it to another app.', buttons: [{ name: 'Save on this phone', run: save }, { name: 'Share', run: () => { void share() } }, { name: 'Cancel' }] }
}
function Backup({ back, close }: PageProps) {
  const input = useRef<HTMLInputElement>(null), [size, setSize] = useState<number>(), measure = () => { store.readLog().then(text => setSize(text.length), () => {}) }
  useEffect(measure, [])
  const removeOld = async () => {
    const text = await store.readLog().catch(() => ''), first = text.slice(0, 10), from = dayMonth(store.logFrom)
    if (!first || first >= localDay(store.logFrom)) { tell('Nothing to remove', 'The activity log only has the last 7 days.'); return }
    confirm(`Remove the activity log from before ${from}?`, 'The last 7 days stay. Your expenses, budgets and lists are not touched.', 'Remove', async () => { try { await store.trimLog(); measure() } catch { tell('Could not remove the old log', 'Please try again.') } })
  }
  const read = async (file: File | undefined) => {
    if (!file) return
    try {
      const saved = readBackup(await file.text())
      confirm('Replace everything on this phone with this backup?', undefined, 'Replace', async () => {
        try { await store.backUp(); await store.restore(saved); filter.value = newFilter(); tell('Backup restored.') } catch { tell('This backup could not be restored.') }
      })
    } catch { tell('This file is not a Kosh Management backup.') }
  }
  return <Scroll top={<SheetBar title="Backup and export" back={back} close={close} />}><div class="col" style={{ gap: 20, padding: '8px 16px calc(24px + var(--bottom))' }}>
    <Group title="Backup" rows={[
      <Item icon="share" color={0xA6EBC3} title="Save a backup" detail="One file with everything in it" onClick={() => { void hand(backupText(store), 'Kosh Management backup', 'json', 'application/json') }} />,
      <Item icon="restore" color={0xA9CFFF} title="Restore from a backup" detail="Replaces what is on this phone" onClick={() => input.current!.click()} />]} />
    <Group title="Export" rows={[<Item icon="table" color={0xFFDF8C} title="Export for Excel" detail="All expenses as a CSV file" onClick={() => { void hand(spreadsheet(store), 'Expenses', 'csv', 'text/csv') }} />]} />
    <Group title="If something looks wrong" rows={[<Item icon="history" color={0xC5B4FF} title="Save the activity log" detail={size === undefined ? 'Every change, without your notes' : `${size < 50_000 ? 'Less than 0.1' : (size / 1_000_000).toFixed(1)} of 5 MB used`} onClick={async () => hand(await store.readLog().catch(() => ''), 'Expenses log', 'txt', 'text/plain')} />,
      <Item icon="bin" color={0xFFA9A6} title="Remove the old activity log" detail="The last 7 days stay" onClick={() => { void removeOld() }} />]} />
    <span class="small m" style={{ padding: '0 12px' }}>{account.value === undefined ? 'Your data is only on this phone. Deleting the app deletes it, so save a backup now and then.' : 'Restoring a backup also changes the copy online.'}{demo !== null && ' This is made-up data for trying the app.'}</span>
    <input ref={input} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={e => { const el = e.currentTarget; void read(el.files?.[0]); el.value = '' }} />
  </div></Scroll>
}
