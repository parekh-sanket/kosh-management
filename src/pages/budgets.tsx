import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { addDays, dayMonth } from '../core/dates.ts'
import { newFilter } from '../core/filter.ts'
import { budgetIdeas, budgetPace, budgetsFor, buying, clashing, overallBudget, pastMonths, sharedWarnings, spentOf, upToHundred, usualFor, type Buying } from '../core/insights.ts'
import { budgetRange, hexOf, newID, periodLimit, periods, periodTitle, type Budget, type Category } from '../core/model.ts'
import { floorRupee, money, shortMoney, typedFrom, typedPaise, typedShown, typedSum, whole } from '../core/money.ts'
import { add, boxOf, calm, confirm, panel, present, settings, show, showExpenses, store, who as shownPerson } from '../ui/app.ts'
import { LimitChart } from '../charts/charts.tsx'
import { Dropdown, DropdownButton, menu, PanelTile, PersonPicker, pillStyle, PillWords } from '../ui/dropdown.tsx'
import { farewell, Keypad } from '../ui/keypad.tsx'
import { BudgetGlass, hexOfBudget, Pour, budgetTitle } from '../ui/liquid.tsx'
import { useHold } from '../ui/motion.ts'
import { Amount, AppIcon, BudgetPicture, Button, Card, categoryOptions, CategoryIcon, Chevron, ChipRow, ChoiceIcon, cx, fit, Glow, IconButton, IconTile, peopleOptions, Pill, Sign, type Option } from '../ui/parts.tsx'
import { colour, ink } from '../ui/theme.ts'
import { ScrollPage } from '../ui/topbar.tsx'
import { CategoryEditor, newCategory } from './category.tsx'

export const editBudget = (b: Partial<Budget>) => present(close => <BudgetEditor budget={{ id: newID(), paise: 0, period: 1, ...b }} close={close} />)

// MARK: The page

interface Group { person: string | undefined; main: Budget | undefined; others: Budget[] }
/** The first group is always there, even without budgets. */
function groupsOf(who: string | undefined): Group[] {
  return (who ? [who] : [undefined, ...store.data.people.map(p => p.id)]).flatMap((person, i): Group[] => {
    const own = budgetsFor(store).filter(b => b.person === person), main = i ? own.filter(b => !b.categoryID).sort((a, b) => a.period - b.period)[0] : overallBudget(store, person)
    // The emptiest glass first.
    const others = own.filter(b => b.id !== main?.id).map(b => ({ b, used: spentOf(store, b) / Math.max(b.paise, 1) })).sort((a, b) => b.used - a.used).map(o => o.b)
    // With one person, their budget for all spending is already the first one.
    return i && (!own.length || main?.id === overallBudget(store)?.id && !others.length) ? [] : [{ person, main, others }]
  })
}

/** Every budget as a glass, so one look tells what you have for what. "All" shows the ones for all people first, then each person's own. They are never added up. */
export function Budgets() {
  const who = shownPerson(), groups = groupsOf(who), shared = sharedWarnings(store, who, settings.warnAt.value), ideas = budgetIdeas(store, who), page = useRef<HTMLDivElement>(null), now = Date.now(), pour = String(who), left = groups[0]?.main && budgetPace(store, groups[0].main).left
  useEffect(() => { page.current!.scrollTop = 0 }, [who])
  return <ScrollPage scroller={page} compact={{ title: left === undefined ? 'Budgets' : left < 0 ? 'Over budget' : 'Left', amount: left === undefined ? '' : money(Math.abs(left)) }} right={<PersonPicker value={who} onPick={show} all />}>
    <div class="col" style={{ gap: 10, padding: '4px 16px 12px' }}>
      {groups.map((g, i) => <div key={g.person ?? ''} class="col" style={{ gap: 10 }}>
        {!who && groups.length > 1 && <div class="row heading b" style={{ gap: 9, paddingTop: i ? 12 : 0 }}><ChoiceIcon choice={store.item('people', g.person)} size={26} />{g.person ? store.name('people', g.person) : 'All'}</div>}
        {g.main ? <Glass budget={g.main} wide pour={pour} now={now} /> : !i && <Start who={who} />}
        {!i && <div class="row" style={{ gap: 10 }}>
          <Action icon="bag" title="Can I buy it?" onClick={() => present(close => <BuyCheck person={who} close={close} />)} /><Action icon="budget" title="New budget" onClick={() => editBudget(who ? { person: who } : {})} /></div>}
        <div class="grid2" style={{ gap: 10 }}>{g.others.map(b => <Glass key={b.id} budget={b} pour={pour} now={now} />)}</div>
      </div>)}
      {/* Someone's own page also shows what is over for everyone, as they spend from it too. */}
      {shared.length > 0 && <><div class="row heading b" style={{ gap: 9, paddingTop: 12 }}><ChoiceIcon choice={undefined} size={26} />All</div>
        <div class="grid2" style={{ gap: 10 }}>{shared.map(w => <Glass key={w.budget!.id} budget={w.budget!} pour={pour} now={now} />)}</div></>}
      {ideas.length > 0 && <Card title="No budget yet">{ideas.map(i => <Button key={i.category.id} class="row" style={{ gap: 12, minHeight: 48 }} onClick={() => editBudget({ paise: i.paise, categoryID: i.category.id, ...(who ? { person: who } : {}) })}>
        <CategoryIcon category={i.category} size={38} /><span class="col grow" style={{ gap: 1 }}><span class="b one">{i.category.name}</span><span class="small m">Usually {money(i.paise)} a month</span></span><span class="inner circle" style={{ width: 34, height: 34 }}><Sign name="plus" size={13} /></span></Button>)}</Card>}
    </div>
  </ScrollPage>
}
function Glass({ budget: b, wide, pour, now }: { budget: Budget; wide?: boolean; pour: string; now: number }) {
  const see = () => showExpenses(newFilter({ ...(b.person ? { person: b.person } : {}), ...(b.categoryID ? { categoryID: b.categoryID } : {}), ...(b.period > 1 ? { when: 'custom', from: budgetRange(b, now).from } : {}) }))
  const hold = useHold(500, el => menu(el, [{ name: 'Change', sign: 'sliders', run: () => editBudget(b) }, { name: 'See expenses', sign: 'lines', run: see }]))
  return <Button class="glass card" style={{ overflow: 'hidden', width: '100%', minWidth: 0 }} {...hold} onClick={() => editBudget(b)}><BudgetGlass budget={b} {...(wide ? { wide } : {})} pour={pour} now={now} /></Button>
}
/** An empty glass, waiting for a limit on all spending. */
const Start = ({ who }: { who: string | undefined }) => <Button class="glass card col center" style={{ minHeight: 168, gap: 10, alignItems: 'center', justifyContent: 'center' }} onClick={() => editBudget(who ? { person: who } : {})}>
  <AppIcon name="budget" size={44} glow={ink(.35)} /><span class="col" style={{ gap: 2 }}><span class="heading b">Set a budget for all spending</span><span class="small m">{who ? `For ${store.name('people', who)}, every month` : 'For all people together'}</span></span></Button>
const Action = ({ icon, title, onClick }: { icon: string; title: string; onClick: () => void }) => <Pill height={54} class="b" style={{ flex: '1 1 0', gap: 9, padding: '0 8px', whiteSpace: 'nowrap' }} onClick={onClick}><AppIcon name={icon} size={24} glow={ink(.4)} />{title}</Pill>

/** An amount with the sum under it while adding up. It hangs below, so nothing moves. */
export function Typed({ text, size, drop, sumSize = 15 }: { text: string; size: number; drop: number; sumSize?: number }) {
  const sum = typedSum(text)
  return <span class="center" style={{ position: 'relative', opacity: typedPaise(text) ? 1 : .35 }}><Amount text={typedShown(text)} size={size} max={330} />
    {sum && <span class="m" style={{ position: 'absolute', left: '50%', bottom: -drop, width: 330, translate: '-50% 0', fontSize: sumSize, overflow: 'hidden', whiteSpace: 'nowrap', display: 'flex', justifyContent: sum.length > 40 ? 'flex-end' : 'center' }}><span style={{ flex: 'none' }}>{sum}</span></span>}</span>
}
/** The page inside a pop-up with a keypad at its bottom. */
const pad = { gap: 9, padding: '16px 16px max(var(--bottom), 16px)' }

// MARK: One budget

/** Reads like a sentence: who it is for, on what, how much, how often. */
function BudgetEditor({ budget: first, close }: { budget: Budget; close: () => void }) {
  const [b, set] = useState(first), [text, setText] = useState(first.paise ? typedFrom(first.paise) : ''), [saved, setSaved] = useState(false), done = useRef(false)
  const exists = store.data.budgets.some(o => o.id === b.id), paise = typedPaise(text), category = store.category(b.categoryID)
  const change = (person: string | undefined, categoryID: string | undefined) => {
    // A category this person does not have cannot stay picked.
    const c = store.category(categoryID), keep = c && (!person || store.belongs(c, person)) || person === b.person, { person: _, categoryID: __, ...rest } = b
    set({ ...rest, ...(person ? { person } : {}), ...(categoryID && keep ? { categoryID } : {}) })
  }
  const own = b.person ? store.categoriesFor(b.person) : store.active('categories')
  // Keeps one that was removed but is still used by this budget.
  const categories = category && !own.some(c => c.id === category.id) ? [...own, category] : own
  const save = () => {
    if (done.current || paise <= 0 || !store.saveBudget({ ...b, paise })) return
    done.current = true; setSaved(true)
    setTimeout(() => { show(b.person); calm(); close() }, farewell())
  }
  const usual = usualFor(store, b), suggestion = (title: string, amount: number) => { const up = upToHundred(amount), on = up === paise; return <Button class={cx('pill col', on ? 'on' : 'glass')} style={{ flex: '1 1 0', minWidth: 0, height: 40, padding: '0 10px', gap: 0, whiteSpace: 'nowrap' }} onClick={() => setText(typedFrom(up))}><span class={cx('caption', !on && 'm')}>{title}</span><span class="small b">{money(up)}</span></Button> }
  return <><Glow /><div class="col grow" style={{ ...pad, minHeight: 0 }}>
    <div class="row" style={{ gap: 8 }}><span class="title b grow">{exists ? 'Edit budget' : 'New budget'}</span>
      {exists && <IconButton name="Delete budget" sign="trash" red onClick={() => confirm('Delete this budget? Your expenses stay.', undefined, 'Delete', () => { store.deleteBudget(b); close() })} />}<IconButton name="Close" sign="close" onClick={close} /></div>
    <ChipRow options={peopleOptions(store.active('people', b.person), true)} value={b.person} onPick={p => change(p, b.categoryID)} />
    <ChipRow options={[{ value: undefined, title: 'All categories' }, ...categoryOptions(categories)] as Option<string | undefined>[]} value={b.categoryID} onPick={c => change(b.person, c)} reset={{ to: undefined }} />
    <Past budget={b} paise={paise} onPick={p => setText(typedFrom(upToHundred(p * b.period)))} />
    <span class="grow" /><Typed text={text} size={52} drop={14} sumSize={13.5} />
    <div class="row" style={{ gap: 6 }}>
      <Dropdown options={periods.map(p => ({ value: p, title: periodTitle[p] }))} value={b.period} onPick={period => set({ ...b, period })} class="glass pill" style={{ ...pillStyle(40), flex: usual ? 'none' : '0 0 auto', margin: usual ? 0 : '0 auto' }} label={(_, open) => <PillWords title={periodLimit[b.period]} open={open} />} />
      {usual && <>{suggestion('Average', usual.average)}{suggestion('Save 10%', Math.trunc(usual.average * 9 / 10))}</>}
    </div>
    <span class="grow" />
    <Keypad value={text} onType={setText} title="Save" hex={category ? hexOf(category) : 0xA6EBC3} done={saved} onReturn={save} onEscape={close} />
  </div>{saved && <div class="fill" />}</>
}
/** Your last months against this limit, so the number is not a guess. */
function Past({ budget: b, paise, onPick }: { budget: Budget; paise: number; onPick: (paise: number) => void }) {
  const months = pastMonths(store, b), all = months.slice(0, -1), from = all.findIndex(m => m.paise > 0), before = from < 0 ? [] : all.slice(from), limit = Math.trunc(paise / b.period), over = before.filter(m => m.paise > limit).length, clash = clashing(store, b, paise)
  const text = clash ? b.person ? `More than ${whole(clash.paise)}, the limit for All` : `Less than ${whole(clash.paise)}, the limit for ${store.name('people', clash.person!)}` : !before.length ? 'The limit starts from now' : !limit ? 'Tap a month to use its amount' : b.period > 1 ? `This is ${whole(limit)} for each month` : ''
  // Without the second line the card is lower, and the room below it keeps the amount in its place while you type.
  return <div style={{ flex: 'none', paddingBottom: text ? 0 : 17 }}><Card>
    <div class="col" style={{ gap: 1 }}><span class="b one">{!before.length ? 'Nothing spent on this before' : !limit ? 'Your last months' : over ? `Over in ${over} of the last ${before.length} months` : 'Enough for every month before'}</span>
      {text && <span class={cx('small one', clash ? 'red' : 'm')} style={{ height: 16 }}>{text}</span>}</div>
    {before.length > 0 && <LimitChart months={months} limit={limit} onPick={onPick} />}
  </Card></div>
}

// MARK: Can I buy it?

/** Type a price before you buy. One glass shows the budget that decides: how full it is now, and what stays in it after buying. */
function BuyCheck({ person: first, close }: { person: string | undefined; close: () => void }) {
  const [person, setPerson] = useState(first), [categoryID, setCategory] = useState<string>(), [text, setText] = useState(''), pill = useRef<HTMLSpanElement>(null), paise = typedPaise(text)
  const categories = person ? store.categoriesFor(person) : store.active('categories'), category = categories.find(c => c.id === categoryID), result = buying(store, paise, category?.id, person)
  // An expense always belongs to one person. For all, that is whoever has the most room.
  const bought = (c: Category) => {
    const owner = person ?? buying(store, paise, c.id, undefined).people[0]?.person.id ?? store.active('people').find(p => store.belongs(c, p.id))?.id ?? store.usable('people')
    close(); add(c.id, owner, { paise })
  }
  /** With `finishing`, "Bought" was tapped without a category, so choosing one goes on to the amount page. */
  const tiles = (finishing: boolean, done: () => void) => {
    const choose = (c: Category) => { if (finishing) bought(c); else setCategory(c.id) }
    return <div class="grid3" style={{ gap: 6 }}>
      {!finishing && <PanelTile name="Any category" on={!categoryID} icon={<IconTile name="square.grid.2x2" hex={0xD8DAE0} size={42} />} onClick={() => { done(); setCategory(undefined) }} />}
      <PanelTile name="New category" icon={<IconTile name="new" hex={0xD8DAE0} size={42} />} onClick={() => { done(); present(shut => <CategoryEditor category={newCategory(person ? [person] : [])} onSave={choose} close={shut} />) }} />
      {categories.map(c => <PanelTile key={c.id} name={c.name} on={!finishing && c.id === categoryID} icon={<CategoryIcon category={c} size={42} />} onClick={() => { done(); choose(c) }} />)}
    </div>
  }
  // An expense needs a category, so without one it asks first.
  const finish = () => {
    if (paise <= 0) return
    if (category) bought(category); else panel.value = { id: 'bought', box: boxOf(pill.current!), width: 332, opened: performance.now(), draw: done => tiles(true, done) }
  }
  const rest = result.budgets.filter(r => r.budget.id !== result.decides?.budget.id).slice(0, 3)
  // One alone gets a single line across, like the row in the glass above. Two or three stand side by side.
  const alone = (result.people.length || rest.length) === 1
  const words = (name: string, after: number, icon: ComponentChildren) => alone ? <><span class="row grow" style={{ gap: 10 }}>{icon}<span class="small soft s75 one">{name}</span></span><span class={cx('b', after < 0 && 'red')} style={{ whiteSpace: 'nowrap' }}>{money(Math.abs(after))} {after < 0 ? 'over' : 'left'}</span></> : <><span class="row" style={{ gap: 6 }}>{icon}<span class="caption m one">{name}</span></span><span class={cx('small b', after < 0 && 'red')} style={{ whiteSpace: 'nowrap' }}>{shortMoney(Math.abs(after))} {after < 0 ? 'over' : 'left'}</span></>
  const small = { flex: '1 1 0', minWidth: 0, height: 60, ...(alone ? { gap: 10, padding: '0 18px 0 14px' } : { gap: 4, padding: '0 5px 0 9px', justifyContent: 'center' }) }, box = cx('inner tile', alone ? 'row' : 'col'), icon = alone ? 34 : 22
  return <><Glow /><div class="col grow" style={{ ...pad, gap: 12, minHeight: 0 }}>
    <div class="row"><span class="title b grow">Can I buy it?</span><IconButton name="Close" sign="close" onClick={close} /></div>
    <div class="row" style={{ gap: 8 }}><span ref={pill} class="row grow"><DropdownButton width={332} class="glass pill" style={{ height: 44, gap: 8, padding: '0 14px 0 6px', maxWidth: '100%' }} draw={done => tiles(false, done)}
      label={open => <>{category ? <CategoryIcon category={category} size={34} /> : <IconTile name="square.grid.2x2" hex={0xD8DAE0} size={34} />}<span class="b one">{category?.name ?? 'Any category'}</span><Chevron open={open} /></>} /></span>
      <PersonPicker value={person} onPick={setPerson} all /></div>
    <span class="grow" /><Typed text={text} size={58} drop={20} /><span class="grow" />
    <BuyGlass result={result} typed={paise > 0} />
    {result.people.length > 0 ? <div class="row" style={{ gap: 8 }}>{result.people.slice(0, 3).map(r => <Button key={r.person.id} class={box} style={small} onClick={() => setPerson(r.person.id)}>{words(r.person.name, r.after, <ChoiceIcon choice={r.person} size={icon} />)}</Button>)}</div>
      : rest.length > 0 && <div class="row" style={{ gap: 8 }}>{rest.map(r => <div key={r.budget.id} class={box} style={small}>{words(budgetTitle(r.budget.categoryID, r.budget.person), r.after, <BudgetPicture categoryID={r.budget.categoryID} person={r.budget.person} size={icon} />)}</div>)}</div>}
    <Keypad value={text} onType={setText} title="Bought" hex={category ? hexOf(category) : 0xA6EBC3} onReturn={finish} onEscape={close} />
  </div></>
}
/** The answer in one glass. The light liquid is what is left now, the strong one what stays after buying. */
function BuyGlass({ result: r, typed }: { result: Buying; typed: boolean }) {
  const item = r.decides, b = item?.budget, bad = r.answer === 'alreadyOver' || r.answer === 'no' && typed, limit = Math.max(b?.paise ?? 0, 1), color = b ? colour(hexOfBudget(b)) : ''
  const [title, detail] = answer(r, typed), name = b && `${b.categoryID ? store.name('categories', b.categoryID) : 'All spending'}, ${b.person ? store.name('people', b.person) : 'All'}`
  return <div class="glass card" style={{ height: 164, overflow: 'hidden', flex: 'none' }}>
    {item && <><Pour h={164} level={Math.max(item.left, 0) / limit} color={`color-mix(in srgb, ${color} 40%, transparent)`} calm={5} ms={500} /><Pour h={164} level={Math.max(item.after, 0) / limit} over={bad} color={color} calm={5} ms={500} /></>}
    <div class="col" style={{ position: 'relative', height: '100%', padding: 18, gap: 3, whiteSpace: 'nowrap' }}>
      <div class="row small soft s75" style={{ gap: 10 }}>{b && <BudgetPicture categoryID={b.categoryID} person={b.person} size={34} />}<span class="one grow">{name ?? 'No budget yet'}</span>{item && <span class={item.left < 0 ? 'red' : ''}>{money(Math.abs(item.left))} {item.left < 0 ? 'over' : 'left'}</span>}</div>
      <span class="grow" /><span class={cx('b', bad && 'red')} style={{ fontSize: fit(title, 30, 310), letterSpacing: -.3 }}>{title}</span>{detail.split('\n').map(line => <span key={line} class="soft s80" style={{ fontSize: fit(line, 15, 322, .8) }}>{line}</span>)}
    </div>
  </div>
}
function answer(r: Buying, typed: boolean): [string, string] {
  const item = r.decides
  if (!item) return ['Set a budget first', 'Then this page can answer']
  const range = budgetRange(item.budget, Date.now()), until = dayMonth(addDays(range.to, -1), true), again = dayMonth(range.to, true), most = money(floorRupee(r.most))
  if (r.answer === 'alreadyOver') return ['Better wait', `This budget is already over\nIt starts again on ${again}`]
  if (!typed) return [`Up to ${most}`, 'Type the price to check it']
  if (r.answer === 'no') return [`No, ${money(-item.after)} too much`, `Wait until ${again}, or spend up to ${most}`]
  if (r.answer === 'slow') return item.aDay ? ['Yes, then spend less', `${money(item.aDay)} a day until ${until}\nYou usually spend ${money(item.usualDay)} a day`] : ['Yes, but nothing stays', `Then this budget is used up until ${until}`]
  return ['Yes, you can', `${money(item.after)} stays, enough until ${until}`]
}
