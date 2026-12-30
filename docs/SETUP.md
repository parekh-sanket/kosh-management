# Run your own

[Back to the start](../README.md)

From the code to your own live app. Everything here can be done on free plans.

| You want | Steps |
|---|---|
| To try it on your computer | 1 and 2 |
| Your own live app, with expenses only on the phone | 1, 2 and 3 |
| Also the copy online, with Google sign-in | All of them |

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

## 3. Put it online

Kosh is a folder of plain files, so **any host for static websites works**. Nothing in the app belongs to one of them.

1. On GitHub, tap **Fork** to get your own copy of this repository.
2. Build it, on your computer or at a host that builds from GitHub:

   | Setting | Value |
   |---|---|
   | Command | `npm test && npm run build` |
   | Folder to put online | `dist` |
   | Node | 24, also in [`.nvmrc`](../.nvmrc) |
   | Environment variables | None |

3. Put the folder online at the top of an address, such as `https://your-address.example`, and not in a folder below it. It has to be https.
4. Let the host send the headers in [`public/_headers`](../public/_headers). Some hosts read this file by themselves, others have a page for it in their settings. The app also works without them, but they protect it.

It works now, without signing in. Your fork still has the Firebase settings of the original app, so **Continue with Google** does not work until you have done steps 4 to 6.

When your host builds from GitHub, every push to `main` can go live by itself. Work in a branch, and bring it to `main` when it is ready.

**Changing the host later** is fine. Whoever has the app on the Home Screen can go on using it, even when the old host is gone. For new versions the address has to stay the same, so a domain of your own helps.

## 4. Make your Firebase project

This is only for the copy online.

1. Open the [Firebase console](https://console.firebase.google.com) and create a project. Stay on the free **Spark** plan. Google Analytics is not needed.
2. Under **Authentication, Sign-in method**, turn on **Google**.
3. Under **Firestore Database**, create a database in production mode, in a place near you.
4. Open **Firestore, Rules**, replace everything with the text of [`firestore.rules`](../firestore.rules), and tap **Publish**. **Do not skip this.** These rules are what keeps every account private.
5. In **Project settings**, add a **Web app** and copy its `firebaseConfig`.
6. Back under **Authentication, Sign-in method, Google**, open **Web SDK configuration** and copy the **Web client ID**. Leave the client secret where it is: the app does not use it, and it must never be in the code.

## 5. Use it in the code

| File | What to change |
|---|---|
| [`src/online/config.ts`](../src/online/config.ts) | `firebase`: the values of your `firebaseConfig` |
| [`src/online/config.ts`](../src/online/config.ts) | `googleClient`: your Web client ID |
| [`public/_headers`](../public/_headers) | `https://kosh-management.firebaseapp.com`: your own `authDomain`, with `https://` in front |

These values are not secret. Every visitor of a web app can see them, and the rules protect the data.

Give your version its own name and icon too: the licence does not cover the name Kosh Management as a brand.

## 6. Allow your address

Google only accepts addresses it knows. Do both, with your own address:

1. In **Firebase, Authentication, Settings, Authorized domains**, add your address, such as `your-address.example`.
2. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), choose the same project and open the web client with the ID you copied. Under **Authorized redirect URIs**, add `https://your-address.example/__/auth/handler`. Without this, signing in from the Home Screen of an iPhone fails with `redirect_uri_mismatch`.

Then push your changes to `main`. To try signing in on your computer, open <http://localhost:5180>, not `127.0.0.1`, and have `localhost` in the list of authorized domains while you work.

## 7. Check it

1. Open your address in Safari on an iPhone, or in Chrome on an Android, and add it to the Home Screen.
2. Add an expense, turn on flight mode, close the app and open it again. It should still be there.
3. Turn flight mode off and sign in under **Settings, Google account**.
4. In Firestore, under **Data**, there should now be a collection called `users`.

## When something does not work

| What you see | What to do |
|---|---|
| The deployment fails | Open its log at your host. A failed test stops it on purpose. Run `npm test` on your computer |
| `redirect_uri_mismatch` from Google | Step 6, number 2. The address has to be exactly the same |
| Google's window closes and nothing happens | Step 6, number 1, and `authDomain` in `public/_headers` |
| Signed in, but nothing is copied | The rules of step 4 are not published |
| An old version stays on the phone | Open the app, wait 10 seconds, close it completely, and open it again |

## Keep up with this project

On the page of your fork, tap **Sync fork**. Your own changes in `config.ts` and `_headers` stay, or GitHub asks which one to keep. Then your host puts it online.

## All commands

| Command | What it does |
|---|---|
| `npm run dev` | Work on the app |
| `npm test` | All tests of the logic |
| `npm run check` | Checks the types |
| `npm run build` | The finished app, in `dist` |
| `npm run preview` | Try the finished app at <http://127.0.0.1:5181> |
| `npm run screens` | Uses the app with real touches in a Chrome without a window. `npm run dev` must be running |
