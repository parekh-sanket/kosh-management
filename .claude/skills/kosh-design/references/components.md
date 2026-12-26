# The components of Kosh

Look here before making anything. Each is made in Preact with TypeScript. The words above each one in the code tell more.

## Pieces: `src/ui/parts.tsx`

| Component | What it is |
|---|---|
| `Button` | Every tap goes through this or something made of it. Presses in under the finger. Give it a `label` when it has no words |
| `MainButton` | The one big white button of a page |
| `IconButton` | A round glass button with a sign: close, delete |
| `Pill` | A round glass button with words |
| `RemoveButton` | Red words at the end of a page |
| `StepButton` | One month back or on |
| `Segments` | A few choices next to each other, with a shape that slides |
| `ChipRow` | Many choices in one row to swipe: people, categories |
| `PeopleChips` | Any number of people |
| `Card` | A glass card with a title. With `open` it has an arrow |
| `Amount` | An amount with a quiet rupee sign. `roll` for totals that change, `typed` while typing: digits turn in like a wheel |
| `AppIcon`, `Sign`, `Chevron`, `Tick` | Icons and small signs |
| `IconTile`, `CategoryIcon`, `ChoiceIcon`, `BudgetPicture` | An icon on its glass tile |
| `IconGrid` | Icons to pick from |
| `InputField`, `NameField` | Typing text |
| `EmptyNote` | When there is nothing to show |
| `ShowAll` | Under a list that starts short |
| `Glow` | The light behind a page |
| `Scroll`, `SheetBar`, `BottomBar`, `EditorPage` | What a pop-up is made of |

## Opening things

| Name | Where | What it does |
|---|---|---|
| `present` | `src/ui/app.ts` | Opens a pop-up from the bottom. `present(close => <Page close={close} />)` |
| `confirm`, `tell` | `src/ui/app.ts` | Asks before deleting, or tells something. Never use the browser's own `alert` or `confirm` |
| `Dropdown` | `src/ui/dropdown.tsx` | Picks one from a list, or from tiles with `tiles` |
| `DropdownButton` | `src/ui/dropdown.tsx` | The same, with anything inside |
| `PersonPicker` | `src/ui/dropdown.tsx` | The person at the top right of a page |
| `DateDropdown`, `MonthDropdown` | `src/ui/dropdown.tsx` | A calendar, or months |
| `menu` | `src/ui/dropdown.tsx` | A small menu next to something that was held |

## Pages and lists

| Name | Where | What it does |
|---|---|---|
| `ScrollPage` | `src/ui/topbar.tsx` | A main page. Its top bar gets small when you scroll |
| `TabBar` | `src/ui/tabbar.tsx` | The bar at the bottom, and the + |
| `Swipe` | `src/ui/move.tsx` | A row with actions behind it |
| `sweep` | `src/ui/sweep.ts` | Deletes something with a `data-key`: it is swiped away and the others close the gap. Use it for every delete |
| `arrange` | `src/ui/sweep.ts` | Changes a list: what is new comes in, the others make room |
| `useEnter` | `src/ui/flow.ts` | What it is put on comes in softly when its key changes, from the side you say |
| `stretch`, `arrive`, `land` | `src/ui/flow.ts` | A card that gets longer, something new, and "here it is" |
| `fly`, `useLanded` | `src/ui/flow.ts` | A saved amount flies to where it counts, and totals wait for it |
| `ReorderList`, `useReorder` | `src/ui/move.tsx` | Hold and drag into another order |
| `Keypad` | `src/ui/keypad.tsx` | Typing an amount, with + and the key that saves |

## Liquid and charts

| Name | Where | What it does |
|---|---|---|
| `Pour`, `Liquid` | `src/ui/liquid.tsx` | Liquid for a budget, and for buttons and bars |
| `BudgetGlass`, `CardBudgetNote` | `src/ui/liquid.tsx` | A budget as a glass, and the small text on a card |
| `Dial` | `src/charts/charts.tsx` | The ring with categories, and the budget as a line on it |
| `TrendCard` | `src/charts/charts.tsx` | Spending through a month against the limit |
| `MonthBars`, `Tube` | `src/charts/charts.tsx` | Months as tubes |
| `LimitChart` | `src/charts/charts.tsx` | The last months against a limit |
| `DayRibbon`, `DayCalendar` | `src/charts/charts.tsx` | Days next to each other, or as a month |
| `CategoryGlasses`, `SplitCard` | `src/charts/charts.tsx` | Categories, and who spent what |

## Recipes

### A page to add or change one thing

```tsx
import { useState } from 'preact/hooks'
import { present } from '../ui/app.ts'
import { EditorPage, NameField } from '../ui/parts.tsx'

function Editor({ close }: { close: () => void }) {
  const [name, setName] = useState('')
  const save = () => { /* Change the store here. It shows at once. */ close() }
  return <EditorPage title="New thing" hex={0xA6EBC3} ready={!!name.trim()} close={close} save={save}>
    <NameField value={name} onType={setName} />
  </EditorPage>
}
export const openEditor = () => present(close => <Editor close={close} />)
```

### A list on a card

```tsx
<Card title="Coming up">
  {items.map(i => <Button key={i.id} class="row" style={{ gap: 12, minHeight: 48 }} onClick={() => open(i)}>
    <CategoryIcon category={i.category} size={38} />
    <span class="col grow" style={{ gap: 1 }}><span class="b one">{i.name}</span><span class="small m one">{i.text}</span></span>
    <span class="m"><Sign name="right" size={11} weight={1.7} /></span>
  </Button>)}
</Card>
```

### A drop-down on a pill

```tsx
<Dropdown name="How long" value={value} onPick={pick} options={[{ value: 1, title: 'Monthly' }, { value: 12, title: 'Yearly' }]}
  class="glass pill" style={pillStyle(40)} label={(_, open) => <PillWords title="Monthly" open={open} />} />
```

## Where a thing goes

- A setting: in Settings, as a row that opens a page. No drop-downs directly in the list of Settings.
- Working something out: in `src/core/insights.ts`, never in a page, so that it can be tested.
- Something used by two pages: in `src/ui`.
