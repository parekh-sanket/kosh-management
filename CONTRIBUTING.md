# Contributing

Everyone is welcome: a fix, an idea, an icon or a better sentence.

## Start

You need [Node](https://nodejs.org) 24. No keys or accounts are needed.

```sh
git clone https://github.com/parekh-sanket/kosh-management.git
cd kosh-management
npm install
npm run dev
```

Open <http://127.0.0.1:5180/?demo> for the app with six months of made-up expenses.

## Find your way

- [Features](docs/features/README.md): what each one does, its rules, its code and its tests.
- [How it works](docs/HOW-IT-WORKS.md): storage, the copy online, security.
- [kosh-contribute](.claude/skills/kosh-contribute/SKILL.md): the rules for the code, and how a feature is checked.
- [kosh-test](.claude/skills/kosh-test/SKILL.md): which tests to run, and how to write one.
- [kosh-design](.claude/skills/kosh-design/SKILL.md) and [kosh-icons](.claude/skills/kosh-icons/SKILL.md): how it looks.

## Send a change

1. Fork the project on GitHub and make a branch.
2. Change one thing. Ask first in an issue when it is something big.
3. Stop `npm run dev`, and run `npm run ready`. It runs every test that belongs to your change, and says what is left to do.
4. Changed something people see? Update its page in `docs/features`, and [How to use the app](docs/USING.md).
5. Open a pull request: what changes for the user, how you checked it, and pictures of before and after.

## Three rules

1. Never lose, move or miscount what people have saved. Old data and old backups must keep working.
2. Use the parts that are there. No new packages without asking.
3. Never commit passwords, or real names, emails or expenses.

What you send in is shared under the same licence as the project, [Apache 2.0](LICENSE).

Found a security problem? Do not write the details in public. Open an issue that only asks how to send them.
