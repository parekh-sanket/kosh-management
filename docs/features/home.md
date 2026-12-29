# Home

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/home.png" width="220" align="right" alt="Home">

The page to add from. The top says what was spent this month, what is left, and today. Below it is a card for each category.

## The rules

- The top has three looks: **Ball**, **Glasses** and **Line**. Line also shows last month.
- **Suggested** are the categories this person used most in the last 60 days.
- A card with a budget is a glass: it empties as you spend, and turns red when it is over.
- Hold and drag a card to move it. That changes the order for this person only. For All the cards stay in place.
- Hold a card without moving it for the layout choices.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/home.tsx`](../../src/pages/home.tsx) | The whole page |
| [`src/ui/move.tsx`](../../src/ui/move.tsx) | Holding and dragging, and swiping a line |
| [`src/ui/liquid.tsx`](../../src/ui/liquid.tsx) | The liquid in a glass |
| [`src/core/insights.ts`](../../src/core/insights.ts) | The budget of a card (`cardBudget`) |

## Tests

- `node tests/screens/lists.ts`: cards, categories and settings
- `node tests/screens/touch.ts`: holding, dragging and letting go in every way

## If you change it

- It has to fit 375 by 667 and 393 by 852, with 2, 3 and 4 cards in a row.
- Show amounts, never how many expenses there are.
