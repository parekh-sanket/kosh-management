# Can I buy it?

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/buy.png" width="220" align="right" alt="Can I buy it?">

Type a price before you buy. One glass shows the budget that decides, and what would be left.

## The rules

- The answers: yes, yes but slow down, no, already over, or no budget to compare with.
- For a person, their own budgets and the ones for All count. For All, only the ones for All decide.
- **Bought** goes on to the add page with the price filled in. For All it asks who it is for first.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/budgets.tsx`](../../src/pages/budgets.tsx) | `BuyCheck` and `BuyGlass` |
| [`src/core/insights.ts`](../../src/core/insights.ts) | The answer (`buying`) |

## Tests

- `npm test`: the answers
- `node tests/screens/all.ts`: Bought from All

## If you change it

- Nothing is saved until Done on the add page.
