// The finished app, with the same headers as the real one, and a diary of what is asked for.
import { appendFileSync, readFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { extname } from 'node:path'
const kinds = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const headers = Object.fromEntries(readFileSync('public/_headers', 'utf8').split('\n').slice(1).flatMap(l => { const at = l.indexOf(':'); return at > 0 && !l.trim().startsWith('#') && !/Strict-Transport/.test(l) ? [[l.slice(0, at).trim(), l.slice(at + 1).trim()]] : [] }))
createServer((q, r) => { const f = new URL(q.url, 'http://x').pathname; let code = 200, body; try { body = readFileSync('dist' + (f === '/' ? '/index.html' : f)) } catch { code = 404 }
  appendFileSync(process.env.OUT + '/asked.txt', `${(Date.now() / 1000).toFixed(2)} ${code} ${q.url} | ${(q.headers['user-agent'] ?? '').slice(0, 90)}\n`); r.writeHead(code, { ...headers, 'content-type': kinds[extname(f) || '.html'] ?? 'text/plain', 'cache-control': 'public,max-age=0,must-revalidate' }); r.end(body) }).listen(8080)
