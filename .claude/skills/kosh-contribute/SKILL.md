---
name: kosh-contribute
description: Start here to work on Kosh Management, the open-source expense manager. Covers setting it up, where everything is in the code, its rules, how to add a setting, page or feature, keeping people's saved data safe, and what to check before a pull request. Use when fixing a bug, building or changing a feature, reviewing a change, or preparing a contribution to Kosh.
---

# Working on Kosh

People keep years of their money in this app, on their own phone. A change must never lose, move or miscount any of it. That comes before every other rule.

## Which one to read

| For | Read |
|---|---|
| Where a thing is, and how to add a setting, page or feature | [references/code-map.md](references/code-map.md) |
| Screens, colours, words, components | The skill `kosh-design` |
| Animations | `references/motion.md` in the skill `kosh-design` |
| Icons: which there are, and drawing one | The skill `kosh-icons` |
| Running and writing tests | The skill `kosh-test` |
| Before you send it | [references/pull-request.md](references/pull-request.md) |

**The order of work:** read the page of the feature in `docs/features`, look for what is there already, build it, check it twice, write down what you found, send it.

## Start

```sh
npm install
npm run dev        # http://127.0.0.1:5180/?demo has six months of made-up expenses
```

It needs Node 24. No keys are needed: without signing in, everything works on the phone alone. For the copy online, use your own Firebase project, as `docs/SETUP.md` tells.

Read `docs/HOW-IT-WORKS.md` once.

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

1. **Run what belongs to your change.** Stop `npm run dev` first.

   ```sh
   npm run ready
   ```

   It finds out which files you changed, runs the right tests one at a time, and says what is left to do by hand. The skill `kosh-test` tells more, also what to do when something fails.
2. **Write tests for what you made**, also for when it goes wrong.
3. **Use it by hand.** The list of what to try is in the skill `kosh-test`.
4. **Write down every problem** you find in `docs/QA.md`, also the ones you fixed: a heading with the feature and the date, a table with the problem and the result, and one line with what you tried and what you did not.
5. Changed something people see? Then also its page in `docs/features`, and `docs/USING.md`. New photos: `node scripts/photos.ts`, with `npm run dev` running.

Say what was really checked. A computer that looks like an iPhone is not an iPhone.

## Sending it

1. Fork the project, and make a branch with a short name.
2. One subject for each pull request. Everything pushed to `main` goes live by itself, so nobody works in `main` directly.
3. Go through [references/pull-request.md](references/pull-request.md). In the pull request: what changes for the user, how it was checked, and pictures of the screen before and after.
4. What you send in is shared under the same licence as the project, Apache 2.0. Only send what you made yourself or may share.
5. Ask the owner first for something big, or when it changes how the app looks everywhere.

Found a security problem? Do not write the details in public. Open an issue that only asks how to send them.
