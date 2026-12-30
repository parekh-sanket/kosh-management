// Every time is a whole number of milliseconds since 1970. Days and months follow the clock of the phone.

/** From `from` up to, but not including, `to`. */
export interface Range { from: number; to: number }

const DAY = 86_400_000
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const short = (name: string) => name.slice(0, 3)

/** 0 is Sunday. Weeks start on the day that is usual where the phone is set to. */
export const firstWeekday: number = (() => {
  try {
    // English set to British would say Monday, but calendars in India start on Sunday.
    if (/Calcutta|Kolkata/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)) return 0
    const here = new Intl.Locale(typeof navigator === 'undefined' ? 'en-IN' : navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } }
    return (here.getWeekInfo?.().firstDay ?? 7) % 7
  } catch { return 0 }
})()

export const inRange = (r: Range, at: number) => at >= r.from && at < r.to
export const year = (at: number) => new Date(at).getFullYear()
/** 0 is January. */
export const monthOf = (at: number) => new Date(at).getMonth()
/** From 1. */
export const dayOf = (at: number) => new Date(at).getDate()
export const weekdayOf = (at: number) => new Date(at).getDay()

export function startOfDay(at: number) { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() }
export function addDays(at: number, days: number) { const d = new Date(at); d.setDate(d.getDate() + days); return d.getTime() }

/** The 31st becomes the last day of a shorter month. */
export function addMonths(at: number, months: number) {
  const d = new Date(at), day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  d.setDate(Math.min(day, daysInMonth(d.getTime())))
  return d.getTime()
}
export function daysInMonth(at: number) { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() }

/** Whole days from one day to another, also when the clock changed in between. */
export const daysBetween = (from: number, to: number) => Math.round((startOfDay(to) - startOfDay(from)) / DAY)
export function monthsBetween(from: number, to: number) { const a = new Date(from), b = new Date(to); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() }

export function dayRange(at: number): Range { const from = startOfDay(at); return { from, to: addDays(from, 1) } }
/** Fixed blocks of the calendar: 1 is a month, 2 is Jan and Feb, 6 is Jan to June, 12 is a year. */
export function monthRange(at: number, months = 1): Range {
  const d = new Date(at), month = Math.floor(d.getMonth() / months) * months
  return { from: new Date(d.getFullYear(), month, 1).getTime(), to: new Date(d.getFullYear(), month + months, 1).getTime() }
}
export const yearRange = (at: number) => monthRange(at, 12)
export function weekRange(at: number): Range { const today = startOfDay(at), from = addDays(today, -((weekdayOf(today) - firstWeekday + 7) % 7)); return { from, to: addDays(from, 7) } }

/** The 1st, the 22nd, the 13th. */
export const dayName = (n: number) => `the ${n}${n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

export const sameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b)
export const sameMonth = (a: number, b: number) => monthsBetween(a, b) === 0
export const sameYear = (a: number, b: number) => year(a) === year(b)

/** `at` on another day, at the same time but never in the future. */
export function movedTo(at: number, day: number, now = Date.now()) {
  const time = new Date(at), to = new Date(day)
  to.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), 0)
  return Math.min(to.getTime(), now)
}

// MARK: In words

const isToday = (at: number) => sameDay(at, Date.now())
const isYesterday = (at: number) => sameDay(at, addDays(Date.now(), -1))
const thisYear = (at: number) => sameYear(at, Date.now())

/** 24 Dec, or 24 December. */
export const dayMonth = (at: number, wide = false) => `${dayOf(at)} ${wide ? MONTHS[monthOf(at)] : short(MONTHS[monthOf(at)]!)}`
/** Today, Yesterday, or Mon, 21 Dec. The year is added when it is not this one. */
export const dayTitle = (at: number) => isToday(at) ? 'Today' : isYesterday(at) ? 'Yesterday' : `${short(WEEKDAYS[weekdayOf(at)]!)}, ${dayMonth(at)}${thisYear(at) ? '' : ` ${year(at)}`}`
/** The same, short enough for a button: Today, 15 Dec, 15 Dec 25. */
export const shortDayTitle = (at: number) => isToday(at) ? 'Today' : isYesterday(at) ? 'Yesterday' : dayMonth(at) + (thisYear(at) ? '' : ` ${String(year(at)).slice(2)}`)
export const wideMonth = (at: number) => MONTHS[monthOf(at)]!
export const monthYear = (at: number) => `${wideMonth(at)} ${year(at)}`
/** November, or November 2025 for another year. */
export const monthName = (at: number) => thisYear(at) ? wideMonth(at) : monthYear(at)
/** Nov, or Nov 25. */
export const shortMonthName = (at: number) => short(wideMonth(at)) + (thisYear(at) ? '' : ` ${String(year(at)).slice(2)}`)
