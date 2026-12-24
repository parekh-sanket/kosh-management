import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, browserPopupRedirectResolver, getRedirectResult, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { firebase } from './config.ts'

// Google's own sign-in. It is big, so it is only loaded by those who use the copy online.

/** On the Home Screen of an iPhone, a second window cannot tell the app who signed in. There, Google's page opens in the app itself
    and comes back to it, through the app's own address (see netlify.toml), because an iPhone keeps nothing for a page from elsewhere. */
export const inside = (navigator as { standalone?: boolean }).standalone === true && location.protocol === 'https:'
const auth = initializeAuth(initializeApp(inside ? { ...firebase, authDomain: location.host } : firebase), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver })
export interface Person { uid: string; email: string; token: (fresh?: boolean) => Promise<string> }
const person = (): Person | undefined => { const u = auth.currentUser; return u ? { uid: u.uid, email: u.email ?? '', token: fresh => u.getIdToken(fresh) } : undefined }

/** Who is signed in. It is kept on the phone, so this works without internet. */
export async function current() { await auth.authStateReady(); return person() }
export async function enter() {
  const google = new GoogleAuthProvider(); google.setCustomParameters({ prompt: 'select_account' })
  if (inside) await signInWithRedirect(auth, google); else await signInWithPopup(auth, google)
  return person()!
}
/** Back from Google's page: who signed in there. */
export async function arrived() { await getRedirectResult(auth); return current() }
export const leave = () => signOut(auth)
