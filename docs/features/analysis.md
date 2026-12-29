# Analysis and comparing months

[All features](README.md) · [Back to the start](../../README.md)

Holds one month next to another. It opens with the arrow of **Worth a look** on Overview.

## The rules

- Compare with the month before, the average of 3 or 6 months, or any month you pick. For one person or All, and one category or all of them.
- A month that is still running is compared only up to the same day, so the first week never looks cheap.
- Months from before you started do not count in an average. Neither does a first month that you started halfway, unless it is all there is.
- Below that: what cost more, what cost less, who changed the most, every month, the days of the week, and the notes that cost the most.
- Tap a day, a month or a note to see its expenses in History.

## In the code

| File | What it does |
|---|---|
| [`src/pages/analysis.tsx`](../../src/pages/analysis.tsx) | The page |
| [`src/core/insights.ts`](../../src/core/insights.ts) | The comparing (`comparison`) |

## Tests

- `npm test`: `tests/analysis.test.ts` does 3,120 random comparisons against a recount that shares nothing with the app
- `node tests/screens/analysis.ts`: the numbers on the screen, on three different days

## If you change it

- Try the 1st, the 31st, 29 February and New Year.
- Name the month in every sentence. Do not write "now" or "before".
