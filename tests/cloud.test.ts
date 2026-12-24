import assert from 'node:assert'
import { test } from 'node:test'
import type { Doc } from '../src/core/sync.ts'
import { CloudError, FirestoreCloud } from '../src/online/cloud.ts'
import { fakeFirestore } from './server.ts'

const docs = (n: number): Doc[] => Array.from({ length: n }, (_, i) => ({ key: `expenses.${i}`, version: 1, gone: false, made: 1, data: '{}' }))
test('every page is read once, and strangers get nothing', async () => {
  const server = await fakeFirestore(), mine = new FirestoreCloud('p', 'ann', async () => 'token-ann', server.address), other = new FirestoreCloud('p', 'ann', async () => 'token-bob', server.address)
  try {
    await mine.push(docs(650)); const seen: string[] = []; let at
    for (;;) { const page = await mine.pull(at, 100); seen.push(...page.docs.map(d => d.key)); at = page.cursor; if (page.docs.length < 100) break }
    assert.equal(seen.length, 650); assert.equal(new Set(seen).size, 650)
    await mine.push([{ ...docs(1)[0]!, version: 5, gone: true, data: '' }]); const gone = await mine.get('expenses.0'); assert(gone!.gone && gone!.data === '{}'); assert.equal(await mine.get('expenses.none'), undefined)
    for (const ask of [() => other.pull(undefined, 10), () => other.push(docs(1)), () => other.get('expenses.1')]) await assert.rejects(ask, (e: CloudError) => e.code === 'PERMISSION_DENIED')
  } finally { server.close() }
})
test('a part that is too big for the rules is sent in small ones', async () => {
  const server = await fakeFirestore(), cloud = new FirestoreCloud('p', 'ann', async () => 'token-ann', server.address)
  try { server.made.most = 20; await cloud.push(docs(450)); assert.equal(server.docs.size, 450); assert.equal(server.made.refused, 1) } finally { server.close() }
})
