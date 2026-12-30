import { arrive, useGlide } from '../ui/flow.ts'
import { sweep } from '../ui/sweep.ts'
import { useSignal } from '@preact/signals'
import { useRef, useState } from 'preact/hooks'
import { brief, hexOf, listed, newIcon, newID, palette, suggestedIcons, type Category } from '../core/model.ts'
import { iconGroups, search } from '../core/icons.ts'
import { confirm, present, store, wide } from '../ui/app.ts'
import { BottomBar, Button, CategoryIcon, EditorPage, EmptyNote, Glow, IconGrid, InputField, MainButton, NameField, PeopleChips, RemoveButton, Scroll, SheetBar, Sign } from '../ui/parts.tsx'
import { colour, see, surface } from '../ui/theme.ts'

export const newCategory = (people: string[]): Category => ({ id: newID(), name: '', icon: newIcon, archived: false, color: palette[store.data.categories.length % palette.length]!, people })
/** Me and Home, or All. */
export function ownerNames(c: Category) { const names = store.owners(c).map(p => p.name); return !c.people.length ? 'All' : names.length ? listed(names) : 'Nobody uses it' }

/** Gives a person another category: one that other people already use, or a new one. `onAdd` gets it when this person has it now. */
export function AddCategory({ person, onAdd, close }: { person: string; onAdd?: (id: string) => void; close: () => void }) {
  const name = brief(store.name('people', person)), others = store.active('categories').filter(c => !store.belongs(c, person))
  return <><Glow /><Scroll top={<SheetBar title={`Add for ${name}`} close={close} />} bottom={<BottomBar><MainButton title="New category" onClick={() => {
    let made = false
    present(done => <CategoryEditor category={newCategory([person])} onSave={c => { made = true; if (store.belongs(c, person)) onAdd?.(c.id) }} close={done} />, { closed: () => { if (made) close() } })
  }} /></BottomBar>}>
    <div class="col" style={{ gap: 5, padding: '0 16px 8px' }}>
      {!others.length ? <div style={{ padding: '60px 0' }}><EmptyNote title="Nothing to share" text={`${name} already has every category. You can make a new one below.`} /></div>
        : <><span class="small m" style={{ padding: '0 6px 8px' }}>Used by others. Tap one to use it for {name} too. Expenses are not copied.</span>
          {others.map(c => <Button key={c.id} class="inner tile row" style={{ gap: 12, minHeight: 62, padding: '0 16px 0 10px', flex: 'none' }} onClick={() => { if (store.share(c, person)) { onAdd?.(c.id); close() } }}>
            <CategoryIcon category={c} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{c.name}</span><span class="small m one">{ownerNames(c)}</span></span><span class="circle on" style={{ width: 24, height: 24 }}><Sign name="plus" size={12} weight={2} /></span></Button>)}</>}
    </div>
  </Scroll></>
}

export function CategoryEditor({ category: first, onSave, close }: { category: Category; onSave?: (c: Category) => void; close: () => void }) {
  const [c, set] = useState(first), [words, setWords] = useState(''), searching = useSignal(false), rest = useRef<HTMLDivElement>(null), name = c.name.trim(), hex = hexOf(c), old = store.category(first.id), change = (more: Partial<Category>) => set(now => ({ ...now, ...more }))
  useGlide(rest, searching.value)
  // Icons that fit the name you typed. Not shown while the name is still the saved one.
  const fitting = !name || name === old?.name ? [] : suggestedIcons(name), found = words.trim() ? search(words) : undefined
  // Keep the colour that is showing when only the icon changes.
  const icons = (title: string, all: string[]) => <IconGrid key={title} title={title} icons={all} selected={c.icon} hex={hex} onPick={pick} />, pick = (icon: string) => { change({ color: hex, icon }); (document.activeElement as HTMLElement | null)?.blur() }
  const save = () => { const kept = store.saveItem('categories', c); if (kept) { onSave?.(kept); close(); arrive(kept.id, !old) } }
  return <EditorPage title={old ? 'Edit category' : 'New category'} hex={hex} ready={!!name} close={close} save={save}>
    {/* Steps aside while you search, so the icons stay above the keyboard. */}
    {!searching.value && <div class="row" style={{ gap: 14, alignItems: 'flex-start' }}>
      {/* Exactly how the card will look on Home. */}
      <div class="glass card col" style={{ width: wide.value < 340 ? 98 : 116, height: 124, padding: 12, justifyContent: 'space-between', alignItems: 'flex-start', flex: 'none', background: `linear-gradient(${see(surface(hex), .72)}, ${surface(hex)}), var(--glass)` }} aria-hidden="true"><CategoryIcon category={c} size={38} /><span class="b one" style={{ maxWidth: '100%' }}>{name || 'Name'}</span></div>
      <div class="col grow" style={{ gap: 10 }}>
        <NameField value={c.name} onType={v => change({ name: v })} />
        <div class="glass card" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)' }}>{palette.map(p => <Button key={p} label="Colour" aria-pressed={p === hex} class="circle" style={{ height: 36 }} onClick={() => change({ color: p })}>
          <span style={{ width: 33, height: 33, borderRadius: 17, padding: 4, boxShadow: p === hex ? 'inset 0 0 0 2.5px var(--ink)' : 'none' }}><span style={{ display: 'block', width: 25, height: 25, borderRadius: 13, background: colour(p) }} /></span></Button>)}</div>
      </div>
    </div>}
    {!searching.value && store.active('people').length > 1 && <div class="col" style={{ gap: 8 }}><span class="small b m" style={{ paddingLeft: 4 }}>Who it is for</span><PeopleChips value={c.people} onPick={people => change({ people })} /></div>}
    <div ref={rest} class="col" style={{ gap: 20 }}><InputField sign="search" prompt="Search icons: petrol, bank, grocery" value={words} onType={setWords} search focused={searching} />
    {found ? found.length ? icons(found.length === 1 ? '1 icon' : `${found.length} icons`, found) : <div style={{ padding: '40px 0' }}><EmptyNote title="No icon found" text="Try a simpler word, like food, bill or travel." /></div>
      : <>{fitting.length > 0 && icons(`Suggested for ${brief(name)}`, fitting)}{iconGroups.map(g => icons(g.name, g.icons))}
        {old && <RemoveButton title={store.isShared(old) ? 'Remove for all' : 'Remove category'} onClick={() => confirm(`Remove ${brief(old.name)}?`, store.isShared(old) ? 'It is removed for all people who have it. Old expenses stay.' : 'Old expenses stay.', 'Remove', () => sweep(old.id, () => { if (store.removeItem('categories', old)) close() }))} />}</>}
    </div>
  </EditorPage>
}
