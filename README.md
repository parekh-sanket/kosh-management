# Kosh Management

A calm, fast expense manager for the Home Screen of an iPhone. It works fully without internet, has no ads and no tracking, and is free.

- Add an expense in a few taps: category, amount, done
- For you and the people you spend for, with budgets for each of them or for all together
- See where the money went, month by month, and ask "Can I buy it?" before you buy
- Your data stays on your phone. A private copy online, with your own Google account, is optional

On a computer it is shown as an iPhone in the middle of the window. Made with Preact, TypeScript and Vite.

## Work on it

Needs Node 24. `npm install`, then:

| | |
|---|---|
| `npm run dev` | Work on it: http://127.0.0.1:5180 (`?demo` for 6 months of made-up data, `?demo=36` for 3 years) |
| `npm run build` | The finished app in `dist/`. Any host for plain files works, if it has https |
| `npm run preview` | Try the finished app: http://127.0.0.1:5181 |
| `npm test` | The logic: saving, undo, budgets, backups |
| `zsh tests/parity.sh` | Compares every number with the original Swift app, which is not in this repository. Without it these tests are skipped |
| `npm run screens` | Uses the app with real touches in a Chrome without a window (`npm run dev` must be running). Pictures: `node_modules/.pictures` |

- `src/core` has no screen code: money, dates, the store, insights. `src/ui` has the shared parts, `src/pages` the pages, `src/charts` the charts.
- Everything is kept in IndexedDB on the phone, a month at a time, with a copy a day for the last 7 days. Nothing is sent anywhere, unless you sign in.
- `sw.js` is made by `vite.config.ts` and keeps the whole app on the phone, so it opens without internet.

## The copy online

Optional, under Settings, Google account. `src/core/sync.ts` brings the phone and the copy together (the phone is always first; when both changed the same thing, the newest change stays), `src/online/cloud.ts` talks to Firestore, `src/online/account.ts` decides when. Each account only sees its own data: `firestore.rules` has to be the same as the rules in the Firebase console. A new web address has to be added in Firebase under Authentication, Settings, Authorised domains.

`tests/sync.test.ts` tries phones that change things at the same time (`SEEDS=400 npm test` for a long run), `tests/screens/account.ts` the whole flow against a pretend server.

## Your own version

Please use your own free Firebase project: put its settings in `src/online/config.ts`, its address in `public/_headers` (`frame-src`), and publish `firestore.rules` there. The settings in this repository are not secret, but they belong to the original app.

## Licence

MIT, see `LICENSE`.
