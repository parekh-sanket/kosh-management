<h1 align="center">Kosh Management</h1>
<p align="center"><b>A free expense manager app for your iPhone.</b><br>Add what you spend in a few taps, set budgets, and see where your money goes.<br>Works without internet. No ads, no tracking.</p>

<p align="center">
  <img src="docs/photos/home.png" width="240" alt="Home: what was spent this month, and a card for each category">
  <img src="docs/photos/add.png" width="240" alt="Adding an expense: the amount, a note, the day and how it was paid">
  <img src="docs/photos/overview.png" width="240" alt="Overview: what is left of the budget and how the month is going">
</p>

*Kosh* (कोश) means treasury. It is a personal expense tracker made for Indian rupees, UPI, cash and cards, for you and the people you spend for.

> The numbers in all photos are made up.

## What it does

- **Add an expense in seconds.** Tap a category, type the amount, tap Done. You can add up on the keypad: `120 + 45`.
- **For the whole family.** Me, Home, Wife, or anyone you add. Each person has their own categories and budgets.
- **Budgets that show themselves.** Every budget is a glass that fills up. You are warned before it is over.
- **"Can I buy it?"** Type a price before you buy, and it tells you whether your budget allows it.
- **Clear charts.** Where the money went, month by month, day by day, and what cost more than usual.
- **Search and filters.** By person, category, way to pay, dates or note.
- **Yours to arrange.** Your own categories, icons, colours, order, and a dark or light look.
- **Works without internet.** Everything is kept on your phone first.
- **A private copy online, if you want it.** Sign in with Google and get everything back on a new phone.
- **Your data is yours.** Save a backup file, or export everything for Excel.

## Photos

| Budgets | Can I buy it? | New budget |
|:---:|:---:|:---:|
| <img src="docs/photos/budgets.png" width="220" alt="Budgets as glasses that fill up"> | <img src="docs/photos/buy.png" width="220" alt="Checking a price before buying"> | <img src="docs/photos/new-budget.png" width="220" alt="A new budget next to the last months"> |
| **History** | **Settings** | **Light look** |
| <img src="docs/photos/history.png" width="220" alt="Every expense, by day"> | <img src="docs/photos/settings.png" width="220" alt="Settings"> | <img src="docs/photos/home-light.png" width="220" alt="Home in the light look"> |

## Put it on your iPhone

1. Open the app's web address in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open **Kosh** from your Home Screen, and always use that one. Safari and the Home Screen can keep separate data.

There is no App Store and nothing to pay. On a computer the app is shown as an iPhone in the middle of the window.

## Guides

| Guide | What is in it |
|---|---|
| [How to use the app](docs/USING.md) | Every page, step by step |
| [Run your own](docs/SETUP.md) | From downloading the code to your own live app, step by step |
| [How it works](docs/HOW-IT-WORKS.md) | Storage, the copy online, security and tests, for developers |

## Build with Claude

This project comes with skills that teach [Claude](https://claude.com) how it is made, so what you add looks and works like the rest.

| Skill | What it knows |
|---|---|
| [kosh-icons](.claude/skills/kosh-icons/SKILL.md) | How every icon is drawn, with a tool that checks and shows a new one |
| [kosh-design](.claude/skills/kosh-design/SKILL.md) | The theme: colours, text, glass, movement, and every component |
| [kosh-contribute](.claude/skills/kosh-contribute/SKILL.md) | Setting up, the rules, testing, and sending your change |

- **Claude Code:** clone this project and start `claude` in its folder. The skills are there by themselves. Try: *"Draw a Kosh icon for a helmet"*.
- **claude.ai:** run `npm run skills`. It makes a ZIP of each skill in `skill-zips`, with a copy of the code it needs. Add the ones you want where your account has its skills. Each person adds their own.

## Try it on your computer

You need [Node](https://nodejs.org) 24.

```sh
git clone https://github.com/parekh-sanket/kosh-management.git
cd kosh-management
npm install
npm run dev
```

Open <http://127.0.0.1:5180/?demo> to see it with six months of made-up expenses.

Made with [Preact](https://preactjs.com), TypeScript and [Vite](https://vite.dev). The copy online uses [Firebase](https://firebase.google.com) on its free plan.

## Licence

Copyright 2026 Sanket Parekh. Free to use, change and share under the [Apache License 2.0](LICENSE). Keep the licence and the [notice](NOTICE) with it, and say which files you changed. The licence does not cover the name Kosh Management as a brand, so please give your own version its own name and icon.
