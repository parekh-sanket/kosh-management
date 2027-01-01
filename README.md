<h1 align="center">Kosh Management</h1>
<p align="center"><b>A free expense manager app for iPhone and Android.</b><br>Add what you spend in a few taps, set budgets, and see where your money goes.<br>Works without internet. No ads, no tracking.</p>

<p align="center"><img src="docs/photos/showcase.png" alt="Five pages of Kosh: the review of last month, adding an expense, Home, Budgets and Overview"></p>

*Kosh* (कोश) means treasury. It is a personal expense tracker made for Indian rupees, UPI, cash and cards, for you and the people you spend for.

> The numbers in all photos are made up.

## What it does

- **Add an expense in seconds.** Tap a category, type the amount, tap Done. You can add up on the keypad: `120 + 45`.
- **For the whole family.** Me, Home, Wife, or anyone you add. Each person has their own categories and budgets, and a swipe on the name goes to the next one.
- **A new category on the spot.** Add one while you add an expense, without losing what you typed.
- **Budgets that show themselves.** Every budget is a glass that empties as you spend. You are warned before it is over.
- **Last month as a story.** In the first days of a month, a short animated review: where it went, what changed, what went well. You can switch it off.
- **Your year too.** Once in January: the total, the costliest month, and what changed. It has its own switch.
- **The same again.** Swipe an old expense and tap **Again** to add it today.
- **A month from any day.** Start a budget on the 5th, or the day your salary comes, and it starts again on that day of every month.
- **"Can I buy it?"** Type a price before you buy, and it tells you whether your budget allows it.
- **Clear charts.** Where the money went, month by month, day by day, and what cost more than usual.
- **Search and filters.** By person, category, way to pay, dates or note.
- **Yours to arrange.** Your own categories, icons, colours, order, and a dark or light look.
- **On every phone.** iPhone and Android, small, large or folding, with the back button of an Android too.
- **Works without internet.** Everything is kept on your phone first. New versions come by themselves, or at once with **Update now**.
- **A private copy online, if you want it.** Sign in with Google and get everything back on a new phone.
- **Your data is yours.** Save a backup file, or export everything for Excel.

## New

<p align="center"><img src="docs/photos/new.png" alt="The year review with a tube for each month, adding an old expense again, adding a category while adding an expense, and choosing the day a budget starts"></p>

- **Everyone in the reviews.** One tap shows the month or year of someone else, or of everyone together. [More](docs/features/month-review.md)
- **Your whole year as a story.** Once in January, with its own switch. [More](docs/features/year-review.md)
- **Again.** Swipe an old expense and add it with today's date. [More](docs/features/history.md)
- **Add a category while you add an expense.** It is chosen straight away, and the amount and note stay. [More](docs/features/add-an-expense.md)
- **Budgets from any day.** From the 5th, a budget counts from the 5th to the 4th, and starts again by itself. [More](docs/features/budgets.md)
- **iPhone and Android, every size.** [More](docs/features/phones.md)
- **Quick after years.** Tested with ten years of expenses: it still opens at once.

## On your phone

<p align="center"><img src="docs/photos/phones.png" alt="Kosh on a small phone, on a large Android and on a phone that is folded open"></p>

A small phone, a large one, or one that folds open. [More about phones](docs/features/phones.md)

## The month review

<p align="center"><img src="docs/photos/month-review.gif" width="300" alt="The review of last month, page by page"></p>

The **+** stays on the screen, so adding an expense always comes first. [More about it](docs/features/month-review.md)

## Photos

| Home | Everyone together | After saving |
|:---:|:---:|:---:|
| <img src="docs/photos/home.png" width="220" alt="Home: what was spent this month, and a card for each category"> | <img src="docs/photos/all.png" width="220" alt="Home for All"> | <img src="docs/photos/saved.png" width="220" alt="The message after saving, with Edit and Delete"> |
| **Adding** | **Budgets** | **Can I buy it?** |
| <img src="docs/photos/add.png" width="220" alt="Adding an expense: the amount, a note, the day and how it was paid"> | <img src="docs/photos/budgets.png" width="220" alt="Budgets as glasses that empty as you spend"> | <img src="docs/photos/buy.png" width="220" alt="Checking a price before buying"> |
| **Overview** | **History** | **New budget** |
| <img src="docs/photos/overview.png" width="220" alt="Overview: what is left of the budget and how the month is going"> | <img src="docs/photos/history.png" width="220" alt="Every expense, by day"> | <img src="docs/photos/new-budget.png" width="220" alt="A new budget next to the last months"> |
| **What changed** | **Settings** | **Light look** |
| <img src="docs/photos/review-change.png" width="220" alt="The month review: what went up and down"> | <img src="docs/photos/settings.png" width="220" alt="Settings"> | <img src="docs/photos/home-light.png" width="220" alt="Home in the light look"> |

## Put it on your phone

**iPhone**

1. Open the app's web address in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open **Kosh** from your Home Screen, and always use that one. Safari and the Home Screen can keep separate data.

**Android**

1. Open the app's web address in **Chrome**, or the browser of your phone.
2. In Kosh, tap **Settings**, then **Put Kosh on the Home Screen**, then **Install**. Or open the menu of the browser and tap **Add to Home screen**.
3. No icon? Some phones, like those of Vivo, Oppo, Realme and Xiaomi, first want you to allow **Home screen shortcuts** for the browser in the phone's settings.

There is no App Store and nothing to pay. On a computer the app is shown as an iPhone in the middle of the window.

## Guides

| Guide | What is in it |
|---|---|
| [How to use the app](docs/USING.md) | Every page, step by step |
| [Features](docs/features/README.md) | One page for each: what it does, its rules, its code and its tests |
| [Run your own](docs/SETUP.md) | Put your own version online, step by step |
| [Contributing](CONTRIBUTING.md) | How to send a fix or an idea |
| [How it works](docs/HOW-IT-WORKS.md) | Storage, the copy online, security and tests, for developers |

## Build with Claude

This project comes with skills that teach [Claude](https://claude.com) how it is made, so what you add looks and works like the rest.

| Skill | What it knows |
|---|---|
| [kosh-contribute](.claude/skills/kosh-contribute/SKILL.md) | **Start here.** Setting up, where everything is, the rules, adding a feature, and sending your change |
| [kosh-icons](.claude/skills/kosh-icons/SKILL.md) | How every icon is drawn, with a tool that checks and shows a new one |
| [kosh-design](.claude/skills/kosh-design/SKILL.md) | The theme: colours, text, glass, every animation, and every component |
| [kosh-test](.claude/skills/kosh-test/SKILL.md) | Which tests to run, writing one, and what to check twice |

- **Claude Code:** clone this project and start `claude` in its folder. The skills are there by themselves. Try: *"Draw a Kosh icon for a helmet"*, or *"I want to add a feature to Kosh. Where do I begin?"*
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
