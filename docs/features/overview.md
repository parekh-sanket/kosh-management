# Overview

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/overview.png" width="220" align="right" alt="Overview">

One month in charts: what is left, where the money went, and how it compares.

## The rules

- The ring shows the five biggest categories, and the rest together. Tap one to see only that.
- With a budget it says whether you are on track, what is safe to spend each day, and where the month may end. The biggest days, such as rent, are left out of that guess.
- **Worth a look** names budgets that may run out, and categories far above your usual. At most two of those.
- Sections: this month and last month, worth a look, where it went, month by month, day by day, spent by (only for All), paid by, and your numbers. Hide or move them in Settings.
- Tap the name of a month anywhere to choose another.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/overview.tsx`](../../src/pages/overview.tsx) | The page |
| [`src/charts/charts.tsx`](../../src/charts/charts.tsx) | The charts |
| [`src/core/insights.ts`](../../src/core/insights.ts) | Every number (`paceOf`, `insights`, `warnings`, `figures`) |
| [`src/ui/sections.ts`](../../src/ui/sections.ts) | The sections and their order |

## Tests

- `npm test`: the numbers
- `node tests/screens/pages.ts`: the pages

## If you change it

- Work numbers out in `src/core`, never in the page.
- A new section goes in `sections`. People who already have an order get it after the one it normally follows.
