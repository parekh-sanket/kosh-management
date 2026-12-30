import type { Range } from './dates.ts'
import { iconWords, search } from './icons.ts'

/** A person or a way to pay. */
export interface Choice { id: string; name: string; archived: boolean; icon?: string }
export interface Category {
  id: string; name: string; icon: string
  /** Hidden from the choices, kept so old expenses still have a name. */
  archived: boolean
  color?: number
  /** Who it is for. Empty means everyone. */
  people: string[]
}
export interface Expense { id: string; paise: number; categoryID: string; person: string; payment: string; date: number; note: string }
/** Months that count together. 0: its own dates, once. */
export type Period = 0 | 1 | 2 | 6 | 12
export interface Budget {
  id: string; period: Period; person?: string; categoryID?: string
  /** The amount, or the newest one when it changed. */
  paise: number
  /** Which amount from which month on (see plan.ts). Without it, it was always this one. */
  amounts?: { from: number; paise: number }[]
  /** For one month long: the day it starts again, from 2 to 31. In a shorter month the last day. Without it, the 1st. */
  day?: number
  /** The first and last day of its own dates, like 20261225. */
  first?: number; last?: number
}

/** The short lists. Expenses are kept apart, because there can be very many. */
export interface Lists {
  people: Choice[]; payments: Choice[]; categories: Category[]
  /** The order of categories for each person who changed it. */
  orders: Record<string, string[]>
  budgets: Budget[]
}
export type Item = Choice | Category
export type ListName = 'people' | 'payments' | 'categories'
export const nouns: Record<ListName, string> = { people: 'person', payments: 'way to pay', categories: 'category' }

export const newID = () => crypto.randomUUID().toUpperCase()

// MARK: Categories

/** What a new one shows until an icon is picked. */
export const newIcon = 'sparkles'
export const grey = 0xD8DAE0
const iconColors: Record<string, number> = {
  'fork.knife': 0xFFC2A0, basket: 0xA6EBC3, tram: 0xA9CFFF, fuelpump: 0xFFDF8C, 'doc.text': 0xC5B4FF, bag: 0xFFB0D2,
  'cross.case': 0xFFA9A6, house: 0x9EE4E2, ticket: 0xE6BBFB, 'square.grid.2x2': 0xD8DAE0,
}
export const palette = [0xFFC2A0, 0xFFDF8C, 0xA6EBC3, 0x9EE4E2, 0xA9CFFF, 0xC5B4FF, 0xE6BBFB, 0xFFB0D2, 0xFFA9A6, 0xD8DAE0]
export const hexOf = (c: Category | undefined) => c ? c.color ?? (Object.hasOwn(iconColors, c.icon) ? iconColors[c.icon]! : grey) : grey
/** The same ids on every phone, so two phones that start together do not get everything twice. */
export const defaultCategories = (): Category[] => ([
  ['Food', 'fork.knife'], ['Groceries', 'basket'], ['Travel', 'tram'], ['Fuel', 'fuelpump'], ['Bills', 'doc.text'],
  ['Shopping', 'bag'], ['Health', 'cross.case'], ['Household', 'house'], ['Fun', 'ticket'], ['Other', 'square.grid.2x2'],
] as const).map(([name, icon], i) => ({ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, name, icon, archived: false, people: [] }))

// MARK: People and ways to pay

/** The first person: always there, and who it is about when nobody was chosen. */
export const meID = 'me'
export const defaultPeople = (): Choice[] => [{ id: 'me', name: 'Me', archived: false }, { id: 'home', name: 'Home', archived: false }, { id: 'wife', name: 'Wife', archived: false }]
export const defaultPayments = (): Choice[] => [{ id: 'upi', name: 'UPI', archived: false }, { id: 'cash', name: 'Cash', archived: false }]
export const freshLists = (): Lists => ({ people: defaultPeople(), payments: defaultPayments(), categories: defaultCategories(), orders: {}, budgets: [] })

export const peopleIcons = 'person woman child baby family grandfather grandmother couple house heart briefcase graduationcap dog cat star'.split(' ')
export const paymentIcons = 'indianrupeesign banknote creditcard phone building.columns doc.text gift bag tag key'.split(' ')
const known = (all: [string, string][]) => all.map(([icon, words]) => ({ icon, words: new Set(iconWords(words)) }))
const peopleWords = known([
  ['grandmother', 'grandmother grandma granny nani dadi baa ba'], ['grandfather', 'grandfather grandpa nana dada dadaji nanaji'],
  ['woman', 'wife mother mom mummy mumma maa sister didi bhabhi aunty aunt girlfriend daughter'],
  ['baby', 'baby newborn'], ['child', 'son child children kid beta beti'], ['couple', 'couple us both'],
  ['family', 'family parents everyone all'], ['house', 'home house ghar household flat'],
  ['briefcase', 'office work business shop company'], ['dog', 'dog pet'], ['cat', 'cat'],
])
const paymentWords = known([
  ['banknote', 'cash'], ['creditcard', 'card credit debit'], ['indianrupeesign', 'upi gpay phonepe paytm bhim'],
  ['building.columns', 'bank netbanking neft imps cheque'], ['phone', 'wallet amazon mobile'],
])
/** The icon to show: the picked one, or one that fits the name. */
export function choiceIcon(c: Choice, payment: boolean) {
  if (c.icon) return c.icon
  const words = iconWords(c.name)
  return (payment ? paymentWords : peopleWords).find(k => words.some(w => k.words.has(w)))?.icon ?? (payment ? 'creditcard' : 'person')
}
export const suggestedIcons = (name: string) => search(name).slice(0, 6)

// MARK: Budgets

export const periods: Period[] = [1, 2, 6, 12, 0]
export const periodTitle: Record<Period, string> = { 0: 'Own dates', 1: 'Monthly', 2: '2 months', 6: '6 months', 12: 'Yearly' }
export const periodLimit: Record<Period, string> = { 0: 'on these dates', 1: 'a month', 2: 'every 2 months', 6: 'every 6 months', 12: 'a year' }

// MARK: Looking for expenses

export interface Query {
  range?: Range; person?: string; categoryID?: string; payment?: string
  /** Matches notes. */
  text?: string
  /** The note must be exactly the text, not only have it somewhere. */
  wholeNote?: boolean
}
export interface CategoryTotal { id: string; paise: number; count: number; share: number }
/** A note to use again. `other` is the category it comes from, when that is not the one you are adding to. */
export interface NoteHint { text: string; other?: string }
export interface NoteTotal { note: string; categoryID: string; paise: number }

/** The most letters for a new name or note. Longer ones, from before or from a backup, stay as they are. */
export const nameLimit = 24, noteLimit = 120
/** A name inside a sentence or a question, where three dots at the end of a line cannot help. */
export const brief = (name: string) => shortened(name, nameLimit)
/** "Dinner with everyone from…": at most this many letters, ending after a whole word when one is near. */
export function shortened(text: string, most: number) {
  const all = [...text]
  if (all.length <= most) return text
  let cut = all.slice(0, most)
  const space = cut.lastIndexOf(' ')
  if (all[most] !== ' ' && space >= 0 && most - space <= 6) cut = cut.slice(0, space)
  while (cut.length && /[\s\p{P}]/u.test(cut.at(-1)!)) cut.pop()
  return (cut.length ? cut : all.slice(0, most)).join('') + '…'
}
/** Me, Home and Wife. */
export const listed = (names: string[]) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
