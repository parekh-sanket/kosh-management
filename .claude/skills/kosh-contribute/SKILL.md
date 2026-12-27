---
name: kosh-contribute
description: How to work on Kosh Management, the open-source expense manager, from setting it up to a finished pull request, with its code rules, how to keep people's saved data safe, and the two rounds of checking every feature gets. Use when fixing a bug, building a feature, reviewing or testing a change, or preparing a contribution to Kosh.
---

# Working on Kosh

People keep years of their money in this app, on their own phone. A change must never lose, move or miscount any of it. That comes before every other rule.

## Start

```sh
npm install
npm run dev        # http://127.0.0.1:5180/?demo has six months of made-up expenses
```

It needs Node 24. No keys are needed: without signing in, everything works on the phone alone. For the copy online, use your own Firebase project, as `docs/SETUP.md` tells.

Read `docs/HOW-IT-WORKS.md` once. For anything on the screen also use the skills `kosh-design` and `kosh-icons`.

## Rules for the code

- **Money is a whole number of paise.** Never a number with decimals. Show it with `money()`.
- **The phone comes first.** Save in the store, show it at once, and let the rest follow. Nothing waits for the internet.
- **Working things out** happens in `src/core`, without anything from the screen, so it can be tested.
- **Everything from outside is checked** before use: a backup in `src/core/backup.ts`, what comes from online in `usable` in `src/core/sync.ts`.
- **No new packages** without asking the owner. The app is small and fast because it has almost none.
- Write like the code around it: short, typed strictly, with a comment only where the reason is not clear.
- Never remove something people use. Never commit keys, passwords, or real names, emails or expenses.

## When what is stored changes

Old data, old backups and phones with yesterday's version all still exist.

1. A new field is optional, and leaving it out means what it always meant. `amounts` of a budget in `src/core/plan.ts` is a good example.
2. Never change the meaning of a field, an id or the name of an icon.
3. Read and write it in all of these, or it gets lost: `src/core/model.ts`, `src/core/backup.ts`, `src/core/sync.ts`.
4. Prove it. Save data with the version before your change, open it with yours, and compare.

## Checking: two rounds

Every feature is checked twice. In the second round, look for what the first did not think of.

1. **Run everything.** The screens need `npm run dev` running, and Chrome on a Mac.

   ```sh
   npm run check
   npm test
   SEEDS=150 npm test          # when syncing or saving changed
   npm run screens
   node tests/screens/budgets.ts
   node tests/screens/budgets2.ts
   node tests/screens/touch.ts
   node tests/screens/touch2.ts
   node tests/screens/twice.ts
   node tests/screens/saving.ts
   node tests/screens/still.ts
   node tests/screens/closing.ts
   node tests/screens/people.ts
   node tests/screens/smooth.ts
   node tests/screens/analysis.ts
   node tests/screens/choices.ts
   node tests/screens/opening.ts
   node tests/screens/monkey.ts 7 50
   node tests/screens/account.ts
   node tests/screens/return.ts
   npm run build
   ```

   A screen test prints `ok` or `FAIL` for each step. Read it: it does not stop at the first one.
2. **Write tests for what you made**, also for when it goes wrong: nothing filled in, a very big amount, the last day of a month, February, two phones at once, no internet.
3. **Use it by hand** at 393 by 852 and 375 by 667, dark and light. Use every button of the page you changed.
4. **Write down every problem** you find in `docs/QA.md`, also the ones you fixed, and what is still not perfect.
5. Changed something people see? Then also `docs/USING.md`.

Say what was really checked. A computer that looks like an iPhone is not an iPhone.

## Sending it

1. Fork the project, and make a branch with a short name.
2. One subject for each pull request. Everything pushed to `main` goes live by itself, so nobody works in `main` directly.
3. In the pull request: what changes for the user, how it was checked, and pictures of the screen before and after.
4. What you send in is shared under the same licence as the project, Apache 2.0. Only send what you made yourself or may share.
5. Ask the owner first for something big, or when it changes how the app looks everywhere.

Found a security problem? Do not write the details in public. Open an issue that only asks how to send them.
