# Opening, offline and updates

[All features](README.md) · [Back to the start](../../README.md)

Kosh opens without internet and without its host, and says when there is a new version.

## The rules

- The page itself and everything it needs to start are kept on the phone. Opening never waits for the internet.
- It does not need its host once it is on a phone. If the site is stopped, everything goes on, also the copy online. Only new versions and a first visit need it. It does not matter how the host stops: an error, a page about paying, a move to another address or no answer at all.
- Files the phone cleaned up are put back in the background.
- A new version is fetched in the background. Then there is a green dot on the Settings button, and **Update now** in Settings. Without a tap it shows at the next opening. It never starts again by itself while you use it.
- When there is no new version, or it cannot be asked for, nothing is said.
- **Settings, Connection and updates** shows whether the internet, the website and the online copy are connected.
- An app on the Home Screen belongs to its address. At another host with **another address** it is a new app: add it again and sign in, or restore a backup. With a domain of your own the address stays the same at every host.
- Never give up the name of the site at the host. Someone else could take it, and their version would come to every phone that has the app.
- When the storage of the phone does not answer, it is asked again. If an expense could not be stored, the app says so.
- The screen is never empty. An iPhone shows `public/opening.png` first, and the page begins with the same picture. When it takes long there is a sentence, then an **Open again** button.

## In the code

| File | What it does |
|---|---|
| [`src/ui/sw.js`](../../src/ui/sw.js) | Answers instead of the internet |
| [`vite.config.ts`](../../vite.config.ts) | Puts the list of files into it |
| [`index.html`](../../index.html) | What is seen while waiting |
| [`src/main.tsx`](../../src/main.tsx) | Starting, and how long it took |
| [`src/core/disk.ts`](../../src/core/disk.ts) | Storage that does not answer |
| [`src/ui/updates.ts`](../../src/ui/updates.ts) | What is connected, and new versions |

## Tests

- `node tests/screens/opening.ts`: slow or no internet, missing files and updates. Run `npm run build` first
- `npm test`: `tests/silent.test.ts`: storage that never answers
- `node tests/screens/update.ts`: a new version arrives by itself, with **Update now**, and when the site is gone by then
- `node tests/screens/host.ts`: the host stops in six ways. Run `npm run build` first

## If you change it

- Changed the picture in `index.html`? Run `node scripts/opening-picture.ts` to make the one of the iPhone again.
- Try an update from the version before yours, with an expense in it.
- The service worker is only in the finished build, not in `npm run dev`.
