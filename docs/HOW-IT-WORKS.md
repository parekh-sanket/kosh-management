# How it works

[Back to the start](../README.md)

## The parts

| Folder | What is in it |
|---|---|
| `src/core` | Money, dates, storage, budgets, sync. No screen code, so it is easy to test |
| `src/ui` | The shared parts: buttons, drop-downs, pop-ups, keypad, glass |
| `src/pages` | Home, adding, Overview, Budgets, History, Settings |
| `src/charts` | The charts |
| `src/online` | Signing in and talking to Firestore |
| `tests` | Tests of the logic, and of the screens with real touches |

## On the phone

- Everything is in IndexedDB. Expenses are stored a month at a time, so years of them open quickly and saving one only writes that month.
- A change shows at once and is stored straight after. If storing fails, the app shows what is really there and says so.
- There is a copy of everything for each of the last 7 days the app was used.
- Amounts are whole numbers of paise, so nothing is lost to rounding.
- A service worker (`src/ui/sw.js`, completed by `vite.config.ts`) keeps the app itself on the phone, so opening never waits for the internet. Files the phone cleaned up are fetched again in the background. A new version is also fetched in the background, and shows at the next opening, or after **Update now** in Settings.

## The copy online

```mermaid
flowchart LR
  A[You save an expense] --> B[Stored on the phone]
  B --> C[Shown at once]
  B -. in the background .-> D[Your part of Firestore]
  D -. in the background .-> E[Your other phone]
```

1. The phone always comes first. Nothing in the app waits for the internet.
2. Every expense, category, person and budget is one small document under `users/{your id}/items`.
3. The phone remembers which version was last the same on both sides, so it only sends and fetches what changed, in small parts.
4. When the same thing was changed on two phones, the newest change stays.
5. Only something you deleted counts as deleted. Something that is just missing is fetched again.
6. Without internet, or when the free amount of the day is used up, it tries again later by itself.

Totals and charts are not sent. Every phone works them out from the same expenses.

The code is in [`src/core/sync.ts`](../src/core/sync.ts), [`src/online/cloud.ts`](../src/online/cloud.ts) and [`src/online/account.ts`](../src/online/account.ts).

## Security

- [`firestore.rules`](../firestore.rules) only lets a signed-in Google account read and write its own part, only in the form the app writes, and never delete for good.
- [`public/_headers`](../public/_headers) only lets the app talk to itself and to Google, and stops other sites from showing it inside theirs.
- What comes from online is checked before it is used. Something damaged is left alone.
- When someone else signs in on the same phone, the app asks first, and then starts empty for them.
- The activity log has no notes in it, and stays on the phone.

Did you find a security problem? Please do not put the details in a public issue. Open one that only asks how to send them.

## Tests

| Command | What it tests |
|---|---|
| `npm run ready` | Everything that belongs to the files you changed |
| `npm test` | Saving, undo, budgets, backups, sync, and what happens when something goes wrong |
| `SEEDS=400 npm test` | The same, with hundreds of random changes on several phones |
| `npm run screens` | The real app with real touches |
| `node tests/screens/account.ts` | Signing in and syncing, against a pretend server |
| `node tests/screens/return.ts` | Everything on the phone is lost, and comes back |
| `node tests/screens/touch.ts`, `touch2.ts` | The keyboard over the page, holding, deleting, and typing amounts |
| `node tests/screens/keyboard.ts` | The page stays as it is while the keyboard slides over it, frame by frame |
| `node tests/screens/stays.ts` | The person you chose stays: after Done, after another app, after closing Kosh |
| `node tests/screens/all.ts` | All on Home: the totals, the budgets added up, and that nothing is saved there |
| `node tests/screens/twice.ts` | Double taps, second fingers, and tapping while typing |
| `node tests/screens/saving.ts` | What happens after Done, from every page |
| `node tests/screens/closing.ts` | Closing in one piece, and opening something right after |
| `node tests/screens/people.ts` | Swiping to the next person, on every page |
| `node tests/screens/years.ts` | Ten years of expenses on a slow phone: every page answers at once |
| `node tests/screens/back.ts` | Coming back after the phone threw away what was drawn, or stopped drawing |
| `node tests/screens/opening.ts` | Opening with slow or no internet, missing files and updates. Run `npm run build` first |
| `node tests/screens/analysis.ts` | The numbers of Analysis on the screen, on three different days |
| `node tests/screens/choices.ts` | Own dates, one person, and a category deleted while it is chosen |
| `node tests/screens/smooth.ts` | Reports jumps and blinks, also when a movement is interrupted |
| `node tests/screens/still.ts` | Reports what changes on the screen without any movement |
| `node tests/screens/monkey.ts 7 50` | Random fingers for 50 seconds. The number is the seed: the same one starts the same way |

`tests/parity.sh` compares every number with the original iPhone app in Swift, which is not in this repository. Without it those two tests are skipped.
