import { effect, useSignal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { brief, hexOf, newID, shortened, type Expense, type NoteHint } from '../core/model.ts'
import { typedFrom, typedPaise, typedShown, typedSum } from '../core/money.ts'
import { across, calm, askDelete, boxOf, covered, entry, panel, present, question, room, settings, store, person as chosen, type Entry } from '../ui/app.ts'
import { DateDropdown, Dropdown, Options, PanelTile, PersonPicker } from '../ui/dropdown.tsx'
import { farewell, Keypad } from '../ui/keypad.tsx'
import { moves, pause, place, still, swallowTap } from '../ui/motion.ts'
import { fly, into, land, setOff } from '../ui/flow.ts'
import { sweep } from '../ui/sweep.ts'
import { AddCategory } from './category.tsx'
import { surface } from '../ui/theme.ts'
import { Amount, Button, categoryOptions, CategoryIcon, Chevron, Glow, IconButton, IconTile, InputField, keepTyping, Segments } from '../ui/parts.tsx'


/** Opens the amount page out of the card that was tapped, and closes it back into the same place. The whole page gets smaller and
    fades, in one piece: only movement and fading, which a phone can always do smoothly. */
export function EntryHost() {
  const want = entry.value, [shown, setShown] = useState(want), box = useRef<HTMLDivElement>(null), tall = useRef(0), was = useRef<ReturnType<typeof place>>(undefined), inside = useRef<HTMLDivElement>(null), wasInside = useRef<string>(undefined)
  const current = want ?? shown
  useLayoutEffect(() => {
    if (!current) return
    const el = box.current!, o = current.origin, W = el.offsetWidth, gone = () => setShown(now => now === current ? undefined : now)
    // While the keyboard is open the page is lower. It closes at its full height.
    tall.current = Math.max(tall.current, el.offsetHeight)
    // Enter would press the card again that was tapped.
    if (want) { const at = document.activeElement; if (at instanceof HTMLElement && !el.contains(at)) at.blur(); setShown(want) }
    // From where it is: halfway its opening or closing, or under the finger that pulled it down.
    const from = was.current ?? (want ? undefined : place(el)), half = from && Number(from.opacity) > .1 ? from : undefined
    was.current = undefined; el.style.transform = ''
    if (still()) { if (!want) gone(); return }
    const s = o ? Math.min(Math.max(o.width / W, .3), 1) : 1, small = o ? `translate(${o.x + (o.width - W * s) / 2}px, ${o.y + (o.height - tall.current * s) / 2}px) scale(${s})` : 'none'
    Object.assign(el.style, { transformOrigin: '0 0', borderRadius: '44px', ...(want ? {} : { height: `${tall.current}px`, bottom: 'auto' }) })
    const linear = { fill: 'both' as const, easing: 'linear' }, inner = inside.current!, held = wasInside.current
    wasInside.current = undefined
    // Out of the message at the top: its lower edge goes down like a curtain, and the amount moves with it from where it was to its place.
    // Two movements that are each other's opposite, so nothing is drawn again.
    const curtain = want && o?.amount !== undefined && !half ? el.offsetHeight - o.y - o.height : 0, number = curtain ? el.querySelector('[data-amount]') : null, there = number && boxOf(number)
    const lift = there ? there.y + there.height / 2 - o!.amount! : 0, down = { duration: pause(390), easing: 'cubic-bezier(.45, .05, .15, 1)', fill: 'both' as const }
    const all = curtain ? [
      el.animate([{ transform: `translateY(${-curtain}px)` }, { transform: 'none' }], down), inner.animate([{ transform: `translateY(${curtain - lift}px)` }, { transform: 'none' }], down),
      el.animate([{ opacity: 0 }, { opacity: 1 }], { ...linear, duration: pause(70) }),
      // As large as it was there, so that it is one and the same amount.
      ...(number ? [number.animate([{ transform: `scale(${Math.min(o!.size! / there!.height, 1)})` }, { transform: 'none' }], down)] : []),
    ] : want ? [
      el.animate([{ transform: half?.transform ?? small }, { transform: 'none' }], moves(o || half ? 240 : 0)),
      el.animate([{ opacity: half?.opacity ?? 0 }, { opacity: 1 }], { ...linear, duration: pause(o ? 110 : 160) }),
    ] : [
      el.animate([{ transform: half?.transform ?? 'none' }, { transform: o ? small : half?.transform ?? 'none' }], { duration: pause(300), easing: 'cubic-bezier(.35, .1, .15, 1)', fill: 'both' }),
      el.animate([{ opacity: half?.opacity ?? 1 }, { opacity: half?.opacity ?? 1, offset: .15 }, { opacity: 0, offset: .65 }, { opacity: 0 }], { ...linear, duration: pause(300) }),
      ...(held && held !== 'none' ? [inner.animate([{ transform: held }, { transform: 'none' }], { duration: pause(300), easing: 'cubic-bezier(.35, .1, .15, 1)', fill: 'both' })] : []),
    ]
    // By the clock as well, so a page that is closed can never stay.
    const end = setTimeout(want ? () => { el.style.borderRadius = '' } : gone, pause(want ? 400 : 320))
    // All of them: what is left of closing would hide the next page.
    return () => { clearTimeout(end); was.current = place(el); wasInside.current = getComputedStyle(inner).transform; for (const a of all) a.cancel(); Object.assign(el.style, { borderRadius: '', height: '', bottom: '' }) }
  }, [want])
  if (!current) return null
  return <div ref={box} class="fill" style={{ zIndex: 10, isolation: 'isolate', background: 'var(--background)', overflow: 'hidden', pointerEvents: want ? 'auto' : 'none' }} role="dialog" aria-modal="true">
    <div ref={inside} class="fill"><EntryPage key={current.id} entry={current} /></div>
  </div>
}

function EntryPage({ entry: e }: { entry: Entry }) {
  const old = e.existing, [categoryID, setCategory] = useState(e.categoryID), [person, setOwner] = useState(e.person), [text, setText] = useState(old ? typedFrom(old.paise) : e.paise ? typedFrom(e.paise) : '')
  // Undefined until changed here: a new expense uses the first way to pay, and now.
  const [payment, setPayment] = useState(old?.payment), [date, setDate] = useState(old?.date), [note, setNote] = useState(old?.note ?? ''), [saved, setSaved] = useState(false), done = useRef(false)
  const typing = useSignal(false), field = useRef<HTMLInputElement>(null), amount = useRef<HTMLSpanElement>(null), wanted = useRef(e.categoryID), low = useRef<HTMLDivElement>(null), all = useRef<HTMLDivElement>(null)
  // The keyboard slides over the keypad. Only when it is higher than that, the note and the amount go up by what is missing.
  useLayoutEffect(() => effect(() => {
    const el = all.current!, keys = covered.value, was = parseFloat(el.style.getPropertyValue('--lift')) || 0, note = low.current!
    // How much is missing, whatever it has gone up already. Once up it stays, also when the keyboard turns out a little lower: never up and down again.
    const missing = keys ? Math.max(0, note.offsetTop + note.offsetHeight + was + 8 - el.offsetHeight + keys) : 0, lift = missing < was && keys && was - missing < 60 ? was : missing
    if (lift !== was) el.style.setProperty('--lift', `${lift}px`)
  }), [])
  // Half of a screen shared with another app has no room for the suggestions.
  const tiny = room.value < -230
  const category = store.category(categoryID), hex = hexOf(category), paise = typedPaise(text), sum = typedSum(text), paidBy = payment ?? store.usable('payments')
  // Only closes this screen, never one that was opened after it.
  const close = () => { if (entry.value?.id === e.id) { field.current?.blur(); calm(); entry.value = undefined } }

  // The newest of everything, so that Done straight after a key saves what was typed.
  const save = () => {
    // Guards against a double tap saving the same expense twice.
    if (done.current || paise <= 0) return
    const expense: Expense = { id: old?.id ?? newID(), paise, categoryID, person, payment: paidBy, date: date ?? Date.now(), note: note.trim() }
    if (!store.save(expense)) return
    // It is saved already; this only shows the tick for a moment.
    done.current = true; field.current?.blur(); setSaved(true)
    setOff(farewell())
    setTimeout(() => {
      // An expense that is on the screen already closes into its own line.
      if (entry.value?.id === e.id) { const to = fly(amount.current?.firstElementChild, [expense.id, categoryID]); if (to && to.width > 60) e.origin = into(to, surface(hex), 26) }
      close(); calm(250)
    }, farewell())
  }

  const own = store.categoriesFor(person), choices = categoryOptions(category && !own.some(c => c.id === category.id) ? [...own, category] : own)
  // A new expense for someone else: the app goes with you to that person, and stays there after Done.
  const setPerson = (id: string) => { setOwner(id); if (!old) chosen.value = id }
  const choose = (id: string) => { wanted.current = id; setCategory(id) }
  const addCategory = (who: string) => present(shut => <AddCategory person={who} onAdd={id => { if (who !== person) setPerson(who); choose(id) }} close={shut} />)
  // Someone who does not have the category gets the first one of their own, without a question. The chosen one comes back with the next person who has it.
  const pick = (next = person) => {
    const mine = store.category(wanted.current), first = store.categoriesFor(next)[0]
    if (!mine || store.belongs(mine, next) || next === old?.person && mine.id === old.categoryID) { setPerson(next); setCategory(wanted.current); return }
    if (first) { setPerson(next); setCategory(first.id); return }
    // Nothing to choose from at all. Stays here, so the amount and the note are kept.
    question.value = { title: `${brief(store.name('people', next))} has no categories yet`, buttons: [{ name: 'Add one', run: () => addCategory(next) }, { name: 'Cancel' }] }
  }
  useEffect(() => { if (panel.value) field.current?.blur() }, [panel.value])
  const names = (category?.name.length ?? 7) * 8.4 + Math.min(store.name('people', person).length * 8.4, 110), compact = names + (old ? 52 : 0) > 170
  return <><Glow hex={hex} />
    <div ref={all} class="fill col" style={{ gap: 8, padding: 'calc(var(--top) + 6px) 16px calc(var(--bottom) + 12px + var(--lift, 0px))' }}>
      <div class="col grow" style={{ minHeight: 0, touchAction: 'none' }} {...usePullDown(close)}>
        <div class="row" style={{ gap: 8, flex: 'none' }}>
          <IconButton name="Close" sign="close" onClick={close} />
          <span class="row grow" style={{ minWidth: 0 }}><Dropdown options={choices} value={categoryID} onPick={choose} tiles extra={<PanelTile name="Add category" icon={<IconTile name="new" hex={0xD8DAE0} size={42} />} onClick={() => addCategory(person)} />} class="glass pill" style={{ height: 44, gap: 8, padding: '0 14px 0 6px', maxWidth: '100%' }}
            label={(name, open) => <><span key={categoryID} class="bubble"><CategoryIcon category={category} size={34} /></span><span class={`b two ${old || name.length > 12 ? 'small' : ''}`} style={{ minWidth: 0 }}>{name}</span><Chevron open={open} /></>} /></span>
          {old && <IconButton name="Delete" sign="trash" red onClick={() => askDelete(old, () => sweep(old.id, () => { store.delete(old); close() }))} />}
          <PersonPicker value={person} onPick={pick} compact={compact} {...(old ? { keeping: old.person } : {})} />
        </div>
        {/* Tapping the amount goes back to it from the note. */}
        <button type="button" class="circle grow" style={{ width: '100%', minHeight: 0 }} onClick={() => field.current?.blur()}>
          <span ref={amount} data-low data-amount style={{ position: 'relative', top: tiny && sum ? -12 : undefined, opacity: paise ? 1 : .35, transition: 'opacity calc(.15s * var(--pace))' }}><Amount text={typedShown(text)} size={tiny ? sum ? 30 : 40 : 66} max={across(340)} typed />
            {/* Hangs below, so the amount stays where it is while you add up. */}
            {sum && <span class="heading m" style={{ position: 'absolute', left: '50%', top: tiny ? '100%' : 'calc(100% + 4px)', width: across(330), translate: '-50% 0', overflow: 'hidden', whiteSpace: 'nowrap', display: 'flex', justifyContent: sum.length > 34 ? 'flex-end' : 'center' }}><span style={{ flex: 'none' }}>{sum}</span></span>}
          </span>
        </button>
      </div>
      <div ref={low} data-low class="col" style={{ gap: 8, flex: 'none' }}>{!tiny && <Notes category={categoryID} note={note} typing={typing.value} use={v => { setNote(v); field.current?.blur(); land(field.current?.parentElement) }} />}
      <InputField sign="compose" prompt="Add a note" value={note} onType={setNote} height={48} done focused={typing} input={field} /></div>
      <div data-low class="col beneath" style={{ gap: 8, flex: 'none' }}>
        <div class="row" style={{ gap: 8 }}>
          {/* The same width for every date, so the ways to pay beside it stay put. */}
          <DateDropdown date={date ?? Date.now()} person={person} onPick={setDate} height={48} style={{ width: 116, flex: 'none' }} />
          <Payments value={paidBy} keeping={old?.payment} onPick={setPayment} />
        </div>
        <div style={{ paddingTop: 4 }}><Keypad value={text} onType={v => { setText(v); field.current?.blur() }} title="Done" hex={hex} done={saved} active={!typing.value} onReturn={save} onEscape={close} /></div>
      </div>
    </div>
    {/* Catches a second tap on the button, which would otherwise land on the page behind. */}
    {saved && <div class="fill" />}
  </>
}
/** It disappears when there is nothing to choose. */
function Payments({ value, keeping, onPick }: { value: string; keeping: string | undefined; onPick: (id: string) => void }) {
  const all = store.active('payments', keeping)
  return all.length > 1 ? <Segments options={all.map(p => p.id)} title={id => store.name('payments', id)} value={value} onPick={onPick} /> : <span class="grow" />
}
/** Swipe down anywhere up here to go back without reaching for the close button. The page comes along with the finger. */
function usePullDown(close: () => void) {
  const at = useRef({ id: -1, x: 0, y: 0, then: 0, on: false }), page = (e: PointerEvent) => (e.currentTarget as HTMLElement).closest<HTMLElement>('[role=dialog]')!
  const back = (el: HTMLElement) => { const from = place(el); el.style.transform = ''; el.style.borderRadius = ''; if (!still()) el.animate([{ transform: from.transform, borderRadius: '44px' }, { transform: 'none', borderRadius: '44px' }], moves(220)) }
  return {
    onPointerDown: (e: PointerEvent) => { if (e.isPrimary && !e.button) at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, then: performance.now(), on: false } },
    onPointerMove: (e: PointerEvent) => {
      const a = at.current, dy = e.clientY - a.y
      if (e.pointerId !== a.id) return
      if (!a.on) { if (dy < 10 || dy < Math.abs(e.clientX - a.x) * 1.2 || !entry.value) return; a.on = true; (e.currentTarget as HTMLElement).setPointerCapture(a.id) }
      const el = page(e), by = Math.max(dy, 0), s = 1 - .16 * Math.tanh(by / 420)
      // Smaller around its middle, though its corner is what everything else here counts from.
      Object.assign(el.style, { transformOrigin: '0 0', borderRadius: '44px', transform: `translate(${el.offsetWidth * (1 - s) / 2}px, ${by * .62}px) scale(${s})` })
    },
    onPointerUp: (e: PointerEvent) => {
      const a = at.current, dy = e.clientY - a.y
      if (e.pointerId !== a.id) return
      a.id = -1
      if (!a.on) return
      swallowTap()
      if (dy > 70 || dy > 24 && dy / Math.max(performance.now() - a.then, 1) > .5) close(); else back(page(e))
    },
    onPointerCancel: (e: PointerEvent) => { const a = at.current; if (e.pointerId === a.id && a.on) back(page(e)); a.id = -1 },
  }
}

/** Notes you used before, in one row to swipe through. The row keeps its place even when it is empty, so nothing moves while you type. */
function Notes({ category, note, typing, use }: { category: string; note: string; typing: boolean; use: (text: string) => void }) {
  const count = settings.notes.value, row = useRef<HTMLDivElement>(null)
  // Better matches come first, so go back to them after every letter.
  useLayoutEffect(() => { if (row.current) row.current.scrollLeft = 0 }, [note])
  if (!count) return null
  const same = note.trim().toLowerCase(), known = store.notes(category, typing ? note.trim() : '', count + 1).filter(n => n.text.toLowerCase() !== same).slice(0, count)
  return <div ref={row} class="row side" style={{ height: 38, gap: 6, margin: '0 -16px', padding: '0 16px', flex: 'none' }}>{known.map(n => <NoteChip key={n.text} hint={n} use={use} />)}</div>
}
/** A note to use again. One from another category shows that category's icon. */
export const NoteChip = ({ hint: n, use }: { hint: NoteHint; use: (text: string) => void }) =>
  <Button label={n.text + (n.other ? `, from ${store.name('categories', n.other)}` : '')} class="inner row small b" style={{ height: 38, borderRadius: 19, gap: 7, padding: `0 14px 0 ${n.other ? 7 : 14}px`, flex: 'none', whiteSpace: 'nowrap' }} onMouseDown={keepTyping} onClick={() => use(n.text)}>
    {n.other && <CategoryIcon category={store.category(n.other)} size={25} />}{shortened(n.text, 20)}</Button>
export { Options }
