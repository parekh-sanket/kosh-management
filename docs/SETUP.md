# Run your own

[Back to the start](../README.md)

Everything here is free. Steps 1 and 2 are enough to try the app. The others give you your own live app.

## 1. Get the code

You need [Node](https://nodejs.org) 24 and git.

```sh
git clone https://github.com/parekh-sanket/kosh-management.git
cd kosh-management
npm install
```

## 2. Start it

```sh
npm run dev
```

| Address | What you see |
|---|---|
| <http://127.0.0.1:5180> | An empty app |
| <http://127.0.0.1:5180/?demo> | Six months of made-up expenses |
| <http://127.0.0.1:5180/?demo=36> | Three years of them |

## 3. Make your Firebase project

This is only for the copy online. Without it the app works on the phone alone. Please use your own project: the settings in this repository belong to the original app.

1. Open the [Firebase console](https://console.firebase.google.com) and create a project. Stay on the free **Spark** plan. Google Analytics is not needed.
2. Under **Authentication, Sign-in method**, turn on **Google**.
3. Under **Firestore Database**, create a database in production mode, in a place near you.
4. Open **Firestore, Rules**, replace everything with the text of [`firestore.rules`](../firestore.rules), and tap **Publish**. **Do not skip this.** These rules are what keeps every account private.
5. In **Project settings**, add a **Web app** and copy its `firebaseConfig`.

## 4. Use it in the code

1. Put the values of your `firebaseConfig` in [`src/online/config.ts`](../src/online/config.ts). They are not secret; the rules protect the data.
2. In [`public/_headers`](../public/_headers), change `https://kosh-management.firebaseapp.com` to your own `authDomain`.
3. To try signing in on your computer, open <http://localhost:5180>, not `127.0.0.1`. Google only accepts addresses that Firebase knows. If `localhost` is not in the list of step 6, add it there while you work on the app.

## 5. Put it online with Netlify

1. Push the code to your own GitHub repository.
2. In [Netlify](https://app.netlify.com), import that repository. [`netlify.toml`](../netlify.toml) already has the right settings.
3. Choose a site name and deploy.

From now on every push to `main` goes live by itself, but only if all tests pass.

Another host works too: run `npm run build` and put the folder `dist` online. It needs https, and the headers from `public/_headers`.

## 6. Allow your address

In Firebase, under **Authentication, Settings, Authorized domains**, add your address, like `my-app.netlify.app`. Without this, signing in with Google does not work.

## 7. Check it

1. Open your address in Safari on an iPhone and add it to the Home Screen.
2. Add an expense, turn on flight mode, close the app and open it again. It should still be there.
3. Turn flight mode off and sign in under **Settings, Google account**.
4. In Firestore, under **Data**, there should now be a collection called `users`.

## All commands

| Command | What it does |
|---|---|
| `npm run dev` | Work on the app |
| `npm test` | All tests of the logic |
| `npm run check` | Checks the types |
| `npm run build` | The finished app, in `dist` |
| `npm run preview` | Try the finished app at <http://127.0.0.1:5181> |
| `npm run screens` | Uses the app with real touches in a Chrome without a window. `npm run dev` must be running |
