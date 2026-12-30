import { signal } from '@preact/signals'
import { iPhone, tell, touch } from './app.ts'

// Putting the app on the Home Screen of an Android. Its browser says when it can do that itself.

type Offer = Event & { prompt: () => Promise<unknown> }
const offer = signal<Offer | undefined>(undefined), inside = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches, flag = 'installed'
const done = signal(inside || (() => { try { return !!localStorage.getItem(flag) } catch { return false } })())
const keep = (yes: boolean) => { done.value = yes || inside; try { if (yes) localStorage.setItem(flag, '1'); else localStorage.removeItem(flag) } catch { /* The row is there again next time. */ } }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer.value = e as Offer; keep(false) })
addEventListener('appinstalled', () => { offer.value = undefined; keep(true) })

/** Only in the browser of an Android, until it is there. */
export const canInstall = () => touch && !iPhone && !done.value
export function install() {
  const own = offer.value
  // Every offer can be used once. The browser makes a new one when the answer was no.
  if (own) { offer.value = undefined; void own.prompt().catch(() => {}); return }
  tell('Put Kosh on the Home Screen', 'Open the menu of your browser and tap “Add to Home screen” or “Install app”. If no icon appears, allow Home screen shortcuts for the browser in the settings of your phone.')
}
