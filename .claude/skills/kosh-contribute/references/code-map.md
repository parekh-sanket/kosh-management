# Where things are, and how to add one

Every feature has a page in `docs/features`, with its rules, its code and its tests. **Read the one you change first.**

## From a tap to the screen

```
a tap in src/pages  →  a method of the store  →  shown at once
                       (src/core/store.ts)   →  stored on the phone (src/core/disk.ts)
                                             →  later, sent online (src/core/sync.ts, src/online)
```

Reading from `store` in a component is enough: it draws again when something changes. Never keep a second copy of an amount or a list.

## The files

| For | Look in |
|---|---|
| What an expense, person, category and budget is | `src/core/model.ts` |
| Saving, deleting, undo, lists, totals | `src/core/store.ts` |
| Fast adding up | `src/core/table.ts` |
| Budgets, comparing, warnings | `src/core/insights.ts`, `src/core/plan.ts` |
| Days and months | `src/core/dates.ts` |
| Rupees and paise, typing an amount | `src/core/money.ts` |
| Filters of History | `src/core/filter.ts` |
| Backup files | `src/core/backup.ts` |
| Settings, the chosen person, pop-ups, questions | `src/ui/app.ts` |
| Home. A card is drawn in two places: `Tile`, and `SuggestedCard` for the suggested ones | `src/pages/home.tsx` |
| Adding and changing an expense | `src/pages/entry.tsx` |
| The other pages | `src/pages`, by their name |
| Shared parts | `src/ui`, listed in the skill `kosh-design` |
| Made-up expenses for `?demo` | `src/demo.ts` |
| Opening, offline, new versions | `src/main.tsx`, `src/ui/sw.js`, `src/ui/updates.ts` |

## Asking the store

```ts
const range = monthRange(Date.now())
store.spentOn({ person: 'me', range })          // paise
store.totals({ person: 'me', range })           // for each category, the biggest first
store.bars({ person: 'me' }, range, 'day')      // for each day
store.active('categories')                      // without the ones that were removed
store.category(id); store.name('people', id)    // also of removed ones
```

Leave `person` out for All. `who()` from `src/ui/app.ts` is the person chosen now, or undefined for All.

## Recipes

### A setting

1. Add it to `settings` in `src/ui/app.ts` with `setting(name, first, check)`. The check turns anything unknown into the usual value. It is kept on the phone and goes along to the copy online by itself. **Never change the name later.**
   On or off is `setting<boolean>('name', true, v => v !== false)`. Copy `message`.
2. Is there a page for that part already, such as Home screen (`HomeLayoutOptions` in `src/pages/home.tsx`)? Add it there. Otherwise, in `src/pages/settings.tsx`: a `row` in the list, its name in `Page`, and a `case` with a `Choose`, with one sentence that explains it. For the row, take an icon that says what it is and one of the 10 colours, another than its neighbours have.
3. Use `settings.yours.value`. Off means: nothing of it is left on any page. Search for every place that draws it.
4. Test it on the screen: `src/ui/app.ts` needs a browser, so a unit test cannot load it.
5. Write it in `docs/features/settings.md`, on the page of the feature, and in `docs/USING.md`.

### A page or pop-up

Start from the recipes in `references/components.md` of the skill `kosh-design`. Open it with `present`, ask with `confirm`.

### Something worked out from expenses

A function in `src/core` that gets the store, the month, the person and `now`. Give back numbers, not sentences. See `src/core/review.ts` for a small complete example, with its test in `tests/store.test.ts`.

### Something new that is stored

Read "When what is stored changes" in SKILL.md first. Most features do not need it: work it out from the expenses instead.

### A new feature

1. Look in `docs/features` whether something like it is there.
2. The working out in `src/core`, with tests.
3. The screen, from shared parts. An icon with the skill `kosh-icons`, movement with `references/motion.md` of `kosh-design`.
4. A way to switch it off, when it shows itself without being asked.
5. A page in `docs/features`, a line in its `README.md`, and a line in `docs/USING.md`.
6. Two rounds of checking, with the skill `kosh-test`.

## Mistakes that were made before

- **A class with a short name** in `src/ui/style.css`, such as `.day`, changed another page. Put the name of your part in front: `.review .date`. The same goes for `@keyframes`.
- **A button that comes and goes** pushed the page down. Give it a place where nothing has to move.
- **A last month of 30 days** compared with one of 31, and a first month that began in the middle. Use what is in `src/core/insights.ts`.
- **A person** who changed back to someone else after closing a page. The chosen person always stays.
- **Waiting for the internet** or for an animation before something is saved. Never.
