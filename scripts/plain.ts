// The look of Kosh for a page without a framework. "npm run skills" makes one plain script of this, called kosh.js.
import { art, path, signs } from '../src/ui/art.ts'
import { colour } from '../src/ui/theme.ts'
export { colour, glowHeight, glowWidth, ink, paintGlow, see, surface } from '../src/ui/theme.ts'
export { glide, setPace, still } from '../src/ui/motion.ts'
export { wave } from '../src/ui/wave.ts'
export { art, path, signs }

let made = 0
/** An icon as SVG text, the same as AppIcon. */
export function icon(name: string, hex: number, size = 24) {
  const [back, line, solid] = art[name] ?? art.questionmark!, id = `icon${made++}`, fill = `url(#${id})`, color = colour(hex)
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><linearGradient id="${id}" x2="1" y2="1"><stop style="stop-color:${color}"/><stop offset="1" style="stop-color:${color};stop-opacity:.35"/></linearGradient>`
    + (back ? `<path d="${path(back)}" fill="${fill}"/>` : `<circle cx="15.9" cy="15.4" r="6.7" fill="${fill}"/>`) + (solid ? `<path d="${path(solid)}" fill="var(--ink)"/>` : '')
    + `<path d="${path(line)}" fill="none" stroke="var(--ink)" stroke-width="${Math.max(1.2, size / 24 * 1.55) * 24 / size}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}
/** An icon on its glass tile, the same as IconTile. */
export const tile = (name: string, hex: number, size = 40) => `<span class="inner circle" style="width:${size}px;height:${size}px;border-radius:${size * .32}px;flex:none">${icon(name, hex, size * .66)}</span>`
