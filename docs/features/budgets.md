# Budgets

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/budgets.png" width="220" align="right" alt="Budgets">

A limit for one person or for All, on one category or on all spending. Each budget is a glass that empties as you spend.

## The rules

- It counts for 1, 2, 6 or 12 months, or for its own dates, such as a trip.
- **A new amount never changes the past.** It counts from the month you choose, and earlier months keep the amount they had.
- **Until** with a new amount makes it count only so long. Then the earlier amount comes back.
- A budget for **All** is its own. Without one, All shows everyone's own monthly budgets added up, but only when every person has one. That sum is never saved.
- Someone also sees budgets for All that are over or nearly used up, because they spend from them too.
- The warning comes at the percentage chosen in Settings, or can be turned off.
- The bin can stop a budget, which keeps it for the months before, or delete it everywhere.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/budgets.tsx`](../../src/pages/budgets.tsx) | The page and the editor |
| [`src/core/plan.ts`](../../src/core/plan.ts) | Which amount counts in which month |
| [`src/core/insights.ts`](../../src/core/insights.ts) | What was spent, how it goes, and warnings (`overallBudget`, `budgetPace`, `warning`) |
| [`src/ui/liquid.tsx`](../../src/ui/liquid.tsx) | The glass |

## Tests

- `npm test`: amounts over time, sums and warnings
- `node tests/screens/budgets.ts`: the editor
- `node tests/screens/budgets2.ts`: more of it

## If you change it

- `amounts` is optional: a budget without it always had this amount. Old backups depend on that.
- Do not show a sum when somebody has no budget. Their spending would count without a limit.
