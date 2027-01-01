---
name: kosh-test
description: How to test Kosh Management, the open-source expense manager. Which checks to run for a change, how to write a unit test and a screen test with real touches, how to try dates, no internet, small phones and old data, and why a test fails for no reason. Use when testing or reviewing a change to Kosh, writing or fixing one of its tests, or finding out why something fails.
---

# Testing Kosh

## One command

```sh
npm run ready                # everything that belongs to the files you changed
npm run ready -- --list      # only says what it would run
npm run ready -- names       # only the screen tests you name
npm run ready -- --all       # every test, more than half an hour
```

It checks types, runs the unit tests, looks for names and keys, builds the app, and runs the right screen tests, one at a time. Stop `npm run dev` first: it starts its own. At the end it says what is left to do by hand. Which test belongs to which file is in `tests/which.ts`.

A small change to a page can mean 20 screen tests, one after another. While you work, run only the one you need, by name. Run all of them at the end.

It needs Google Chrome. If it is not found, set `CHROME` to where it is.

## Two rounds

Every feature is checked twice.

1. **First round:** does it do what it should? Fix what you find.
2. **Second round:** on the final code, start again with everything, and look for what the first round did not think of. A fix often breaks something else.

Go through this list both times:

- **Amounts:** `₹0`, paise, `₹12,34,567.50`, crores. Add it up again in another way and compare.
- **Dates:** the 1st and the last day, February, 29 February, New Year, a month without expenses, the very first month.
- **People:** each person, and All. All only shows, and the person you chose stays.
- **Names:** 24 letters, and wide ones like `WWWW`.
- **Sizes:** 393 by 852, 375 by 667, 320 by 568, 440 by 956. Dark and light.
- **Fingers:** two quick taps, a tap while it is still opening, closing halfway, a second finger, holding.
- **Animations** off, and slow.
- **Internet:** none, slow, and gone halfway.
- **Going away** from the app and coming back.
- **Old data:** what the version before yours saved, and an old backup, stay exactly the same.
- **Switched off:** a setting that is off leaves nothing behind.

## Unit tests

For everything in `src/core`. They are in `tests/*.test.ts`, use what Node has, and take a few seconds: `npm test`, or one file with `node --test tests/store.test.ts`.

`tests/store.test.ts` has what you need at the top: `open()` gives an empty store, `spend(store, rupees, more)` makes an expense, and `agrees(store, disk)` checks that the screen, the storage and a slow recount say the same.

```ts
test('an expense of the last day counts in its own month', async () => {
  const { store, disk } = await open(), range = monthRange(new Date(2027, 1, 1).getTime())
  store.save(spend(store, 250, { date: new Date(2027, 1, 28, 23, 59).getTime() }))
  assert.equal(store.spentOn({ range }), 250_00)
  await agrees(store, disk)
})
```

- For anything that adds up, count again in the plainest way there is, over random expenses, and compare.
- Give `now` as a value. A test that uses today fails on another day.
- When saving or syncing changed: `SEEDS=150 npm test` does hundreds of random changes on several phones.

## Screen tests

They are in `tests/screens`, and use the real app in a Chrome without a window that behaves like an iPhone 15 Pro. Start `npm run dev`, then `node tests/screens/lists.ts`. Each line says `ok` or `FAIL`. **Read all of them: it goes on after a failure.** Pictures are in `node_modules/.pictures`, also one of the moment a step failed.

```ts
import { ok, openPhone, S, step } from './lib.ts'
// Say here in one sentence what this looks after.
const p = await openPhone('http://127.0.0.1:5180/?demo')
await step(p, 'the menu', async () => {
  await p.tap('Overview', 700)
  ok('it shows the month', /spent/.test(await p.text()))
  await p.snap(`${S}overview.png`)
})
ok('no problems', !p.problems.length, p.problems); await p.close(); process.exit()
```

| | |
|---|---|
| `p.tap(what, wait)` | A tap. `what` is the words on it or its label, `css:.selector`, or `{ x, y }` |
| `p.hold(what, ms)` | Keeps the finger on it |
| `p.drag(what, dx, dy)` | Swipes |
| `p.down`, `p.moveTo`, `p.up` | A finger, step by step |
| `p.type(text)`, `p.key(name)` | The keyboard |
| `p.text()` | Everything that is written on the screen |
| `p.run(code)` | Runs code in the page and gives back what it returns |
| `p.snap(file)` | A picture. Look at it |
| `p.reload()` | Closes and opens the app |
| `p.problems` | Errors of the page. Always check it at the end |

Something small is a new `step` in the test that the page of its feature names. A new part of the app gets a file of its own. Put that in `tests/which.ts` and on the page of its feature.

### Useful

- **Ask the store** from a test: `await p.run("import('/src/ui/app.ts').then(a => a.store.spentOn({}))")`.
- **Another day:** set the clock before the page loads, as `day` in `tests/screens/review-days.ts`. Or start a whole test on another day with `CLOCK=2026-12-31T12:00` in front of it.
- **No internet:** `p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })`.
- **Another phone:** `openPhone(url, { width: 360, height: 732, top: 0, bottom: 0 })`. It is an Android, unless you add `iPhone: true`. `node tests/screens/devices.ts S25` tries every page on the phones with that name in `tests/devices.ts`.
- **Someone's first month:** no months before this one, as in `tests/screens/first.ts`. Do not only try with a lot of expenses.
- **Nothing cut or on top of each other:** measure it, as `wrong` in `tests/screens/review-fit.ts`. Do not only look.
- **The finished app**, with working offline and updates, is only there after `npm run build`. See `tests/screens/update.ts`.

## It fails, but the app is fine?

| What you see | Why |
|---|---|
| Changes through `import('/src/ui/app.ts')` do nothing | A file changed after `npm run dev` started, so the test has a second copy of the app. Start it again |
| A tap misses something that is moving | Tests tap where it was. Wait until it is still, unless that is what you test |
| A movement jumps, but only sometimes | The computer is busy. Close other tests, and run it alone |
| `Cannot see "Categories"` | It is further down the page. Use `scroll(p, 900)` from `tests/screens/lib.ts` |
| Many steps fail after one | The first left something open. Fix that one first |

Never make a test weaker so that it passes. First find out whether the app is wrong: a list that fell together was found by a test for something else.

## What no test here can say

Chrome is not Safari, and a computer is not a phone. How smooth it is, vibration, the real keyboard and the Home Screen can only be tried on a real iPhone and a real Android. Say so in your pull request when you did not.
