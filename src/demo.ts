import { addDays, addMonths, dayOf, startOfDay } from './core/dates.ts'
import type { Saved } from './core/disk.ts'
import { defaultCategories, defaultPayments, defaultPeople, newID, type Budget, type Category } from './core/model.ts'
import type { Row } from './core/table.ts'

/** Made-up data for trying the app: 6 months or more, 5 to 9 entries every day. Always the same numbers for the same day. */
export function demoData(months: number, now = Date.now()): Saved {
  let seed = 2026
  const dice = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const whole = (from: number, to: number) => from + Math.floor(dice() * (to - from + 1)), one = <T>(all: T[]) => all[whole(0, all.length - 1)]!
  // Who each category is for. The ones not listed are for everyone.
  const owners: Record<string, string[]> = { Groceries: ['home', 'wife'], Fuel: ['me', 'home'], Bills: ['home'], Shopping: ['me', 'wife'], Household: ['home'], Rent: ['home'], Education: ['me'], Gifts: ['me', 'wife'], 'Personal transfer': ['wife'], Salon: ['wife'], Temple: ['grandmother'] }
  const more = ([['Rent', 'key', 0xC5B4FF], ['Recharge', 'phone', 0xA9CFFF], ['Education', 'graduationcap', 0xFFDF8C], ['Gifts', 'gift', 0xFFB0D2], ['Personal transfer', 'banknote', 0xE6BBFB], ['Salon', 'scissors', 0xFFB0D2], ['Temple', 'hands.sparkles', 0xFFDF8C]] as const).map(([name, icon, color]): Category => ({ id: newID(), name, icon, color, archived: false, people: [] }))
  const categories = [...defaultCategories(), ...more].map(c => ({ ...c, people: owners[c.name] ?? [] })), id = (name: string) => categories.find(c => c.name === name)!.id
  const kinds: [string, number, number, number, string[]][] = [
    ['Food', 30, 20, 450, ['Chai', 'Lunch at office', 'Swiggy', 'Dinner outside', 'Vada pav', 'Juice']], ['Groceries', 20, 40, 900, ['Milk', 'Vegetables', 'Blinkit', 'Fruits', 'Atta and rice']], ['Travel', 18, 20, 350, ['Auto to office', 'Metro card', 'Uber', 'Parking']],
    ['Fuel', 5, 200, 2000, ['Petrol', 'CNG']], ['Bills', 3, 300, 2500, ['Electricity', 'Gas cylinder', 'Water bill']], ['Shopping', 6, 250, 4000, ['Amazon', 'Shoes', 'Myntra', 'Flipkart']], ['Health', 4, 80, 1500, ['Medicine', 'Doctor', 'Gym']],
    ['Household', 5, 60, 1200, ['Maid', 'Repair', 'Kitchen items']], ['Fun', 5, 100, 1200, ['Movie', 'Cricket turf', 'Netflix']], ['Other', 3, 20, 500, []], ['Recharge', 2, 199, 899, ['Jio', 'Airtel', 'Wifi']], ['Education', 2, 150, 2500, ['Books', 'Online course']],
    ['Gifts', 2, 200, 2500, ['Birthday gift', 'Wedding']], ['Personal transfer', 3, 500, 3000, ['Pocket money', 'Sent on UPI']], ['Salon', 2, 150, 1800, ['Haircut', 'Facial']],
  ]
  const old: typeof kinds = [['Health', 2, 120, 900, ['Medicine', 'Doctor', 'BP check']], ['Temple', 1, 21, 501, ['Flowers', 'Prasad', 'Donation']], ['Food', 1, 30, 250, ['Fruits', 'Sweets', 'Milk']], ['Travel', 1, 40, 200, ['Auto to temple', 'Auto to doctor']], ['Recharge', 1, 199, 299, ['Jio']]]
  const bagOf = (all: typeof kinds) => all.flatMap(k => Array<typeof k>(k[1]).fill(k)), bag = bagOf(kinds), hers = bagOf(old), people = ['me', 'me', 'me', 'me', 'home', 'home', 'home', 'wife', 'wife', 'wife'], payments = ['upi', 'upi', 'upi', 'upi', 'upi', 'upi', 'upi', 'cash', 'cash', 'card'], rows: Row[] = []
  let count = 0
  for (let day = startOfDay(addMonths(now, -months)); day <= now; day = addDays(day, 1)) {
    // Between 7 in the morning and 11 at night, and never later than now.
    const from = day + 7 * 3_600_000, to = Math.min(day + 23 * 3_600_000, now), [a, b] = from < to ? [from, to] : [day, now]
    const add = (category: string, rupees: number, person: string, payment: string, note: string) => rows.push({ id: newID(), paise: rupees * 100, categoryID: id(category), person, payment, date: whole(a!, b!), note, made: now, changed: now })
    if (dayOf(day) === 1) add('Rent', 18_000, 'home', 'upi', 'House rent')
    for (let n = whole(5, 9); n > 0; n--) {
      const [name, , least, most, notes] = one(bag)
      // Small amounts are more common than big ones.
      add(name, least + Math.floor((most - least) * dice() ** 2.2), one(people.filter(p => owners[name]?.includes(p) ?? true)), one(payments), notes.length && dice() < .7 ? one(notes) : '')
    }
    if (count++ % 2 === 0) { const [name, , least, most, notes] = one(hers); add(name, whole(least, most), 'grandmother', dice() < .3 ? 'upi' : 'cash', one(notes)) }
  }
  const budget = (rupees: number, more: Partial<Budget> = {}): Budget => ({ id: newID(), paise: rupees * 100, period: 1, ...more }), mine = (name: string, rupees: number) => budget(rupees, { person: 'me', categoryID: id(name) })
  return {
    lists: {
      people: [...defaultPeople(), { id: 'grandmother', name: 'Grandmother', archived: false }], payments: [...defaultPayments(), { id: 'card', name: 'Credit card', archived: false }], categories, orders: {},
      budgets: [budget(95_000), budget(10_000, { categoryID: id('Groceries') }), budget(25_000, { person: 'me' }), budget(40_000, { person: 'home' }), budget(15_000, { person: 'wife' }), budget(50_000, { period: 6, categoryID: id('Shopping') }), mine('Food', 5_000), mine('Shopping', 4_000), mine('Travel', 3_000), mine('Fuel', 2_500), budget(6_000, { person: 'grandmother' })],
    }, times: {}, deletions: [], rows: rows.sort((x, y) => x.date - y.date),
  }
}
