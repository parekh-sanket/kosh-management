import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth'
import { firebase, googleClient, leftAt } from './config.ts'

// Google's own sign-in. It is big, so it is only loaded by those who use the copy online.

const auth = initializeAuth(initializeApp(firebase), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver })
export interface Person { uid: string; email: string; token: (fresh?: boolean) => Promise<string> }
const person = (): Person | undefined => { const u = auth.currentUser; return u ? { uid: u.uid, email: u.email ?? '', token: fresh => u.getIdToken(fresh) } : undefined }

/** Who is signed in. It is kept on the phone, so this works without internet. */
export async function current() { await auth.authStateReady(); return person() }
export async function enter() { const google = new GoogleAuthProvider(); google.setCustomParameters({ prompt: 'select_account' }); await signInWithPopup(auth, google); return person()! }

// MARK: On the Home Screen

/** There, a second window cannot always tell the app who signed in, and Firebase's own page forgets how it began. So the app opens Google's
    page itself. Google comes back to the app's address, with a proof of who signed in behind the #, which is never sent to a server. */
const android = !('standalone' in navigator) && matchMedia('(pointer: coarse) and (display-mode: standalone)').matches
export const inside = ((navigator as { standalone?: boolean }).standalone === true || android) && location.protocol === 'https:'
const asked = 'google.asked', fresh = () => [...crypto.getRandomValues(new Uint8Array(24))].map(n => n.toString(16).padStart(2, '0')).join('')
export function goToGoogle() {
  const state = fresh(), nonce = fresh()
  localStorage.setItem(asked, JSON.stringify({ state, nonce, at: Date.now() }))
  const page = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: googleClient, redirect_uri: `${location.origin}/__/auth/handler`, response_type: 'id_token', scope: 'openid email', prompt: 'select_account', state, nonce })}`
  // An Android stays in the same window. It remembers how far to go back afterwards, so that the back button never shows Google's page again.
  if (android) { history.pushState(history.state, ''); localStorage.setItem(leftAt, String(history.length)); addEventListener('pageshow', e => { if (e.persisted) location.reload() }, { once: true }); location.assign(page); return null }
  // In its own window, so the app stays as it is below.
  const own = window.open(page, '_blank')
  if (!own) location.assign(page)
  return own
}
/** Only an answer to what this phone asked a moment ago counts, so nobody can sign it in to another account with a link. */
export async function arrived(answer: URLSearchParams) {
  const was = JSON.parse(localStorage.getItem(asked) ?? 'null') as { state: string; nonce: string; at: number } | null, proof = answer.get('id_token')
  localStorage.removeItem(asked)
  if (!was || was.state !== answer.get('state') || Date.now() - was.at > 1_800_000) throw Object.assign(new Error('Not asked for'), { code: 'not-asked' })
  if (answer.get('error') === 'access_denied') throw Object.assign(new Error('Cancelled'), { code: 'user-cancelled' })
  if (!proof) throw Object.assign(new Error('No proof'), { code: answer.get('error') ?? 'no-proof' })
  const inIt = JSON.parse(atob(proof.split('.')[1]!.replaceAll('-', '+').replaceAll('_', '/'))) as { nonce?: string }
  if (inIt.nonce !== was.nonce) throw Object.assign(new Error('Another answer'), { code: 'wrong-nonce' })
  await signInWithCredential(auth, GoogleAuthProvider.credential(proof))
  return person()!
}
export const leave = () => signOut(auth)
