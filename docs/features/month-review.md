# Month review

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/review-top.png" width="220" align="right" alt="The month review">

Last month as a short animated story, in a pop-up over whatever page is open.

## The rules

- It opens by itself from the 1st to the 5th, for the person chosen at the top, when there is something to tell. A month without spending has one page of its own, but only for who spent in the three months before it. Never over something you are doing.
- **The + stays there.** One tap closes the review and opens the add page. The cross, a swipe down or a tap beside it closes it too.
- It comes back after an hour or later, as often as chosen in **Settings, Month review**: 1, 2 or 3 times, or every time. It starts with 3.
- The same page switches it **off**. Then it never opens, and its buttons and holding + are gone too. It starts switched on.
- Until the 5th there is a button with a ring of light on Home. Holding **+** opens it on any day. In Overview every past month has one.
- Tap for the next page, on the left for the one before. It waits while a finger rests on it. The last page stays.
- The pages: the total, the three biggest categories, what changed, the costliest day of the week and note, something that went well, and one thing for the new month. A page with nothing to say is left out.
- "Usual" is the average of the 3 months before. It needs at least one month from beginning to end.
- Kind words, and amounts, never the number of expenses.
- Everything is worked out on the phone, so it works without internet and counts what was added late. Only how often it was shown is kept, on this phone.

## In the code

| File | What it does |
|---|---|
| [`src/core/review.ts`](../../src/core/review.ts) | What it says, and when it is due |
| [`src/ui/review.ts`](../../src/ui/review.ts) | Opening it, and what the phone remembers |
| [`src/pages/review.tsx`](../../src/pages/review.tsx) | The pop-up and its pictures |
| [`src/ui/style.css`](../../src/ui/style.css) | How the pictures move |

## Tests

- `npm test`: the amounts, and when it is due
- `npm test` also recounts 15 random months in a slow way, which must agree
- `node tests/screens/review.ts`: everything a finger can do, and switching it off
- `node tests/screens/review-days.ts`: on which days it comes, and how often
- `node tests/screens/review-safe.ts`: what is saved stays exactly the same, without internet, never in the way
- `node tests/screens/review-fit.ts`, also with `long` and with `hands`: every size of phone, long names, large amounts, impatient taps, animations off

## If you change it

- `/?demo&review` shows it on any day, with made-up expenses.
- Move with `transform` and `opacity` only, and start with `--at`, so that holding stops everything.
- Look at it with 375 by 667, in the light look, and with animations off.
