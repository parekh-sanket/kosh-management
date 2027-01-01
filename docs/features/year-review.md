# Year review

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/year-months.png" width="220" align="right" alt="The year review: a tube for each month">

A whole year as a short animated story, in the same pop-up as the [month review](month-review.md).

## The rules

- **Everyone has their own.** The row at the top changes between All and each person. The person chosen for the app stays.
- It opens by itself **once, in January**, and never when it was already seen to the last page, also not on a new phone. It starts with the person chosen at the top, when they spent something in at least two months of the year. With one month it would say the same as the review of that month.
- Never right after the month review, or the other way around: there is at least an hour between them.
- From 1 to 5 January the button on Home asks which one to open, when both are switched on.
- **Settings, Year review** switches it off, apart from Month review. It starts switched on. The same page has every year to look back at, and the running one so far.
- The pages: the total, a tube for each month, the three biggest categories, what changed, the costliest day, something that went well, and one thing to do. A page with nothing to say is left out.
- "A month" is an average of complete months: those that are over, and written down from their first days.
- What changed is compared with **the same months** of the year before, when there are at least three. Else the last three months are compared with the first three.
- "Within your budget" counts months with a monthly budget for everything, and only says something when at least half were kept.
- It never names a month, a day or a category as the most when another one is equal, or when that is not true any more.
- Kind words, and amounts, never the number of expenses. Nothing is saved, except on this phone that it was shown.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/core/review.ts`](../../src/core/review.ts) | What it says (`yearReview`), and when it is due (`dueYear`) |
| [`src/ui/review.ts`](../../src/ui/review.ts) | Opening it, and what the phone remembers |
| [`src/pages/review.tsx`](../../src/pages/review.tsx) | The pages (`yearPages`) and the tubes |

## Tests

- `npm test`: `tests/year.test.ts` recounts random years in a slow way, which must agree
- `node tests/screens/year.ts`: every page, the switches, and the days on which it comes
- `node tests/screens/year.ts fit`: every size of phone, long names, large amounts

## If you change it

- `/?demo=30&review=year` shows it on any day, with made-up expenses.
- Keep it in the pop-up of the month review. The two should always look the same.
