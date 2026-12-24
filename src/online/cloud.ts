import type { Cloud, Cursor, Doc } from '../core/sync.ts'

/** `code` is what Google calls it, like RESOURCE_EXHAUSTED when today's free amount is used up. */
export class CloudError extends Error { readonly code: string; constructor(code: string, message: string) { super(message); this.code = code } }

interface Fields { kind?: { stringValue: string }; data?: { stringValue: string }; version: { integerValue: string }; gone: { booleanValue: boolean }; made: { integerValue: string }; at: { timestampValue: string } }
interface Document { name: string; fields: Fields }

/** Firestore, by its plain web address. Its own library is ten times bigger than the few things needed here. */
export class FirestoreCloud implements Cloud {
  private readonly root: string
  private readonly server: string
  private readonly token: (fresh?: boolean) => Promise<string>
  constructor(project: string, uid: string, token: (fresh?: boolean) => Promise<string>, server = 'https://firestore.googleapis.com') {
    this.root = `projects/${project}/databases/(default)/documents/users/${uid}`; this.server = server; this.token = token
  }
  private async ask<T>(path: string, body?: unknown, fresh = false): Promise<T> {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30_000)
    try {
      const token = await this.token(fresh), answer = await fetch(`${this.server}/v1/${path}`, { method: body ? 'POST' : 'GET', signal: stop.signal, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }).catch(e => { throw new CloudError('network', String(e)) })
      // Not from Google at all: a Wi-Fi that wants you to sign in first.
      const found = await answer.json().catch(e => { throw new CloudError('network', String(e)) })
      if (answer.status === 401 && !fresh) return await this.ask<T>(path, body, true)
      if (!answer.ok) { const error = (Array.isArray(found) ? found[0] : found)?.error; throw new CloudError(error?.status ?? String(answer.status), error?.message ?? answer.statusText) }
      return found as T
    } finally { clearTimeout(timer) }
  }
  private read({ name, fields: f }: Document): Doc {
    return { key: name.slice(name.lastIndexOf('/') + 1), version: Number(f.version.integerValue), gone: f.gone.booleanValue, made: Number(f.made.integerValue), data: f.data?.stringValue ?? '' }
  }

  async pull(after: Cursor | undefined, limit: number) {
    // Something saved in the same seconds could show up a moment later, so those are read once more.
    const from = after && (after.again ? [{ timestampValue: new Date(Date.parse(after.at) - 5_000).toISOString() }] : [{ timestampValue: after.at }, { referenceValue: `${this.root}/items/${after.key}` }])
    const found = await this.ask<{ document?: Document; readTime?: string }[]>(`${this.root}:runQuery`, { structuredQuery: {
      from: [{ collectionId: 'items' }], orderBy: [{ field: { fieldPath: 'at' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit, ...(from ? { startAt: { values: from, before: false } } : {}),
    } })
    const all = found.flatMap(f => f.document ?? []), last = all.at(-1), read = Date.parse(found[0]?.readTime ?? '')
    const at = last ? { at: last.fields.at.timestampValue, key: this.read(last).key } : after && { at: after.at, key: after.key }
    // Only the last part can still have something on its way.
    const again = !!at && all.length < limit && !(read - Date.parse(at.at) > 10_000)
    return { docs: all.map(d => this.read(d)), cursor: at && { ...at, ...(again ? { again } : {}) } }
  }
  /** The rules may only do so much work for one part. When a big one is refused, small ones are tried. */
  private most = 200
  async push(docs: Doc[]) {
    const refused: string[] = [], no = (e: unknown) => e instanceof CloudError && /PERMISSION_DENIED|INVALID_ARGUMENT/.test(e.code)
    for (let i = 0; i < docs.length;) {
      const part = docs.slice(i, i + this.most)
      try { await this.send(part) } catch (e) {
        if (!no(e)) throw e
        if (part.length > 10) { this.most = 10; continue }
        // One that is not accepted never holds up the others.
        for (const d of part) try { await this.send([d]) } catch (e) { if (!no(e)) throw e; refused.push(d.key) }
        if (refused.length === docs.length) throw e
      }
      i += part.length
    }
    return refused
  }
  private async send(docs: Doc[]) {
    await this.ask(`${this.root.slice(0, this.root.indexOf('/users/'))}:commit`, { writes: docs.map(d => ({
      update: { name: `${this.root}/items/${d.key}`, fields: { version: { integerValue: String(d.version) }, gone: { booleanValue: d.gone }, made: { integerValue: String(d.made) }, ...(d.gone ? {} : { data: { stringValue: d.data } }) } },
      // What a deleted one was stays there, in case another phone still uses it.
      updateMask: { fieldPaths: d.gone ? ['version', 'gone', 'made'] : ['version', 'gone', 'made', 'data'] },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
    })) })
  }
  async get(key: string) {
    try { return this.read(await this.ask<Document>(`${this.root}/items/${encodeURIComponent(key)}`)) } catch (e) { if (e instanceof CloudError && e.code === 'NOT_FOUND') return undefined; throw e }
  }
}
