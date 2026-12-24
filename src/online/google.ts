import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, signInWithPopup, signOut } from 'firebase/auth'
import { firebase } from './config.ts'

// Google's own sign-in. It is big, so it is only loaded by those who use the copy online.

const auth = initializeAuth(initializeApp(firebase), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver })
export interface Person { uid: string; email: string; token: (fresh?: boolean) => Promise<string> }
const person = (): Person | undefined => { const u = auth.currentUser; return u ? { uid: u.uid, email: u.email ?? '', token: fresh => u.getIdToken(fresh) } : undefined }

/** Who is signed in. It is kept on the phone, so this works without internet. */
export async function current() { await auth.authStateReady(); return person() }
export async function enter() { const google = new GoogleAuthProvider(); google.setCustomParameters({ prompt: 'select_account' }); await signInWithPopup(auth, google); return person()! }
export const leave = () => signOut(auth)
