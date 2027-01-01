import { signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { grey } from '../core/model.ts'

// Dark mode swaps the warm pastels for cool ones; yellow, orange and red turn muddy on black.
const night: Record<number, number> = {
  0xFFC2A0: 0x74D3FF, 0xFFDF8C: 0xB8C7E6, 0xA6EBC3: 0x74E6B0, 0x9EE4E2: 0x5FDCD6, 0xA9CFFF: 0x82AEFF, 0xC5B4FF: 0xA695FF,
  0xE6BBFB: 0xD19CFF, 0xFFB0D2: 0xF7A3DC, 0xFFA9A6: 0xFF9CC2, 0xD8DAE0: 0x9AA3B5, 0xC9D6F2: 0x8FA8FF,
}
const css = (hex: number, alpha = 1) => `rgb(${hex >> 16 & 255} ${hex >> 8 & 255} ${hex & 255}${alpha < 1 ? ` / ${alpha}` : ''})`
/** A category's full colour, for icons, chips and liquid. */
export const colour = (hex: number) => `light-dark(${css(hex)}, ${css(night[hex] ?? hex)})`
/** A breath of the same colour, painted on glass. */
export const surface = (hex: number) => `light-dark(${css(hex, 0.3)}, ${css(night[hex] ?? hex, 0.1)})`
export const ink = (part: number) => `color-mix(in srgb, var(--ink) ${part * 100}%, transparent)`
export const see = (color: string, part: number) => `color-mix(in srgb, ${color} ${part * 100}%, transparent)`
export { grey }

export type Look = 'Light' | 'Dark' | 'Auto'
/** What is on screen now, whatever was chosen. */
export const isDark = /* @__PURE__ */ signal(true)

// MARK: The soft light behind each page. Glass needs something behind it. It is painted once and stays
// still, so it costs nothing while you use the app.

const silver: [number, number][] = [
  [0xFFFFFF, 0xC4C8D2], [0xE6E8EE, 0x5C5F68], [0xF8F8FA, 0x17181B], [0xE9EAEF, 0x1B1C20], [0xFFFFFF, 0x000000], [0xDDE0E8, 0x8D929E],
  [0xF6F6F8, 0x6B6F7A], [0xE2E4EA, 0x101113], [0xFFFFFF, 0xAEB3BF],
]
const points = [[0, 0], [.5, 0], [1, 0], [0, .45], [.6, .5], [1, .55], [0, 1], [.45, 1], [1, 1]] as const
const parts = (hex: number) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255]
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t)
const smooth = (t: number) => t * t * (3 - 2 * t)

const W = 79, H = 170, painted = new Map<string, ImageData>()
function paint(hex: number | undefined, dark: boolean): ImageData {
  const key = `${hex} ${dark}`, known = painted.get(key)
  if (known) return known
  const colors = silver.map(c => parts(c[dark ? 1 : 0]))
  if (hex !== undefined) { const c = parts(dark ? night[hex] ?? hex : hex); colors[0] = c; colors[1] = mix(c, colors[1]!, .35); colors[2] = mix(c, colors[2]!, .6) }
  const back = parts(dark ? 0x060607 : 0xF1F1F3), image = new ImageData(W, H), part = dark ? .26 : 1
  // Each of the four fields between the nine points is filled with small steps.
  const sum = new Float32Array(W * H * 4)
  for (const [a, b, c, d] of [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]] as const) for (let i = 0; i <= 60; i++) for (let j = 0; j <= 120; j++) {
    const u = i / 60, v = j / 120, at = (k: 0 | 1) => (points[a][k] * (1 - u) + points[b][k] * u) * (1 - v) + (points[c][k] * (1 - u) + points[d][k] * u) * v
    const o = (Math.round(at(1) * (H - 1)) * W + Math.round(at(0) * (W - 1))) * 4, rgb = mix(mix(colors[a]!, colors[b]!, smooth(u)), mix(colors[c]!, colors[d]!, smooth(u)), smooth(v))
    for (let k = 0; k < 3; k++) sum[o + k]! += rgb[k]!
    sum[o + 3]!++
  }
  for (let o = 0; o < sum.length; o += 4) {
    const n = sum[o + 3]! || 1
    // A little noise hides the steps between dark greys.
    const noise = (Math.random() - .5) * 1.2
    for (let k = 0; k < 3; k++) image.data[o + k] = back[k]! + (sum[o + k]! / n - back[k]!) * part + noise
    image.data[o + 3] = 255
  }
  painted.set(key, image)
  return image
}
/** Has these ready before they are needed, one at a time, so opening a page does not wait for its light. */
export function prepareGlow(all: (number | undefined)[]) {
  const next = () => { const hex = all.shift(); if (hex === undefined) return; paint(hex, isDark.value); setTimeout(next, 60) }
  setTimeout(next, 1500)
}
export { paint as paintGlow, W as glowWidth, H as glowHeight }
export function useGlow(hex: number | undefined) {
  const canvas = useRef<HTMLCanvasElement>(null), dark = isDark.value
  useEffect(() => {
    const draw = () => { const c = canvas.current; if (c) { c.width = W; c.height = H; c.getContext('2d')!.putImageData(paint(hex, dark), 0, 0) } }
    // While the app is away, an iPhone can throw away what was drawn. Everything else comes back by itself, this would stay black.
    const back = () => { if (!document.hidden) draw() }, el = canvas.current!
    draw(); document.addEventListener('visibilitychange', back); el.addEventListener('contextrestored', back)
    return () => { document.removeEventListener('visibilitychange', back); el.removeEventListener('contextrestored', back) }
  }, [hex, dark])
  return canvas
}
