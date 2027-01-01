import { effect, signal, type Signal } from '@preact/signals'
import type { ComponentChildren, VNode } from 'preact'
import { newFilter, type Filter } from '../core/filter.ts'
import { dayTitle } from '../core/dates.ts'
import { brief, newID, shortened, type Expense, type Lists } from '../core/model.ts'
import { money } from '../core/money.ts'
import { Store } from '../core/store.ts'
import { PhoneDisk } from '../core/disk.ts'
import { layoutText, readLayout, type Section } from './sections.ts'
import type { Look } from './theme.ts'
import { pause, setPace } from './motion.ts'

// What the whole app shares: the data, the settings, where you are, and what is open on top.

/** Made-up expenses, with ?demo in the address. They have their own place, so yours are never touched. */
export const demo = new URLSearchParams(location.search).get('demo')
export const space = demo === null ? 'expenses' : `expenses-demo${demo}`
export const store = new Store(new PhoneDisk(space))

// MARK: Settings

const all = new Map<string, { usual: string; read: () => string; write: (text: string) => void }>()
function setting<T>(name: string, first: T, read = (v: T) => v): Signal<T> {
  const key = `${space}.${name}`
  let value = first
  try { const kept = localStorage.getItem(key); if (kept !== null) value = read(JSON.parse(kept)) } catch { /* Starts as new. */ }
  const s = signal(value)
  s.subscribe(v => { try { if (v === first) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)) } catch { /* Kept until the app closes. */ } })
  all.set(name, { usual: JSON.stringify(first), read: () => JSON.stringify(s.value), write: text => { try { s.value = read(JSON.parse(text)) } catch { /* Stays as it is. */ } } })
  return s
}
/** For the copy online: every setting as text. A name this version does not know is left alone. */
export const prefs = { read: () => Object.fromEntries([...all].map(([name, s]) => [name, s.read()])), write: (name: string, text: string) => all.get(name)?.write(text), usual: (name: string) => all.get(name)?.usual }
const oneOf = <T>(all: readonly T[], first: T) => (v: T) => all.includes(v) ? v : first
export const homeTops = ['Ball', 'Glasses', 'Line'] as const, cardsPerRow = [2, 3, 4] as const
export const suggestedCounts = [0, 2, 3, 4, 6, 8], noteCounts = [0, 3, 5, 8, 10, 15], speeds = [0, .6, 1, 1.5, 2], reviewCounts = [0, 1, 2, 3, 99], warnChoices = [0, 50, 60, 70, 80, 90]
export const settings = {
  appearance: setting<Look>('appearance', 'Dark', oneOf(['Light', 'Dark', 'Auto'], 'Dark')),
  /** How long animations take: 1 is as in the iPhone app, 2 is twice as long. */
  speed: setting<number>('animationSpeed', 1, oneOf(speeds, 1)),
  homeTop: setting<typeof homeTops[number]>('homeTop', 'Ball', oneOf(homeTops, 'Ball')),
  perRow: setting<number>('homeCardsPerRow', 2, oneOf<number>(cardsPerRow, 2)),
  suggested: setting<number>('homeSuggestedCards', 3, oneOf(suggestedCounts, 3)),
  /** A light tick under the finger for every key. */
  vibration: setting<boolean>('vibration', true, v => v !== false),
  /** What comes out of the camera after saving. */
  message: setting<boolean>('messageAfterSaving', true, v => v !== false),
  /** The review of last month: 0 is off, everywhere. Else how often it opens by itself in the first days of a month. */
  review: setting<number>('monthReview', 3, oneOf(reviewCounts, 3)),
  /** The review of the whole year: off is off everywhere, just like that of a month. They do not depend on each other. */
  yearReview: setting<boolean>('yearReview', true, v => v !== false),
  /** The newest month, like 2026-12, and year that were seen to the last page. Those never open by themselves again, on no phone. */
  monthSeen: setting<string>('monthReviewSeen', '', v => /^\d{4}-\d\d$/.test(String(v)) ? String(v) : ''),
  yearSeen: setting<number>('yearReviewSeen', 0, v => Number.isInteger(v) ? v : 0),
  notes: setting<number>('noteSuggestions', 5, oneOf(noteCounts, 5)),
  warnAt: setting<number>('warnAt', 80, oneOf(warnChoices, 80)),
  /** The order of the Overview, like "months,trend,-calendar". */
  sections: setting<string>('overviewSections', layoutText(readLayout('')), v => layoutText(readLayout(String(v)))),
}
export type { Section }
settings.speed.subscribe(setPace)
store.warnAt = () => settings.warnAt.value

// MARK: Where you are

export type Screen = 'Home' | 'Overview' | 'Budgets' | 'History'
/** Where the next screen grows out of, in points on the screen. */
export interface Origin { x: number; y: number; width: number; height: number; color: string; radius: number; /** For the message at the top: the middle of its amount. The page comes down out of it, together with the amount. */ amount?: number; /** And how high it is. */ size?: number }
/** A new expense, or an existing one to edit. */
export interface Entry { id: number; categoryID: string; person: string; existing?: Expense; paise?: number; origin?: Origin }

export const screen = signal<Screen>('Home')
export const entry = signal<Entry | undefined>(undefined)
const chosen = `${space}.chosen`
let kept: string | undefined
try { const was = JSON.parse(localStorage.getItem(chosen) ?? '[]'); if (Array.isArray(was) && typeof was[0] === 'string') kept = was[0] } catch { /* Starts as new. */ }
/** The person last chosen at the top right. It only changes when you choose someone, and is still there the next time the app opens.
    Undefined is Me. Only for this phone, so it is not one of the settings that are copied. */
export const person = signal<string | undefined>(kept)
/** Whether "All" is chosen. It only shows what everyone spent: nothing is added or changed there. The app never opens with it, but with the last person. */
export const everyone = signal(false)
effect(() => { const now = person.value; try { if (now) localStorage.setItem(chosen, JSON.stringify([now])); else localStorage.removeItem(chosen) } catch { /* Kept until the app closes. */ } })
/** Goes up when the open tab is tapped again: that page drops its filters. */
export const clears = signal(0)
export const filter = signal<Filter>(newFilter())

let count = 0
export const newKey = () => ++count
/** Whose spending every page shows. Undefined is all people together. */
export const who = () => everyone.value || store.active('people').length < 2 ? undefined : store.usable('people', person.value)
/** Whether the pages show everyone together. */
export const isAll = () => who() === undefined && store.active('people').length > 1
/** The person last chosen, or Me. */
export const someone = () => store.usable('people', person.value)
export function show(id: string | undefined) { everyone.value = id === undefined; if (id !== undefined) person.value = id }
export function firstPerson() { person.value = undefined; everyone.value = false }
/** From "All" nothing is saved. It asks for whom first, goes to that person, and then opens the add page. Without a category it starts with the one they used last. */
export function addFor(categoryID?: string, more: Partial<Entry> = {}) {
  const category = store.category(categoryID), people = store.active('people').flatMap(p => { const start = category ? store.belongs(category, p.id) && category.id : store.quickCategory(p.id); return start ? [{ p, start }] : [] })
  if (!people.length) { tell('Please check', 'There are no categories yet. Add one on Home first.'); return }
  question.value = { title: 'Who is this expense for?', text: 'All only shows everything together. Choose someone to add it.', buttons: [...people.map(({ p, start }) => ({ name: shortened(p.name, 20), run: () => { show(p.id); add(start, p.id, more) } })), { name: 'Cancel' }] }
}
/** Changing an expense from "All" goes to the person it belongs to first. */
export function change(e: Expense, run: () => void) {
  if (!isAll()) { run(); return }
  const name = store.name('people', e.person), category = brief(store.name('categories', e.categoryID))
  question.value = { title: `${money(e.paise)} for ${category}`, text: `${[brief(name), dayTitle(e.date), brief(store.name('payments', e.payment))].join(', ')}${e.note ? `. ${shortened(e.note, 60)}` : ''}`, buttons: [{ name: 'Close' }, { name: `Switch to ${shortened(name, 14)}`, run: () => { show(e.person); run() } }] }
}
export function add(categoryID: string, person: string, more: Partial<Entry> = {}) { calm(300); entry.value = { id: newKey(), categoryID, person, ...more } }
export function edit(e: Expense, origin?: Origin) { change(e, () => add(e.categoryID, e.person, { existing: e, ...(origin ? { origin } : {}) })) }
/** The same expense once more, now. It is saved at once; the message at the top has Edit and Delete. Someone, or a category, that was removed gets nothing new. */
export const canRepeat = (e: Expense) => { const c = store.category(e.categoryID); return !!c && !c.archived && store.belongs(c, e.person) && store.active('people').some(p => p.id === e.person) }
export function repeat(e: Expense) {
  change(e, () => {
    // A quick second tap is not a second expense.
    calm()
    const payment = store.usable('payments', e.payment)
    if (store.save({ id: newID(), paise: e.paise, categoryID: e.categoryID, person: e.person, payment, date: Date.now(), note: e.note }) && !settings.message.value) tell('Added again', `${money(e.paise)} for ${brief(store.name('categories', e.categoryID))}, today.`)
  })
}
/** Opens History with these expenses. */
export function showExpenses(wanted: Filter) { closeLayers(); show(wanted.person); filter.value = wanted; screen.value = 'History' }

// MARK: On top

export interface Layer { id: number; draw: (close: () => void) => VNode; small: boolean; closing: boolean; closed?: (() => void) | undefined; /** Takes the place of one that is closing, so the page behind stays dark. */ instead: boolean }
export const layers = signal<Layer[]>([])
/** Opens a pop-up. It slides up, and a swipe down closes it. */
export function present(draw: Layer['draw'], more: { small?: boolean; closed?: () => void } = {}) {
  panel.value = undefined; calm(200)
  layers.value = [...layers.value, { id: newKey(), draw, small: !!more.small, closing: false, closed: more.closed, instead: layers.value.some(l => l.closing) }]
}
export function closeLayer(id: number) {
  const found = layers.value.find(l => l.id === id)
  if (!found || found.closing) return
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
  panel.value = undefined
  calm()
  layers.value = layers.value.map(l => l.id === id ? { ...l, closing: true } : l)
  setTimeout(() => { layers.value = layers.value.filter(l => l.id !== id); found.closed?.() }, pause(380))
}
export function closeLayers() { for (const l of layers.value) closeLayer(l.id) }

export interface Box { x: number; y: number; width: number; height: number }
/** The one drop-down that is open. */
export interface Panel { id: string; box: Box; width: number; draw: (close: () => void) => ComponentChildren; twice?: (() => void) | undefined; opened: number }
export const panel = signal<Panel | undefined>(undefined)
export const closePanel = () => { if (panel.value) calm(); panel.value = undefined }

export interface Question { title: string; text?: string; buttons: { name: string; red?: boolean; run?: () => void }[] }
export const question = signal<Question | undefined>(undefined)
export const tell = (title: string, text?: string) => { question.value = { title, ...(text ? { text } : {}), buttons: [{ name: 'OK' }] } }
/** Asks before something is deleted or removed. */
export const confirm = (title: string, text: string | undefined, name: string, run: () => void) => { question.value = { title, ...(text ? { text } : {}), buttons: [{ name: 'Cancel' }, { name, red: true, run }] } }
store.problem.subscribe(text => { if (text) { store.problem.value = undefined; tell('Please check', text) } })

// MARK: Taps

/** Two taps on the same thing within this time, in milliseconds, are a double tap. */
export const twice = 450
let calmUntil = 0, lastTap = { x: 0, y: 0 }, calmAt = lastTap
/** After a screen closes, the same spot takes no taps for a short moment. A quick second tap was meant for that screen, not for what is behind it. */
export const calm = (ms = twice) => { calmUntil = performance.now() + ms; calmAt = lastTap }
for (const kind of ['pointerdown', 'click'] as const) addEventListener(kind, e => { const near = Math.hypot(e.clientX - calmAt.x, e.clientY - calmAt.y) < 60; if (kind === 'pointerdown') lastTap = { x: e.clientX, y: e.clientY }; if (performance.now() < calmUntil && near) { e.stopPropagation(); e.preventDefault() } }, true)

export const root = () => document.getElementById('app')!
/** Where something is on the phone, also when the phone is drawn in the middle of a computer's window. */
export function boxOf(el: Element): Box {
  const at = el.getBoundingClientRect(), app = root().getBoundingClientRect(), scale = app.width / root().offsetWidth || 1
  return { x: (at.left - app.left) / scale, y: (at.top - app.top) / scale, width: at.width / scale, height: at.height / scale }
}
/** Asks before an expense is deleted, the same everywhere. */
export const askDelete = (e: Expense, run: () => void) => confirm(`Delete ${money(e.paise)}${e.note ? ` for ${shortened(e.note, 40)}` : ''}?`, undefined, 'Delete', run)
export const originOf = (el: Element, color: string, radius: number): Origin => ({ ...boxOf(el), color, radius })
/** How much of the bottom of the screen the keyboard covers. The page itself stays as high as it is. */
export const covered = signal(0)
/** Whether a keyboard on the screen covers the keypad. A computer has none. */
export const touch = matchMedia('(pointer: coarse)').matches
/** How wide the app is, and how much lower it is than on an iPhone 15 Pro, which every page is drawn for: 0, or less than that. */
export const wide = signal(393), room = signal(0)
/** A width that is right on an iPhone 15 Pro, on this phone: less when it is narrower. */
export const across = (width: number) => width - Math.max(0, 393 - wide.value)
/** Any iPhone or iPad. Only there a page can be put on the Home Screen this way. */
export const iPhone = touch && 'standalone' in navigator
export type { Lists }
