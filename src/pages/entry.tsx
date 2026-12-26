import { useSignal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { hexOf, newID, shortened, type Expense, type NoteHint } from '../core/model.ts'
import { typedFrom, typedPaise, typedShown, typedSum } from '../core/money.ts'
import { calm, confirm, entry, panel, question, settings, store, touch, type Entry } from '../ui/app.ts'
import { DateDropdown, Dropdown, Options, PersonPicker } from '../ui/dropdown.tsx'
import { farewell, Keypad } from '../ui/keypad.tsx'
import { moves, pause, still } from '../ui/motion.ts'
import { fly, follow, into, land, setOff } from '../ui/flow.ts'
import { sweep } from '../ui/sweep.ts'
import { surface } from '../ui/theme.ts'
import { Amount, Button, categoryOptions, CategoryIcon, Chevron, Glow, IconButton, InputField, keepTyping, Segments } from '../ui/parts.tsx'
import { money } from '../core/money.ts'

/** Opens the amount page out of the card that was tapped, and closes it back into the same place. The whole page gets smaller and
    fades, in one piece: only movement and fading, which a phone can always do smoothly. */
export function EntryHost() {
  const want = entry.value, [shown, setShown] = useState(want), box = useRef<HTMLDivElement>(null), tall = useRef(0)
  const current = want ?? shown
  useLayoutEffect(() => {
    if (!current) return
    const el = box.current!, o = current.origin, W = el.offsetWidth, gone = () => setShown(now => now === current ? undefined : now)
    // While the keyboard is open the page is lower. It closes at its full height.
    tall.current = Math.max(tall.current, el.offsetHeight)
    if (want) setShown(want)
    if (still()) { if (!want) gone(); return }
    const s = o ? Math.min(Math.max(o.width / W, .3), 1) : 1, small = o ? `translate(${o.x + (o.width - W * s) / 2}px, ${o.y + (o.height - tall.current * s) / 2}px) scale(${s})` : 'none'
    Object.assign(el.style, { transformOrigin: '0 0', borderRadius: '44px', ...(want ? {} : { height: `${tall.current}px`, bottom: 'auto' }) })
    const linear = { fill: 'both' as const, easing: 'linear' }, all = want ? [
      el.animate([{ transform: small }, { transform: 'none' }], moves(o ? 240 : 0)),
      el.animate([{ opacity: 0 }, { opacity: 1 }], { ...linear, duration: pause(o ? 110 : 160) }),
    ] : [
      el.animate([{ transform: 'none' }, { transform: small }], { duration: pause(300), easing: 'cubic-bezier(.35, .1, .15, 1)', fill: 'both' }),
      el.animate([{ opacity: 1 }, { opacity: 1, offset: .15 }, { opacity: 0, offset: .65 }, { opacity: 0 }], { ...linear, duration: pause(300) }),
    ]
    // By the clock as well, so a page that is closed can never stay.
    const end = setTimeout(want ? () => { el.style.borderRadius = '' } : gone, pause(want ? 400 : 320))
    // All of them: what is left of closing would hide the next page.
    return () => { clearTimeout(end); for (const a of all) a.cancel(); Object.assign(el.style, { borderRadius: '', height: '', bottom: '' }) }
  }, [want])
  if (!current) return null
  return <div ref={box} class="fill" style={{ zIndex: 10, isolation: 'isolate', background: 'var(--background)', overflow: 'hidden', pointerEvents: want ? 'auto' : 'none' }} role="dialog" aria-modal="true">
    <EntryPage key={current.id} entry={current} />
  </div>
}

function EntryPage({ entry: e }: { entry: Entry }) {
  const old = e.existing, [categoryID, setCategory] = useState(e.categoryID), [person, setPerson] = useState(e.person), [text, setText] = useState(old ? typedFrom(old.paise) : e.paise ? typedFrom(e.paise) : '')
  // Undefined until changed here: a new expense uses the first way to pay, and now.
  const [payment, setPayment] = useState(old?.payment), [date, setDate] = useState(old?.date), [note, setNote] = useState(old?.note ?? ''), [saved, setSaved] = useState(false), done = useRef(false)
  const typing = useSignal(false), field = useRef<HTMLInputElement>(null), chooser = useRef<HTMLSpanElement>(null), amount = useRef<HTMLSpanElement>(null), low = useRef<HTMLDivElement>(null), wrote = useRef(false)
  if (typing.value) wrote.current = true
  useLayoutEffect(() => follow(low.current), [typing.value])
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
  const pick = (next = person) => {
    if (!category || store.belongs(category, next) || next === old?.person && categoryID === old.categoryID) { setPerson(next); return }
    const name = store.name('people', next), first = store.quickCategory(next)
    question.value = {
      title: `${name} does not have ${category.name}`, text: `This category is not set up for ${name}.`, buttons: [
        { name: `Use it for ${name} too`, run: () => { if (store.share(category, next)) setPerson(next) } },
        // Stays here, so the amount and the note are kept.
        ...(first ? [{ name: `Choose from ${name}'s categories`, run: () => { setPerson(next); setCategory(first); setTimeout(() => { chooser.current?.querySelector('button')?.click() }, 30) } }] : []),
        { name: 'Cancel' },
      ],
    }
  }
  useEffect(() => { if (panel.value) field.current?.blur() }, [panel.value])
  const names = (category?.name.length ?? 7) * 8.4 + Math.min(store.name('people', person).length * 8.4, 110), compact = names + (old ? 52 : 0) > 170
  return <><Glow hex={hex} />
    <div class="fill col" style={{ gap: 8, padding: 'calc(var(--top) + 6px) 16px calc(var(--bottom) + 12px)' }}>
      <div class="col grow" style={{ minHeight: 0, touchAction: 'none' }} {...pullDown(close)}>
        <div class="row" style={{ gap: 8, flex: 'none' }}>
          <IconButton name="Close" sign="close" onClick={close} />
          <span ref={chooser} class="row grow" style={{ minWidth: 0 }}><Dropdown options={choices} value={categoryID} onPick={setCategory} tiles class="glass pill" style={{ height: 44, gap: 8, padding: '0 14px 0 6px', maxWidth: '100%' }}
            label={(name, open) => <><span key={categoryID} class="bubble"><CategoryIcon category={category} size={34} /></span><span class={`b two ${old || name.length > 12 ? 'small' : ''}`} style={{ minWidth: 0 }}>{name}</span><Chevron open={open} /></>} /></span>
          {old && <IconButton name="Delete" sign="trash" red onClick={() => confirm(`Delete ${money(old.paise)}${old.note ? ` for ${shortened(old.note, 40)}` : ''}?`, undefined, 'Delete', () => sweep(old.id, () => { store.delete(old); close() }))} />}
          <PersonPicker value={person} onPick={pick} compact={compact} {...(old ? { keeping: old.person } : {})} />
        </div>
        {/* Tapping the amount goes back to it from the note. */}
        <button type="button" class="circle grow" style={{ width: '100%', minHeight: 0 }} onClick={() => field.current?.blur()}>
          <span ref={amount} style={{ position: 'relative', opacity: paise ? 1 : .35, transition: 'opacity calc(.15s * var(--pace))' }}><Amount text={typedShown(text)} size={66} max={340} typed />
            {/* Hangs below, so the amount stays where it is while you add up. */}
            {sum && <span class="heading m" style={{ position: 'absolute', left: '50%', top: 'calc(100% + 4px)', width: 330, translate: '-50% 0', overflow: 'hidden', whiteSpace: 'nowrap', display: 'flex', justifyContent: sum.length > 34 ? 'flex-end' : 'center' }}><span style={{ flex: 'none' }}>{sum}</span></span>}
          </span>
        </button>
      </div>
      <div ref={low} data-low class="col" style={{ gap: 8, flex: 'none' }}><Notes category={categoryID} note={note} typing={typing.value} use={v => { setNote(v); field.current?.blur(); land(field.current?.parentElement) }} />
      <InputField sign="compose" prompt="Add a note" value={note} onType={setNote} height={48} done focused={typing} input={field} /></div>
      {!(typing.value && touch) && <div class={wrote.current ? 'col fade' : 'col'} style={{ gap: 8, flex: 'none' }}>
        <div class="row" style={{ gap: 8 }}>
          {/* The same width for every date, so the ways to pay beside it stay put. */}
          <DateDropdown date={date ?? Date.now()} person={person} onPick={setDate} height={48} style={{ width: 116, flex: 'none' }} />
          <Payments value={paidBy} keeping={old?.payment} onPick={setPayment} />
        </div>
        <div style={{ paddingTop: 4 }}><Keypad value={text} onType={v => { setText(v); field.current?.blur() }} title="Done" hex={hex} done={saved} active={!typing.value} onReturn={save} onEscape={close} /></div>
      </div>}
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
/** Swipe down anywhere up here to go back without reaching for the close button. */
function pullDown(close: () => void) {
  let y = 0, x = 0
  return { onPointerDown: (e: PointerEvent) => { y = e.clientY; x = e.clientX; const el = e.currentTarget as HTMLElement; el.dataset.y = String(y); el.dataset.x = String(x) }, onPointerUp: (e: PointerEvent) => { const d = (e.currentTarget as HTMLElement).dataset, dy = e.clientY - Number(d.y); if (dy > 70 && dy > Math.abs(e.clientX - Number(d.x))) close() } }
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
