# Settings

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/settings.png" width="220" align="right" alt="Settings">

Everything you can arrange, each on its own page.

## The rules

- Appearance (Light, Dark, Auto), animations, vibration, the pop-up after saving, Month review, Year review, Home screen, Overview screen, note suggestions, and when to warn.
- People, ways to pay and categories: add, rename, move, remove. Removing one keeps its old expenses.
- There is always at least one person and one way to pay.
- A name can have 24 letters. Longer ones from before stay as they are, and end in three dots where there is no room.
- Settings go along in the copy online, but the chosen person does not.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/settings.tsx`](../../src/pages/settings.tsx) | The pages |
| [`src/ui/app.ts`](../../src/ui/app.ts) | The settings and what they start with (`settings`) |
| [`src/ui/motion.ts`](../../src/ui/motion.ts) | How fast things move |
| [`src/ui/theme.ts`](../../src/ui/theme.ts) | Colours |

## Tests

- `node tests/screens/lists.ts`: the lists and choices
- `npm test`: ordering and removing

## If you change it

- A new setting goes in `settings` in `src/ui/app.ts` with a check of what is read. It is then stored and copied by itself.
