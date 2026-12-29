// Makes a ZIP of each skill for claude.ai, with a copy of the source it talks about. Run with: npm run skills
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { build } from 'vite'

const from = '.claude/skills', to = 'skill-zips'
const icons = ['src/ui/art.ts', 'src/ui/theme.ts', 'src/ui/parts.tsx', 'src/core/icons.ts', 'src/core/model.ts']
const source: Record<string, string[]> = {
  'kosh-icons': icons,
  'kosh-design': [...icons, ...readdirSync('src/ui').map(f => `src/ui/${f}`), 'src/charts/charts.tsx', 'src/pages/category.tsx', 'src/pages/budgets.tsx'],
  'kosh-test': ['tests/phone.ts', 'tests/which.ts', 'tests/screens/lib.ts', 'tests/screens/review.ts', 'tests/screens/review-days.ts', 'tests/screens/review-fit.ts', 'tests/screens/update.ts', 'tests/store.test.ts', 'scripts/ready.ts'],
  'kosh-contribute': ['docs/HOW-IT-WORKS.md', 'docs/SETUP.md', 'docs/QA.md'],
}
const filesIn = (dir: string): string[] => readdirSync(dir).filter(f => !f.startsWith('.')).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? filesIn(p) : [p] })

/** A ZIP without squeezing: these are small. */
function zip(files: [name: string, data: Buffer][]) {
  const parts: Buffer[] = [], list: Buffer[] = []
  let at = 0
  for (const [name, data] of files) {
    const title = Buffer.from(name), both = Buffer.alloc(26)
    // Version, names in UTF-8, stored, 1 January 2026, then the sizes.
    both.writeUInt16LE(20, 0); both.writeUInt16LE(0x800, 2); both.writeUInt16LE((2026 - 1980) << 9 | 1 << 5 | 1, 8)
    both.writeUInt32LE(crc32(data), 10); both.writeUInt32LE(data.length, 14); both.writeUInt32LE(data.length, 18); both.writeUInt16LE(title.length, 22)
    const end = Buffer.alloc(14); end.writeUInt32LE(at, 10)
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), both, title, data)
    list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), both, end, title)
    at += 30 + title.length + data.length
  }
  const middle = Buffer.concat(list), last = Buffer.alloc(18)
  last.writeUInt16LE(files.length, 4); last.writeUInt16LE(files.length, 6); last.writeUInt32LE(middle.length, 8); last.writeUInt32LE(at, 12)
  return Buffer.concat([...parts, middle, Buffer.from('PK\x05\x06', 'latin1'), last])
}

// The starter of kosh-design, for a page without a framework: the real look, as one style sheet and one plain script.
const built = await build({ configFile: false, publicDir: false, logLevel: 'error', build: { write: false, minify: false, target: 'safari17.5', lib: { entry: 'scripts/plain.ts', formats: ['iife'], name: 'kosh', fileName: () => 'kosh.js' } } })
const script = (Array.isArray(built) ? built : [built]).flatMap(b => 'output' in b ? b.output : []).find(o => o.type === 'chunk')
if (!script || script.type !== 'chunk') throw new Error('kosh.js was not made.')
const look: [string, Buffer][] = [['kosh.js', Buffer.from('// The look of Kosh Management as one plain script. Made from its own code by "npm run skills": do not change it here.\n' + script.code)], ['style.css', readFileSync('src/ui/style.css')]]

rmSync(to, { recursive: true, force: true }); mkdirSync(to)
for (const name of readdirSync(from).filter(f => !f.startsWith('.'))) {
  const own = filesIn(join(from, name)).map((f): [string, Buffer] => [f.slice(from.length + 1).replaceAll('\\', '/'), readFileSync(f)])
  const copied = [...new Set(source[name] ?? [])].map((f): [string, Buffer] => [`${name}/source/${f}`, readFileSync(f)])
  own.push(...['LICENSE', 'NOTICE'].map((f): [string, Buffer] => [`${name}/${f}`, readFileSync(f)]))
  const starter = name === 'kosh-design' ? look.map(([f, data]): [string, Buffer] => [`${name}/assets/starter/${f}`, data]) : []
  writeFileSync(join(to, `${name}.zip`), zip([...own, ...starter, ...copied]))
  console.log(`${to}/${name}.zip`)
}
// The same starter to open straight away.
const page = join(from, 'kosh-design/assets/starter')
mkdirSync(join(to, 'starter'))
for (const [f, data] of [...readdirSync(page).map((f): [string, Buffer] => [f, readFileSync(join(page, f))]), ...look]) writeFileSync(join(to, 'starter', f), data)
console.log(`${to}/starter/index.html`)
