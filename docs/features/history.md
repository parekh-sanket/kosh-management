# History, search and filters

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/history.png" width="220" align="right" alt="History">

Every expense, day by day, with the total of each day.

## The rules

- Filter by person, category, way to pay, and a day, month, year, all time or your own dates. Search looks in notes.
- The large amount is the total of the filters. While searching, what was found has its own total.
- Tap a line to change it. Swipe it to the left, or hold it, for Edit and Delete.
- For All, a tap shows what the expense is, and offers to switch to its person to change it.
- Deleting always asks first. A deleted expense cannot be brought back.
- Tap a chosen filter twice to remove it. Tapping the open tab clears them all, and keeps the person.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/history.tsx`](../../src/pages/history.tsx) | The page and its lines |
| [`src/core/filter.ts`](../../src/core/filter.ts) | What a filter means |
| [`src/core/table.ts`](../../src/core/table.ts) | Finding expenses quickly |
| [`src/ui/sweep.ts`](../../src/ui/sweep.ts) | How a line is swept away |

## Tests

- `npm test`: filters and dates
- `node tests/screens/touch2.ts`: deleting, quickly and more than once

## If you change it

- It has to stay quick with years of expenses. More are loaded as you scroll.
