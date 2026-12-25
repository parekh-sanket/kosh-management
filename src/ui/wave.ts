const steps = 44
/** Something poured in, from 0 (empty) to 1 (full), in a box of 100 wide and `h` high. */
export function wave(h: number, level: number, phase: number, calm: number) {
  if (level <= .001) return ''
  // Highest halfway up, so it moves like something poured.
  const high = calm + 9 * Math.sin(Math.PI * Math.min(Math.max(phase, 0), 1)), top = h - (h + high) * level
  let d = `M0 ${h}`
  for (let i = 0; i <= steps; i++) d += `L${(i * 100 / steps).toFixed(1)} ${(top + high * Math.sin((i / steps * 1.2 + phase * 1.6) * 2 * Math.PI)).toFixed(2)}`
  return d + `L102 ${top.toFixed(2)}V${h}Z`
}
