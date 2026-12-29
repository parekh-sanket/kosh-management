// Checks the icons, and draws some of them big enough to judge. Needs Node 22.18 or newer, and Chrome for a PNG.
//   node icons.ts list                  every icon there is, by group
//   node icons.ts check                 every icon follows the rules
//   node icons.ts search bike           what people get for a word, best first
//   node icons.ts sheet car dog gift    a picture of these icons, dark and light, next to well-known ones
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// In the project, or with the copy of the source that comes with a ZIP.
const root = [resolve(here, '../../../..'), resolve(here, '../source')].find(d => existsSync(join(d, 'src/ui/art.ts')))
if (!root) throw new Error('src/ui/art.ts was not found. Run this inside the Kosh project, or from a ZIP made with "npm run skills".')
const load = (file: string) => import(pathToFileURL(join(root, file)).href), text = (file: string) => readFileSync(join(root, file), 'utf8')
const { art, path, signs } = await load('src/ui/art.ts') as { art: Record<string, [string, string, string?]>; path: (t: string) => string; signs: Record<string, string> }
const { iconGroups, search } = await load('src/core/icons.ts') as { iconGroups: { name: string; icons: string[] }[]; search: (text: string) => string[] }

const counts: Record<string, number> = { M: 2, L: 2, C: 6, O: 3, R: 5, Z: 0 }
/** What is wrong with one drawing. */
function wrong(drawing: string): string[] {
  const words = drawing.split(' '), found: string[] = [], xs: number[] = [], ys: number[] = []
  if (words[0] && !'MOR'.includes(words[0])) found.push('must start with M, O or R')
  for (let i = 0; i < words.length;) {
    const step = words[i++]!, count = counts[step]
    if (count === undefined) { found.push(`"${step}" is not M, L, C, Z, O or R. Use capitals, and one space between everything`); break }
    const n = words.slice(i, i + count).map(Number); i += count
    if (n.length < count || n.some(v => !Number.isFinite(v))) { found.push(`${step} needs ${count} numbers`); break }
    if (step === 'O') { xs.push(n[0]! - n[2]!, n[0]! + n[2]!); ys.push(n[1]! - n[2]!, n[1]! + n[2]!) }
    else if (step === 'R') { xs.push(n[0]!, n[0]! + n[2]!); ys.push(n[1]!, n[1]! + n[3]!) }
    else n.forEach((v, k) => (k % 2 ? ys : xs).push(v))
  }
  const low = Math.min(...xs, ...ys), high = Math.max(...xs, ...ys)
  if (low < 1.4 || high > 23) found.push(`goes from ${low} to ${high}; stay between 2 and 22`)
  return found
}

function check() {
  const found: string[] = [], pickable = iconGroups.flatMap(g => g.icons), words = text('src/core/icons.ts')
  for (const [name, [back, line, solid]] of Object.entries(art)) for (const [what, drawing] of [['back', back], ['line', line], ['solid', solid]] as const) if (drawing) found.push(...wrong(drawing).map(w => `${name}, ${what}: ${w}`))
  for (const [name, line] of Object.entries(signs)) found.push(...wrong(line).map(w => `sign ${name}: ${w}`))
  for (const [name, [, line]] of Object.entries(art)) if (!line) found.push(`${name}: has no line`)
  for (const name of new Set(pickable)) {
    if (!Object.hasOwn(art, name)) found.push(`${name}: is in iconGroups but not drawn in art.ts`)
    if (!words.includes(`\n  '${name}': '`)) found.push(`${name}: has no search words in "meaning"`)
    if (pickable.filter(p => p === name).length > 1) found.push(`${name}: is in iconGroups twice`)
  }
  console.log(found.length ? found.join('\n') : `All ${Object.keys(art).length} icons and ${Object.keys(signs).length} signs are fine.`)
  process.exitCode = found.length ? 1 : 0
}

function sheet(names: string[]) {
  const unknown = names.filter(n => !Object.hasOwn(art, n))
  if (!names.length || unknown.length) throw new Error(names.length ? `Not in art.ts: ${unknown.join(', ')}` : 'Name one or more icons.')
  // Three colours as they are in the light look and in the dark one, read from the theme.
  const night = new Map([...text('src/ui/theme.ts').matchAll(/0x([0-9A-F]{6}): 0x([0-9A-F]{6})/g)].map(m => [m[1]!, m[2]!]))
  const colors = ['A9CFFF', 'A6EBC3', 'FFB0D2'], known = ['fork.knife', 'basket', 'car', 'gift'].filter(n => !names.includes(n)), all = [...names, ...known], W = 560, H = 150
  let id = 0, body = ''
  // The same steps as AppIcon in parts.tsx.
  const icon = (name: string, x: number, y: number, size: number, color: string, ink: string) => {
    const [back, line, solid] = art[name]!, g = `g${id++}`
    return `<linearGradient id="${g}" x2="1" y2="1"><stop offset="0" stop-color="#${color}"/><stop offset="1" stop-color="#${color}" stop-opacity=".35"/></linearGradient><g transform="translate(${x} ${y}) scale(${size / 24})">${back ? `<path d="${path(back)}" fill="url(#${g})"/>` : `<circle cx="15.9" cy="15.4" r="6.7" fill="url(#${g})"/>`}${solid ? `<path d="${path(solid)}" fill="${ink}"/>` : ''}<path d="${path(line)}" fill="none" stroke="${ink}" stroke-width="${Math.max(1.2, size / 24 * 1.55) * 24 / size}" stroke-linecap="round" stroke-linejoin="round"/></g>`
  }
  all.forEach((name, i) => [false, true].forEach((dark, side) => {
    const x = side * W, y = i * H, ink = dark ? '#f7f7f8' : '#101012', color = colors[i % 3]!, c = dark ? night.get(color) ?? color : color
    body += `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${dark ? '#17181b' : '#f1f1f3'}"/><text x="${x + 16}" y="${y + 20}" font-family="system-ui,sans-serif" font-size="12" fill="${ink}" opacity=".6">${name}${known.includes(name) ? ' (to compare)' : ''}</text>`
    // Big for the drawing, then the sizes the app uses.
    for (const [at, size] of [[24, 104], [160, 64], [256, 40], [326, 26], [380, 18]] as const) body += icon(name, x + at, y + (H - size) / 2 + 8, size, c, ink)
    // On its tile, as on a category card.
    body += `<rect x="${x + 440}" y="${y + 50}" width="60" height="60" rx="19" fill="${dark ? '#fff' : '#fff'}" fill-opacity="${dark ? .075 : .6}" stroke="${ink}" stroke-opacity=".15"/>${icon(name, x + 450, y + 60, 40, c, ink)}`
  }))
  const w = W * 2, h = all.length * H, svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
  const out = join(tmpdir(), 'kosh-icons.svg'); writeFileSync(out, svg); console.log(out)
  const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => p && existsSync(p))
  if (!chrome) return console.log('Chrome was not found, so there is no PNG. Set CHROME to its path, or open the SVG in any browser.')
  const home = mkdtempSync(join(tmpdir(), 'kosh-icons-')), png = join(tmpdir(), 'kosh-icons.png')
  rmSync(png, { force: true })
  spawnSync(chrome, ['--headless=new', `--user-data-dir=${home}`, '--no-first-run', '--hide-scrollbars', `--window-size=${w},${h}`, `--screenshot=${png}`, pathToFileURL(out).href], { stdio: 'ignore', timeout: 30_000 })
  rmSync(home, { recursive: true, force: true, maxRetries: 5 })
  console.log(existsSync(png) ? png : 'Chrome made no picture. Open the SVG in any browser.')
}

function list() {
  for (const g of iconGroups) console.log(`${g.name}: ${g.icons.join(', ')}`)
  const picked = new Set(iconGroups.flatMap(g => g.icons))
  console.log(`\nOnly for the app itself: ${Object.keys(art).filter(n => !picked.has(n)).join(', ')}\n\nSmall signs, for Sign: ${Object.keys(signs).join(', ')}`)
}

const [what, ...names] = process.argv.slice(2)
if (what === 'check') check()
else if (what === 'sheet') sheet(names)
else if (what === 'search') console.log(search(names.join(' ')).slice(0, 8).join('\n') || 'Nothing found.')
else if (what === 'list') list()
else console.log('node icons.ts list\nnode icons.ts check\nnode icons.ts search <word>\nnode icons.ts sheet <name> [name...]')
