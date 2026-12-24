import { dayOf, daysInMonth, inRange, monthOf, type Range } from './dates.ts'
import type { CategoryTotal, Expense, NoteHint, NoteTotal, Query } from './model.ts'

/** An expense as it is stored, with when it was made and last changed. A sync with a server needs those. */
export interface Row extends Expense { made: number; changed: number }

interface Known { text: string; latest: number; count: number }

const before = (a: { date: number; id: string }, b: { date: number; id: string }) => a.date !== b.date ? a.date < b.date : a.id < b.id
const order = (a: Row, b: Row) => a.date - b.date || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Every expense, in memory and sorted by time, so a month is found without looking at the other years.
 * This is what makes each page quick: nothing on screen ever waits for the storage.
 */
export class Table {
  private rows: Row[] = []
  private byID = new Map<string, Row>()

  fill(rows: Row[]) { this.rows = rows.sort(order); this.byID = new Map(rows.map(r => [r.id, r])) }
  get all(): readonly Row[] { return this.rows }
  get size() { return this.rows.length }
  get(id: string) { return this.byID.get(id) }
  get first(): number | undefined { return this.rows[0]?.date }

  /** The place of the first row that is not before this one. */
  private place(at: { date: number; id: string }) {
    let low = 0, high = this.rows.length
    while (low < high) { const mid = low + high >> 1; if (before(this.rows[mid]!, at)) low = mid + 1; else high = mid }
    return low
  }
  put(row: Row) { this.remove(row.id); this.rows.splice(this.place(row), 0, row); this.byID.set(row.id, row) }
  remove(id: string) {
    const old = this.byID.get(id)
    if (old) { this.rows.splice(this.place(old), 1); this.byID.delete(id) }
  }

  private span(range?: Range): [number, number] {
    return range ? [this.place({ date: range.from, id: '' }), this.place({ date: range.to, id: '' })] : [0, this.rows.length]
  }
  /** Oldest first. */
  each(q: Query, run: (row: Row) => void) {
    const [from, to] = this.span(q.range), fits = matcher(q)
    for (let i = from; i < to; i++) { const row = this.rows[i]!; if (fits(row)) run(row) }
  }

  summary(q: Query) { let paise = 0, count = 0; this.each(q, r => { paise += r.paise; count++ }); return { paise, count } }

  /** Biggest first. */
  totals(q: Query): CategoryTotal[] {
    const found = new Map<string, { paise: number; count: number }>()
    let all = 0
    this.each(q, r => {
      const t = found.get(r.categoryID)
      if (t) { t.paise += r.paise; t.count++ } else found.set(r.categoryID, { paise: r.paise, count: 1 })
      all += r.paise
    })
    return [...found].map(([id, t]) => ({ id, ...t, share: t.paise / Math.max(all, 1) })).sort((a, b) => b.paise - a.paise || (a.id < b.id ? -1 : 1))
  }

  /** Newest first, starting after the last one you have. */
  page(q: Query, after: Expense | undefined, limit: number): Row[] {
    const [from, to] = this.span(q.range), fits = matcher(q), found: Row[] = []
    for (let i = (after ? Math.min(this.place(after), to) : to) - 1; i >= from && found.length < limit; i--) if (fits(this.rows[i]!)) found.push(this.rows[i]!)
    return found
  }
  biggest(q: Query): Row | undefined { let top: Row | undefined; this.each(q, r => { if (!top || r.paise >= top.paise) top = r }); return top }

  /** Spending on each day of a month, or in each month of a year. */
  bars(q: Query, range: Range, by: 'day' | 'month') {
    const bars = Array<number>(by === 'day' ? daysInMonth(range.from) : 12).fill(0)
    this.each({ ...q, range }, by === 'day' ? r => { bars[dayOf(r.date) - 1]! += r.paise } : r => { bars[monthOf(r.date)]! += r.paise })
    return bars
  }
  /** The sum for each of these ranges, which follow each other in time. One walk through the rows. */
  sums(q: Query, ranges: Range[]) {
    const sums = Array<number>(ranges.length).fill(0)
    if (!ranges.length) return sums
    let i = 0
    this.each({ ...q, range: { from: ranges[0]!.from, to: ranges.at(-1)!.to } }, r => {
      while (r.date >= ranges[i]!.to) i++
      if (inRange(ranges[i]!, r.date)) sums[i]! += r.paise
    })
    return sums
  }

  lastCategory(person: string) { for (let i = this.rows.length - 1; i >= 0; i--) if (this.rows[i]!.person === person) return this.rows[i]!.categoryID; return undefined }
  uses(field: 'categoryID' | 'person' | 'payment', id: string) { return this.rows.some(r => r[field] === id) }

  /** Every different note, with how often each category used it. Kept until something changes. */
  private known: Map<string, Known & { from: string; by: Map<string, Known> }> | undefined
  forget() { this.known = undefined }
  private notesKnown() {
    if (this.known) return this.known
    this.known = new Map()
    for (const r of this.rows) if (r.note) {
      const key = r.note.toLowerCase(), n = this.known.get(key)
      const one = { text: r.note, latest: r.date, count: 1 }
      if (!n) { this.known.set(key, { ...one, from: r.categoryID, by: new Map([[r.categoryID, one]]) }); continue }
      const own = n.by.get(r.categoryID)
      Object.assign(n, one, { count: n.count + 1, from: r.categoryID })
      n.by.set(r.categoryID, { ...one, count: (own?.count ?? 0) + 1 })
    }
    return this.known
  }
  /**
   * Notes you wrote before. With no text, the ones this category uses most. While typing, this category's
   * still come first, then those of others. In each, a note that starts with what you typed is above one
   * that only has it somewhere, then the most used.
   */
  notes(category: string, typed: string, limit: number): NoteHint[] {
    const word = typed.toLowerCase()
    return [...this.notesKnown()].flatMap(([key, n]) => {
      const mine = n.by.get(category), shown = word ? n : mine
      return shown && (!word || key.includes(word)) ? [{ text: shown.text, latest: shown.latest, count: shown.count, from: n.from, own: mine?.count ?? 0, starts: key.startsWith(word) }] : []
    }).sort((a, b) => Number(b.own > 0) - Number(a.own > 0) || Number(b.starts) - Number(a.starts) || b.own - a.own || b.count - a.count || b.latest - a.latest)
      .slice(0, limit).map(n => n.own ? { text: n.text } : { text: n.text, other: n.from })
  }
  noteTotals(q: Query, limit: number): NoteTotal[] {
    const found = new Map<string, NoteTotal>()
    this.each(q, r => {
      if (!r.note) return
      const key = r.note.toLowerCase(), n = found.get(key)
      if (n) { n.paise += r.paise; n.note = r.note; n.categoryID = r.categoryID } else found.set(key, { note: r.note, categoryID: r.categoryID, paise: r.paise })
    })
    return [...found.values()].sort((a, b) => b.paise - a.paise || (a.note < b.note ? -1 : 1)).slice(0, limit)
  }
}

function matcher(q: Query) {
  const word = q.text?.trim().toLowerCase() ?? '', { person, categoryID, payment, wholeNote } = q
  return (r: Row) => (person === undefined || r.person === person) && (categoryID === undefined || r.categoryID === categoryID)
    && (payment === undefined || r.payment === payment) && (!word || (wholeNote ? r.note.toLowerCase() === word : r.note.toLowerCase().includes(word)))
}
