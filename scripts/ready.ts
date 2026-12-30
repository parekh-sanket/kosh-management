// Is a change ready for a pull request? Runs every check that belongs to the files you changed, one at a time, and says what is left to do by hand.
//   npm run ready              what belongs to your change
//   npm run ready -- --list    only say which
//   npm run ready -- --all     every test there is
//   npm run ready -- names     only the screen tests you name
import { spawn, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { every, needBuild, testsFor } from '../tests/which.ts'

const asked = process.argv.slice(2), named = asked.filter(a => !a.startsWith('--')), git = (...words: string[]) => { const r = spawnSync('git', words, { encoding: 'utf8' }); return r.status === 0 ? r.stdout : '' }
// Compared with where you started from: main of the project, or your own.
const start = ['upstream/main', 'origin/main', 'main'].map(b => git('merge-base', 'HEAD', b).trim()).find(Boolean) ?? 'HEAD'
const fresh = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean), files = [...new Set([...git('diff', '--name-only', start).split('\n').filter(Boolean), ...fresh])]
const unknown = named.filter(n => !every.some(t => t.split(' ')[0] === n))
if (unknown.length) { console.log(`No screen test is called ${unknown.join(', ')}. There are: ${[...new Set(every.map(t => t.split(' ')[0]))].join(', ')}`); process.exit(1) }
const screens = named.length ? every.filter(t => named.includes(t.split(' ')[0]!)) : asked.includes('--all') ? every : testsFor(files)
console.log(`${files.length} files changed. Screen tests: ${screens.join(', ') || 'none'}`)

const packages = (text: string) => { try { const p = JSON.parse(text); return JSON.stringify([p.dependencies, p.devDependencies]) } catch { return '' } }
const touched = (r: RegExp) => files.some(f => r.test(f)), todo = [
  touched(/^src\/(pages|ui|charts)\//) && 'Use it by hand at 393 by 852 and 375 by 667, dark and light, and with animations off',
  touched(/^src\/(pages|ui|charts)\//) && !touched(/^docs\/features\//) && 'Update the page of the feature in docs/features',
  touched(/^src\//) && !touched(/^docs\/QA\.md$/) && 'Write what you found, also what you fixed, in docs/QA.md',
  touched(/^src\//) && !touched(/^tests\//) && 'Write a test for what you changed',
  touched(/^src\/core\/model\.ts$/) && !(touched(/^src\/core\/backup\.ts$/) && touched(/^src\/core\/sync\.ts$/)) && 'model.ts changed: does a backup and the copy online keep it too?',
  touched(/^src\/core\/(store|disk|sync|backup|model|plan)\.ts$/) && 'Open data saved by the version before yours, and compare. Then run SEEDS=150 npm test',
  packages(git('show', `${start}:package.json`)) !== packages(readFileSync('package.json', 'utf8')) && 'The packages changed: new packages need a yes from the owner first',
].filter(Boolean)
if (asked.includes('--list')) { if (!named.length && todo.length) console.log(`\nLeft for you:\n${todo.map(t => `- ${t}`).join('\n')}`); process.exit() }

const bad: string[] = [], seconds = (from: number) => `${Math.round((Date.now() - from) / 1000)} s`
function run(name: string, command: string, words: string[]) {
  const t = Date.now(), r = spawnSync(command, words, { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 1e8 })
  console.log(`${r.status ? 'FAIL' : '  ok'}  ${name}, ${seconds(t)}`)
  if (r.status) { bad.push(name); console.log((r.stdout + r.stderr).split('\n').slice(-40).join('\n')) }
}
if (!named.length) {
  run('types', 'npm', ['run', 'check']); run('unit tests', 'npm', ['test'])
  // What must never be in a public project. Only what you added is looked at.
  const added = git('diff', start).split('\n').filter(l => /^\+[^+]/.test(l)).concat(fresh.filter(f => /\.(tsx?|js|css|md|html|json|ya?ml)$/.test(f)).flatMap(f => readFileSync(f, 'utf8').split('\n')))
  const secret = added.filter(l => /[\w.+-]+@(?!example\.|users\.noreply|anthropic\.)[\w-]+\.(com|in|org|net|co)\b|\/(Users|home)\/[a-z]\w+|-{5}BEGIN|\bgh[pousr]_\w{20}|\bsk-\w{20}|(?:password|secret)\s*[:=]\s*['"][^'"]{6}/i.test(l))
  console.log(`${secret.length ? 'FAIL' : '  ok'}  no names, addresses or keys`); if (secret.length) { bad.push('private things'); console.log(secret.slice(0, 10).map(l => l.slice(0, 160)).join('\n')) }
}
if (screens.some(t => needBuild.includes(t)) || !named.length) run('build', 'npm', ['run', 'build'])

if (screens.length) {
  const url = 'http://127.0.0.1:5180/', answers = () => fetch(url).then(() => true, () => false)
  // One that was running while files changed gives the tests a second copy of the app, and they fail for no reason.
  if (await answers()) { console.log('\nStop "npm run dev" first. The screen tests need one that was started after your last change, and this starts its own.'); process.exit(1) }
  const dev = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5180', '--strictPort'], { stdio: 'ignore' })
  process.on('exit', () => dev.kill()); process.on('SIGINT', () => process.exit(1))
  for (let i = 0; i < 60 && !await answers(); i++) await new Promise(o => setTimeout(o, 250))
  // One browser at a time: several make a laptop slow, and then movements are measured wrong.
  for (const [i, test] of screens.entries()) {
    const [file, ...words] = test.split(' '), t = Date.now(), r = spawnSync(process.execPath, [`tests/screens/${file}.ts`, ...words], { encoding: 'utf8', timeout: ['names', 'devices'].includes(file!) ? 2_400_000 : 240_000 /* those two go through very many pages */, maxBuffer: 1e8 }), lines = (r.stdout + r.stderr).split('\n'), wrong = lines.filter(l => /^\s*FAIL|Error:/.test(l)), good = lines.filter(l => /^\s*ok /.test(l)).length
    const failed = wrong.length > 0 || r.status !== 0
    console.log(`${failed ? 'FAIL' : '  ok'}  ${i + 1} of ${screens.length}, ${test}: ${good} ok${wrong.length ? `, ${wrong.length} not` : ''}${r.status === null ? ', it did not finish' : ''}, ${seconds(t)}`)
    if (failed) { bad.push(test); console.log(wrong.slice(0, 12).map(l => '      ' + l.trim().slice(0, 300)).join('\n')) }
  }
}

if (!named.length && todo.length) console.log(`\nLeft for you:\n${todo.map(t => `- ${t}`).join('\n')}`)
console.log(bad.length ? `\nNot ready: ${bad.join(', ')}` : '\nAll checks passed. Now run it a second time after the last change, and fill in the pull request.')
process.exit(bad.length ? 1 : 0)
