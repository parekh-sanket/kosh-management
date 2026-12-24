import { createServer } from 'node:http'

/** Behaves like the parts of Firestore the app uses, for the tests. It checks who asks, as the rules do. */
export async function fakeFirestore() {
  const docs = new Map<string, any>(), made = { asked: 0, writes: 0, refused: 0, mode: 'ok' as 'ok' | 'full', most: 500 }
  let last = 0
  const stamp = () => { last = Math.max(last + 1, Date.now() * 1000); return new Date(Math.floor(last / 1000)).toISOString().slice(0, 19) + '.' + String(last % 1_000_000).padStart(6, '0') + 'Z' }
  const full = (name: string) => name.startsWith('projects/') ? name : ''
  const server = createServer(async (q, a) => {
    const send = (code: number, body: unknown) => { a.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); a.end(JSON.stringify(body)) }
    if (q.method === 'OPTIONS') return send(200, {})
    made.asked++
    let text = ''; for await (const c of q) text += c
    const path = decodeURIComponent(q.url!.slice(4)), body = text ? JSON.parse(text) : {}, uid = (q.headers.authorization ?? '').replace('Bearer token-', '')
    const mine = (name: string) => new RegExp(`/documents/users/${uid}(/|:|$)`).test(name)
    const refuse = () => { made.refused++; send(403, { error: { status: 'PERMISSION_DENIED', message: 'No' } }) }
    if (made.mode === 'full') return send(429, { error: { status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded.' } })
    if (path.endsWith(':commit')) {
      if (!body.writes.every((w: any) => mine(w.update.name))) return refuse()
      // What the rules in firestore.rules allow.
      const good = (w: any) => { const f = w.update.fields; return Object.keys(f).every(k => ['version', 'gone', 'made', 'data'].includes(k)) && Number.isSafeInteger(Number(f.version.integerValue)) && typeof f.gone.booleanValue === 'boolean' && Number.isSafeInteger(Number(f.made.integerValue)) && (f.data?.stringValue ?? '').length <= 100_000 && w.updateTransforms[0].setToServerValue === 'REQUEST_TIME' && /^projects\/[^/]+\/databases\/[^/]+\/documents\/users\/[^/]+\/items\/[^/]{1,300}$/.test(w.update.name) }
      if (!body.writes.every(good) || body.writes.length > made.most) return refuse()
      const at = stamp(); made.writes += body.writes.length
      for (const w of body.writes) { const old = docs.get(w.update.name)?.fields ?? {}; docs.set(w.update.name, { name: w.update.name, fields: { ...old, ...Object.fromEntries(w.updateMask.fieldPaths.map((f: string) => [f, w.update.fields[f]])), at: { timestampValue: at } } }) }
      return send(200, { commitTime: at })
    }
    if (!mine(path)) return refuse()
    if (path.endsWith(':runQuery')) {
      if (!(body.structuredQuery.limit <= 300)) return refuse()
      const { startAt, limit } = body.structuredQuery, root = path.replace(':runQuery', '/items/'), key = (d: any) => d.fields.at.timestampValue + ' ' + d.name
      const from = startAt && startAt.values.length > 1 ? startAt.values[0].timestampValue + ' ' + full(startAt.values[1].referenceValue) : undefined, since = startAt?.values[0].timestampValue
      const found = [...docs.values()].filter(d => d.name.startsWith(root) && (!startAt || (from ? key(d) > from : d.fields.at.timestampValue > since))).sort((x, y) => key(x) < key(y) ? -1 : 1).slice(0, limit), readTime = stamp()
      return send(200, found.length ? found.map(document => ({ document, readTime })) : [{ readTime }])
    }
    const d = docs.get(path); if (d) send(200, d); else send(404, { error: { status: 'NOT_FOUND', message: 'None' } })
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  return { docs, made, address: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() }
}
