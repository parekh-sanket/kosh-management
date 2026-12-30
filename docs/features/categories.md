# Categories and icons

[All features](README.md) · [Back to the start](../../README.md)

Ten categories are there from the start. Add your own with a name, one of 10 colours and an icon you can search for.

## The rules

- A category is for one person, for some, or for all. Used by more people, it is one category, and each person's expenses stay their own.
- It can be added on Home, in Settings, and while adding an expense or checking a price.
- The icon is suggested from the name. Searching also knows other words, such as petrol for fuel.
- Removing a category hides it. Old expenses keep its name, its icon and their place in every total.
- Adding a category with the name of a removed one brings the old one back.
- In Settings, moving or removing a category changes only the person whose list it is in, unless you choose to remove it for all.

## In the code

| File | What it does |
|---|---|
| [`src/pages/category.tsx`](../../src/pages/category.tsx) | Adding and changing one |
| [`src/pages/settings.tsx`](../../src/pages/settings.tsx) | The list for each person |
| [`src/core/icons.ts`](../../src/core/icons.ts) | The icons by group, and the words that find them |
| [`src/ui/art.ts`](../../src/ui/art.ts) | How each icon is drawn |
| [`src/core/model.ts`](../../src/core/model.ts) | The first ten, the colours, and suggestions |

## Tests

- `npm test`: adding, removing and bringing back
- `node tests/screens/lists.ts`: the same with real touches
- `node tests/screens/choose.ts`: adding one while adding an expense
- `node tests/screens/choices.ts`: one that is deleted while it is chosen

## If you change it

- Never change the name of an icon: people have saved it.
- New icons: the skill [kosh-icons](../../.claude/skills/kosh-icons/SKILL.md) tells how they are drawn.
