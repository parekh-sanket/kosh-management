# Before the pull request

Go through this with the finished change. Every "no" is work that is left.

## The change

- [ ] It does one thing. Something else you found is another pull request.
- [ ] Nothing people use is gone, or works differently without saying so.
- [ ] No new package, no second component for something that exists, no colour or shadow of its own.
- [ ] No names, emails, keys or real expenses, also not in pictures.
- [ ] It looks like the code around it, and nothing is left that is not used.

## What people saved

- [ ] Data and backups of the version before open and are exactly the same.
- [ ] Every new stored field is optional, and is in the model, the backup and the sync.
- [ ] Without internet it works the same.

## The screen

- [ ] 393 by 852 and 375 by 667, dark and light, animations off.
- [ ] Long names, `₹0`, crores and nothing at all.
- [ ] Nothing moves while typing or choosing. Nothing is cut without three dots.
- [ ] Amounts, not the number of expenses. "All" for everyone together.

## Checks

- [ ] `npm run ready` passes, on the final code.
- [ ] It was checked a second time, looking for other things than the first.
- [ ] There is a test for what is new, also for when it goes wrong.
- [ ] Problems are in `docs/QA.md`, and the page in `docs/features` is right.

## Sending it

```sh
git switch -c short-name
git add the/files/you/changed
git commit -m "Say what changes, in one line"
git push -u origin short-name
gh pr create
```

The form in `.github/pull_request_template.md` asks what is needed. Say honestly what you did not check, such as a real iPhone. Never push to `main`: everything there goes live.

**For Claude:** push, or open a pull request, only after the person you work for said yes.
