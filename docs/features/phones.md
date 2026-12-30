# Every phone

[All features](README.md) · [Back to the start](../../README.md)

Kosh is drawn for an iPhone 15 Pro, and works the same on every iPhone and Android from 320 to 480 wide, folded open, and on a tablet.

<p align="center"><img src="../photos/phones.png" alt="A small phone, a large Android, and a phone that is folded open"></p>

## The rules

- An iPhone 15 Pro is the measure. Something for another phone may never change a pixel there.
- On a lower phone the keys of the keypad give a little, then the small charts above it, and then what is above the keypad scrolls. The keypad is always there.
- On a narrower phone large amounts get smaller. They are never cut.
- On half of a screen, Home scrolls as a whole, and "Can I buy it?" leaves out its title so that the answer is there.
- Folded open, and on a tablet, the app stands in the middle at its full height.
- **Back** on an Android closes what was opened last: a question, a list, a page inside Settings, a pop-up. Then it goes to Home, and from there it leaves the app.
- **Vibration:** an Android ticks when a key is touched, an iPhone when the finger lifts. A phone on silent can stay still.
- **Settings, Put Kosh on the Home Screen** is only there in the browser of an Android, until it is done.
- A backup on an Android can be kept in Downloads or shared. An iPhone asks where to keep it.
- Nothing needs the host, on any phone. See [Opening, offline and updates](offline-and-updates.md).

## In the code

| File | What it does |
|---|---|
| [`src/ui/phone.ts`](../../src/ui/phone.ts) | How wide and how low the phone is (`wide`, `room`, `--room`), and its keyboard |
| [`src/ui/back.ts`](../../src/ui/back.ts) | The back button |
| [`src/ui/install.ts`](../../src/ui/install.ts) | The Home Screen of an Android |
| [`src/ui/keypad.tsx`](../../src/ui/keypad.tsx) | How high a key is, and vibrating |
| [`tests/devices.ts`](../../tests/devices.ts) | The phones it is tried on |

## Tests

- `node tests/screens/devices.ts`: every page on 40 phones. `node tests/screens/devices.ts S25` does some of them, `1/8` the first of eight parts
- `node tests/screens/android.ts`: back, vibrating, installing, saving a file and folding

## If you change it

- A width in pixels that is right on an iPhone 15 Pro goes through `across()` from `src/ui/app.ts`.
- Something that opens and only its own page knows about needs `useBack()`, or the back button skips it.
- The back button takes its spare step away only when nothing moves any more. Doing it sooner makes an animation jump.
- A computer has no real Android. Say in your pull request on which phones you tried it.
