import type { Lists } from './model.ts'
import type { Row } from './table.ts'

// Everything is kept in one database on the phone. Expenses are stored a month at a time: years of them
// open in a moment, and saving one only writes that month.

export interface Deletion { kind: string; id: string; deletedAt: number; createdAt: number }
/** For each list and id: when it was made and last changed. */
export type Times = Record<string, Record<string, [number, number]>>
export interface Saved { lists: Lists; times: Times; deletions: Deletion[]; rows: Row[] }
/** One change. It is stored completely or not at all. */
export interface Change {
  lists?: { lists: Lists; times: Times }
  put?: Row
  /** What was there before: a row that was deleted, or one that moved to another month. */
  drop?: Row
  /** Many rows at once, which came from the copy online. */
  puts?: Row[]
  drops?: Row[]
  gone?: Deletion[]
  back?: string[]
}
export interface Disk {
  load(): Promise<Saved | undefined>
  save(change: Change): Promise<void>
  replace(all: Saved): Promise<void>
  backUp(day: string): Promise<void>
  log(line: string): void
  readLog(): Promise<string>
  /** Removes what the log says about the days before this one. */
  trimLog(day: string): Promise<void>
}

/** By UTC, so it stays the same wherever the phone goes. */
const monthKey = (at: number) => new Date(at).toISOString().slice(0, 7)
const byMonth = (rows: Row[]) => { const months = new Map<string, Row[]>(); for (const r of rows) { const key = monthKey(r.date), m = months.get(key); if (m) m.push(r); else months.set(key, [r]) } return months }

const done = <T>(request: IDBRequest<T>) => new Promise<T>((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error) })
const finished = (tx: IDBTransaction) => new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error ?? new Error('Not stored')) })

export const kept = 7
/** How long to wait for the phone before trying again, in milliseconds. Writing everything at once may take longer. */
const patience = { read: 1_200, write: 6_000, all: 60_000 }
class Silent extends Error { constructor() { super('Your iPhone does not answer. Close the app and open it again.') } }
/** The answer, or `Silent` when it takes too long. */
export function within<T>(ms: number, work: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([work, new Promise<never>((_, no) => { timer = setTimeout(() => no(new Silent()), ms) })]).finally(() => clearTimeout(timer))
}
/** The log can have 5 megabytes. Only when it is full the oldest lines make way, so that it can never take the room of the expenses. */
export const logLimit = 10_000, lineLimit = 500

export class PhoneDisk implements Disk {
  private opening: Promise<IDBDatabase> | undefined
  private readonly name: string
  constructor(name = 'expenses') { this.name = name }

  /** Opened again when the phone closed it while the app was in the background. */
  private db() {
    if (this.opening) return this.opening
    const opening = new Promise<IDBDatabase>((ok, no) => {
      const request = indexedDB.open(this.name, 1)
      request.onupgradeneeded = () => {
        for (const store of ['lists', 'months', 'backups']) request.result.createObjectStore(store)
        request.result.createObjectStore('deletions', { keyPath: 'id' })
        request.result.createObjectStore('log', { autoIncrement: true })
      }
      request.onerror = () => no(request.error)
      request.onsuccess = () => {
        const db = request.result
        db.onclose = () => this.leave(opening)
        db.onversionchange = () => { db.close(); this.leave(opening) }
        ok(db)
      }
    }).catch(error => { this.leave(opening); throw error })
    return this.opening = opening
  }
  /** Never uses this connection again. A newer one stays. */
  private leave(opening: Promise<IDBDatabase>) { if (this.opening === opening) this.opening = undefined }
  private async change(stores: string[], work: (tx: IDBTransaction) => void, limit = patience.write) {
    for (let attempt = 0; ; attempt++) {
      const opening = this.db()
      let tx: IDBTransaction | undefined
      try {
        const all = async () => {
          const now = (await opening).transaction(stores, 'readwrite', { durability: 'strict' }), end = finished(now)
          tx = now
          // All of it or nothing: a mistake halfway takes back what was already written.
          try { work(now) } catch (error) { end.catch(() => {}); now.abort(); throw error }
          return end
        }
        return await within(limit, all())
      } catch (error) {
        // An iPhone that does not answer: what was under way is taken back first, so it can never be written later after all.
        if (error instanceof Silent) { this.leave(opening); try { tx?.abort() } catch { /* It was just finished. Writing it again changes nothing. */ } }
        // A connection the phone had closed: once more with a new one.
        else if (!(error instanceof DOMException) || error.name === 'QuotaExceededError') throw error
        if (attempt) throw error
        this.leave(opening)
      }
    }
  }

  async load(): Promise<Saved | undefined> {
    // Now and then an iPhone does not answer the first time. Then it is asked again, and the first answer counts, with the connection it came from.
    const first = this.ask(), old = this.opening
    let found = await within(patience.read, first).catch(error => { if (error instanceof Silent) return undefined; throw error })
    if (!found) {
      if (old) this.leave(old)
      found = await Promise.any([first, this.ask()]).catch((e: AggregateError) => { throw e.errors[0] })
    }
    this.opening = found.opening
    return found.saved ?? this.newestCopy()
  }
  /** Reads everything and changes nothing. Also when the phone had closed the connection while the app was away. */
  private async ask() {
    const opening = this.db()
    try { return { opening, saved: await this.read(await opening) } } catch { this.leave(opening); const again = this.db(); return { opening: again, saved: await this.read(await again) } }
  }
  private async read(db: IDBDatabase): Promise<Saved | undefined> {
    const tx = db.transaction(['lists', 'months', 'deletions'])
    const [lists, months, deletions] = await Promise.all([done(tx.objectStore('lists').get('now')), done(tx.objectStore('months').getAll()), done(tx.objectStore('deletions').getAll())])
    return lists && { ...lists, rows: (months as Row[][]).flat(), deletions }
  }
  /** Nothing here although there are daily copies: the main data got lost. The newest copy is better than starting over. */
  private async newestCopy(): Promise<Saved | undefined> {
    const copies = (await this.db()).transaction('backups').objectStore('backups'), days = (await done(copies.getAllKeys())).sort()
    if (!days.length) return undefined
    const copy = await done((await this.db()).transaction('backups').objectStore('backups').get(days.at(-1)!)) as { lists: { lists: Lists; times: Times }; months: Row[][]; deletions: Deletion[] }
    const saved = { ...copy.lists, rows: copy.months.flat(), deletions: copy.deletions }
    await this.replace(saved)
    return saved
  }

  save(change: Change) {
    return this.change(['lists', 'months', 'deletions'], tx => {
      if (change.lists) tx.objectStore('lists').put(change.lists, 'now')
      const months = tx.objectStore('months')
      // Read and written in one go, so another open window of the app never loses anything.
      const edit = (key: string, work: (rows: Row[]) => Row[]) => { months.get(key).onsuccess = e => { months.put(work((e.target as IDBRequest<Row[]>).result ?? []), key) } }
      const { put, drop } = change
      if (drop && (!put || monthKey(drop.date) !== monthKey(put.date))) edit(monthKey(drop.date), rows => rows.filter(r => r.id !== drop.id))
      if (put) edit(monthKey(put.date), rows => [...rows.filter(r => r.id !== put.id), put])
      const { puts = [], drops = [] } = change, out = new Set([...puts, ...drops].map(r => r.id)), into = byMonth(puts)
      for (const key of new Set([...into.keys(), ...drops.map(r => monthKey(r.date))])) edit(key, rows => [...rows.filter(r => !out.has(r.id)), ...into.get(key) ?? []])
      for (const d of change.gone ?? []) tx.objectStore('deletions').put(d)
      for (const id of change.back ?? []) tx.objectStore('deletions').delete(id)
    })
  }

  replace(all: Saved) {
    return this.change(['lists', 'months', 'deletions'], tx => {
      for (const store of ['months', 'deletions']) tx.objectStore(store).clear()
      tx.objectStore('lists').put({ lists: all.lists, times: all.times }, 'now')
      for (const [key, rows] of byMonth(all.rows)) tx.objectStore('months').put(rows, key)
      for (const d of all.deletions) tx.objectStore('deletions').put(d)
    }, patience.all)
  }

  /** One complete copy a day, for the last days the app was used. */
  backUp(day: string) {
    return this.change(['lists', 'months', 'deletions', 'backups'], tx => {
      const copy: Record<string, unknown> = {}, lists = tx.objectStore('lists').get('now'), months = tx.objectStore('months').getAll(), deletions = tx.objectStore('deletions').getAll()
      lists.onsuccess = () => { copy.lists = lists.result }
      months.onsuccess = () => { copy.months = months.result }
      deletions.onsuccess = () => {
        // An empty copy is never worth keeping instead of a good one.
        if (!copy.lists) return
        copy.deletions = deletions.result
        const backups = tx.objectStore('backups')
        backups.put(copy, day)
        const days = backups.getAllKeys()
        days.onsuccess = () => { for (const old of days.result.sort().slice(0, -kept)) backups.delete(old) }
      }
    }, patience.all)
  }

  /** A diary of every change. If it cannot be written, the app goes on without it. */
  log(line: string) {
    this.change(['log'], tx => {
      const log = tx.objectStore('log')
      log.add(line.slice(0, lineLimit)).onsuccess = e => { const last = (e.target as IDBRequest<number>).result; if (last % 200 === 0 && last > logLimit) log.delete(IDBKeyRange.upperBound(last - logLimit)) }
    }).catch(() => {})
  }
  async trimLog(day: string) {
    await this.change(['log'], tx => {
      // From the oldest on, up to the first line that stays.
      const log = tx.objectStore('log'), all = log.openCursor()
      all.onsuccess = () => { const at = all.result; if (at && String(at.value).slice(0, 10) < day) { at.delete(); at.continue() } }
    }, patience.all)
  }
  async readLog() { return (await done((await this.db()).transaction('log').objectStore('log').getAll())).map(l => l + '\n').join('') }
}

/** Keeps everything in memory only. For the tests. */
export class MemoryDisk implements Disk {
  saved: Saved | undefined
  lines: string[] = []
  copies: string[] = []
  /** Set to make the next changes fail. */
  broken = false
  async load() { return this.saved && structuredClone(this.saved) }
  async save(c: Change) {
    if (this.broken) throw new Error('The phone is full')
    const s = structuredClone(this.saved!)
    if (c.lists) Object.assign(s, structuredClone(c.lists))
    s.rows = s.rows.filter(r => r.id !== c.drop?.id && r.id !== c.put?.id)
    if (c.put) s.rows.push({ ...c.put })
    const out = new Set([...c.puts ?? [], ...c.drops ?? []].map(r => r.id))
    s.rows = [...s.rows.filter(r => !out.has(r.id)), ...structuredClone(c.puts ?? [])]
    s.deletions = [...s.deletions.filter(d => !c.back?.includes(d.id) && !c.gone?.some(g => g.id === d.id)), ...c.gone ?? []]
    this.saved = s
  }
  async replace(all: Saved) { if (this.broken) throw new Error('The phone is full'); this.saved = structuredClone(all) }
  async backUp(day: string) { this.copies = [...new Set([...this.copies, day])].slice(-kept) }
  log(line: string) { this.lines.push(line) }
  async readLog() { return this.lines.join('\n') }
  async trimLog(day: string) { const first = this.lines.findIndex(l => l.slice(0, 10) >= day); this.lines = first < 0 ? [] : this.lines.slice(first) }
}
