# Add an expense

[All features](README.md) · [Back to the start](../../README.md)

<img src="../photos/add.png" width="220" align="right" alt="Adding an expense">

Tap a category, type the amount, tap **Done**. A note, another day and another way to pay are there when you need them.

## The rules

- It is saved the moment you tap Done, also without internet. The tick is only shown for a moment afterwards.
- The keypad adds up: `120 + 45`. Up to 20 amounts, each up to 7 digits and 2 decimals.
- A new expense starts with today and the first way to pay in your list. **+** starts with the category this person used last.
- Notes you used before are suggested: first the ones of this category, then of others.
- An amount of zero cannot be saved, and a double tap on Done saves once.
- Straight after saving, a message grows out of the camera with **Edit** and **Delete** (which asks first). After 2 seconds it gets small beside the camera, and then it goes away. Swipe up to make it small at once, and again to send it away. Tap the small one to open it again. Edit opens the page out of the message. **Settings > Pop-up after saving** switches it off. On a phone without that camera it comes from below the clock.
- The keyboard slides over the page. Nothing changes its size, and the note only goes up when it would be covered.

<br clear="right">

## In the code

| File | What it does |
|---|---|
| [`src/pages/entry.tsx`](../../src/pages/entry.tsx) | The page, and how it opens out of a card and closes back into it |
| [`src/ui/keypad.tsx`](../../src/ui/keypad.tsx) | The keys, Done and the vibration |
| [`src/core/money.ts`](../../src/core/money.ts) | What is typed becomes paise, and amounts become text |
| [`src/core/table.ts`](../../src/core/table.ts) | Which notes are suggested (`notes`) |
| [`src/core/store.ts`](../../src/core/store.ts) | Saving and deleting (`save`, `delete`) |
| [`src/ui/overlays.tsx`](../../src/ui/overlays.tsx) | The message afterwards (`IslandNotice`) |
| [`src/ui/phone.ts`](../../src/ui/phone.ts) | Room for the keyboard |

## Tests

- `npm test`: amounts, saving, deleting
- `node tests/screens/money.ts`: typing amounts
- `node tests/screens/island.ts`: the message afterwards
- `node tests/screens/names.ts`: very long names and notes on every page
- `node tests/screens/saving.ts`: what happens after Done
- `node tests/screens/island.ts`: the message, its shape and its words
- `node tests/screens/keyboard.ts`: the note and the keyboard, frame by frame

## If you change it

- Money is always a whole number of paise. Never use a number with decimals.
- Done must stay instant: save first, show later.
- Nothing on the page may shift while someone types.
