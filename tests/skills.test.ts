// The skills in .claude/skills tell others how the app is made. They must keep telling the truth.
import assert from 'node:assert'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { every, testsFor } from './which.ts'

const dir = '.claude/skills', names = readdirSync(dir).filter(f => !f.startsWith('.')), read = (f: string) => readFileSync(f, 'utf8')
const pages = names.flatMap(n => [`${dir}/${n}/SKILL.md`, ...(existsSync(`${dir}/${n}/references`) ? readdirSync(`${dir}/${n}/references`).map(f => `${dir}/${n}/references/${f}`) : [])])

test('every skill can be found and loaded', () => {
  assert(names.length >= 3)
  for (const n of names) {
    const [, head] = read(`${dir}/${n}/SKILL.md`).split('---\n'), about = /^description: (.+)$/m.exec(head!)?.[1] ?? ''
    assert.equal(/^name: (.+)$/m.exec(head!)?.[1], n); assert(/^[a-z-]{1,64}$/.test(n)); assert(about.length > 50 && about.length <= 1024, `${n}: ${about.length}`); assert(!/: |[<>]/.test(about), `${n}: would not load`)
  }
})
test('files and names in the skills exist', () => {
  for (const page of [...pages, 'CLAUDE.md']) {
    for (const [, file] of read(page).matchAll(/`((?:src|docs|public|tests)\/[\w./-]+\.\w+)`/g)) assert(existsSync(file!), `${page}: ${file}`)
    for (const [, file] of read(page).matchAll(/\]\((references\/[^)]+)\)/g)) assert(existsSync(`${page.replace(/\/SKILL.md$/, '')}/${file}`), `${page}: ${file}`)
    for (const [, command] of read(page).matchAll(/npm run ([\w-]+)/g)) assert(JSON.parse(read('package.json')).scripts[command!], `${page}: npm run ${command}`)
    for (const [, file] of read(page).matchAll(/node (tests\/\S+\.ts)/g)) assert(existsSync(file!), `${page}: ${file}`)
  }
})
test('every screen test belongs to some files, and every page can be reached', () => {
  const own = readdirSync('tests/screens').map(f => f.replace('.ts', '')).filter(f => f !== 'lib'), known = new Set(every.map(t => t.split(' ')[0]!))
  assert.deepEqual([...known].sort(), own.sort()); assert.deepEqual(testsFor(['README.md']), []); assert(testsFor(['src/pages/budgets.tsx']).includes('budgets2')); assert.deepEqual(testsFor(['tests/screens/names.ts']), ['names']); assert.equal(testsFor(['tests/phone.ts']).length, every.length)
  for (const page of pages.filter(p => p.includes('/references/'))) assert(read(page.replace(/references\/.*/, 'SKILL.md')).includes(page.split('/').slice(-2).join('/')), `${page} is not named in its skill`)
  for (const [, skill] of pages.map(read).join('').matchAll(/skills? `(kosh-[a-z]+)`/g)) assert(names.includes(skill!), skill)
})
test('what the movement page names is there', () => {
  let count = 0
  for (const line of read(`${dir}/kosh-design/references/motion.md`).split('\n')) { const [, , use, file] = line.split('|').map(c => c.trim()); for (const [, name] of (use && /^`src\//.test(file ?? '') ? use : '').matchAll(/`(\w+)(?=[(`])/g)) if (!['roll', 'out'].includes(name!)) { count++; assert(new RegExp(`\\b${name}\\b`).test(read(/`([^`]+)`/.exec(file!)![1]!)), `${name}: ${file}`) } }
  assert(count > 10, String(count))
})
test('components are where the list says', () => {
  const list = read(`${dir}/kosh-design/references/components.md`); let count = 0, where = ''
  const has = (file: string, name: string) => { count++; assert(new RegExp(`export (?:const|function) ${name}\\b`).test(read(file)), `${name} is not in ${file}`) }
  for (const line of list.split('## Recipes')[0]!.split('\n')) {
    where = /^## .*`(src\/[^`]+)`/.exec(line)?.[1] ?? (line.startsWith('## ') ? '' : where)
    const cells = line.split('|').map(c => c.trim())
    if (cells.length < 4 || !cells[1]!.startsWith('`')) continue
    for (const [, name] of cells[1]!.matchAll(/`(\w+)`/g)) has(where || /`([^`]+)`/.exec(cells[2]!)![1]!, name!)
  }
  assert(count > 45, String(count))
})
test('colours and sizes are those of the app', () => {
  const skill = read(`${dir}/kosh-design/SKILL.md`), css = read('src/ui/style.css'), theme = read('src/ui/theme.ts'), model = read('src/core/model.ts')
  const variables = [...skill.matchAll(/^\| `(--\w+)` \| `([^`]+)` \| `([^`]+)` \|/gm)], colours = [...skill.matchAll(/^\| \w+ \| `(0x\w+)` \| `(0x\w+)` \|/gm)], sizes = [...skill.matchAll(/^\| `\.(\w+)` \| ([\d.]+) \|/gm)]
  assert.deepEqual([variables.length, colours.length, sizes.length], [8, 10, 6])
  for (const [, name, light, dark] of variables) assert(css.includes(`${name}: light-dark(${light}, ${dark});`), name)
  for (const [, light, dark] of colours) assert(theme.includes(`${light}: ${dark}`), light)
  assert.deepEqual(colours.map(c => c[1]), [.../palette = \[([^\]]+)\]/.exec(model)![1]!.split(', ')])
  for (const [, name, size] of sizes) if (name !== 'body' || size !== '15') assert(new RegExp(`\\.${name} \\{ font-size: ${size}px`).test(css), name)
})
test('every icon follows the rules of the skill', () => {
  const r = spawnSync(process.execPath, [`${dir}/kosh-icons/scripts/icons.ts`, 'check'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
})
test('the starter only uses what kosh.js has', () => {
  const page = read(`${dir}/kosh-design/assets/starter/page.js`), plain = read('scripts/plain.ts'), used = [...page.matchAll(/kosh\.(?!js\b)(\w+)/g)].map(m => m[1]!)
  used.push(.../const \{([^}]+)\} = kosh/.exec(page)![1]!.split(',').map(w => w.trim()))
  assert(used.length > 8); for (const name of used) assert(new RegExp(`export (?:\\{[^}]*\\b${name}\\b|const ${name}\\b|function ${name}\\b)`).test(plain), name)
})
