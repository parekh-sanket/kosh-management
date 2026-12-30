# Budgets

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/budgets.png" width="220" align="right" alt="Budgets">

A limit for one person or for All, on one category or on all spending. Each budget is a glass that empties as you spend.

<img src="../photos/start-day.png" width="220" align="right" alt="Choosing the day a budget starts">

## The rules

- It counts for 1, 2, 6 or 12 months, or for its own dates, such as a trip.
- **From** is the day it starts. A monthly budget starts again on that day of every month: from the 5th it counts from the 5th to the 4th. The 29th, 30th and 31st become the last day of a shorter month. Home, Overview, warnings and "Can I buy it?" count the same days.
- Another day for a budget you have already counts from then on. The months before keep their own days and amount.
- There is never a second monthly budget for the same person and category, only on another day. When its day was changed on two phones, the newest one goes on.
- A new budget starts with the person you are on, and from All with the first person.
- In the first month it says what was already spent, as there are no earlier months to compare with.
- **A new amount never changes the past.** It counts from the month you choose, and earlier months keep the amount they had.
- **Until** with a new amount makes it count only so long. Then the earlier amount comes back.
- A budget for **All** is its own. Without one, All shows everyone's own monthly budgets added up, but only when every person has one. They count from the 1st, unless all of them start on the same other day. That sum is never saved.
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
- `node tests/screens/first.ts`: someone's first month, a budget from the 5th, and another day later

## If you change it

- `amounts` is optional: a budget without it always had this amount. Old backups depend on that.
- `day` is optional too: without it a month starts on the 1st. Ask `budgetRange` for the days, never `monthRange`. Online it is kept as `period: "day"`, because versions before 30 December 2026 do not know it and would delete it as a second one (`outside` in `src/core/sync.ts`).
- Do not show a sum when somebody has no budget. Their spending would count without a limit.
