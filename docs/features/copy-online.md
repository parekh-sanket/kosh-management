# The copy online

[All features](README.md) · [Back to the start](../../README.md)

Optional. Sign in with Google, and everything is copied in the background and comes back on a new phone.

## The rules

- The phone always comes first. Nothing waits for the internet.
- Only what changed is sent and fetched. When two phones changed the same thing, the newest change stays.
- Only something you deleted counts as deleted. Something that is missing is fetched again.
- Deleting the app from the Home Screen deletes what is on the phone. After adding it again and signing in, everything comes back. Home says so while it is on its way.
- Something added before signing in is kept beside it. What the app starts with, but was removed online, stays away. A budget made before signing in counts from this month; the months before keep theirs.
- What was not copied yet when the app was deleted is gone. **Settings, Google account** says when everything is copied.
- Every account can only reach its own part. There is no sharing between accounts.
- A red dot on Settings means new expenses are not being copied.
- When someone else signs in on the same phone, the app asks first and then starts empty for them.
- A new phone with years to fetch goes on where it was when the internet comes back, while the app stays open.

## In the code

| File | What it does |
|---|---|
| [`src/core/sync.ts`](../../src/core/sync.ts) | Bringing both sides together |
| [`src/online/account.ts`](../../src/online/account.ts) | When it copies, and signing in and out |
| [`src/online/google.ts`](../../src/online/google.ts) | Google's sign-in, also from the Home Screen of a phone |
| [`src/online/cloud.ts`](../../src/online/cloud.ts) | Talking to Firestore |
| [`src/online/config.ts`](../../src/online/config.ts) | Which Firebase project |
| [`firestore.rules`](../../firestore.rules) | Who may read and write what |

## Tests

- `SEEDS=150 npm test`: random changes on several phones
- `node tests/screens/account.ts`: signing in and copying, against a pretend server
- `node tests/screens/return.ts`: everything on the phone is lost and comes back

## If you change it

- Read [How it works](../HOW-IT-WORKS.md) first.
- Never loosen `firestore.rules`.
- Use your own Firebase project: [Run your own](../SETUP.md).
