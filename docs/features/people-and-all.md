# People, and All

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/all.png" width="220" align="right" alt="Home for All">

Every expense belongs to one person: Me, Home, Wife, or anyone you add. The name at the top right says whose page you are on. Tap it for the list, or swipe up or down on it. **All** shows everyone together.

## The rules

- The person stays until you choose someone else: after Done, after another app, and after closing Kosh. The very first time it is the first person in the list.
- Each person has their own categories, in their own order, and their own budgets. A category can be shared.
- **All only shows.** Adding, changing or deleting an expense there first asks for the person and goes to them.
- Kosh never opens with All, but with the last person.
- A budget for All can be set, as it belongs to nobody.
- Removing a person hides them. Their old expenses stay, with their name.
- The first person (Me) always stays: it can get another name or icon, but cannot be removed. It is the one the app starts with when nobody was chosen.
- With only one person there is no name to choose and no All.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/ui/app.ts`](../../src/ui/app.ts) | Who is chosen (`person`, `everyone`, `who`, `isAll`), and the questions from All (`addFor`, `change`) |
| [`src/ui/dropdown.tsx`](../../src/ui/dropdown.tsx) | The name with its list and its swipe (`PersonPicker`) |
| [`src/core/store.ts`](../../src/core/store.ts) | Whose categories (`categoriesFor`, `belongs`, `share`) |
| [`src/pages/settings.tsx`](../../src/pages/settings.tsx) | Adding, renaming, ordering and removing people |

## Tests

- `node tests/screens/people.ts`: swiping to the next person, on every page
- `node tests/screens/stays.ts`: the person stays
- `node tests/screens/all.ts`: All shows the right totals, and saves nothing

## If you change it

- Never save anything while `isAll()` is true. Use `addFor`, `change` or `edit`, which ask first.
- Say "All", never "Everyone".
