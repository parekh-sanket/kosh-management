// Money is a whole number of paise, so totals never pick up rounding errors.

const round = (n: number) => Math.sign(n) * Math.round(Math.abs(n))

function grouped(rupees: number) {
  const text = String(rupees)
  if (text.length <= 3) return text
  return text.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',') + ',' + text.slice(-3)
}

/** ₹1,25,000 or ₹99.50: Indian grouping, paise shown only when there are any. */
export function money(paise: number) {
  const all = Math.abs(paise), rest = all % 100
  return (paise < 0 ? '-₹' : '₹') + grouped((all - rest) / 100) + (rest ? '.' + String(rest).padStart(2, '0') : '')
}
/** To the nearest rupee, the same everywhere, so one amount never shows as two. */
export const rounded = (paise: number) => round(paise / 100) * 100
export const whole = (paise: number) => money(rounded(paise))
/** Down to a whole rupee. */
export const floorRupee = (paise: number) => Math.trunc(paise / 100) * 100

/** A forecast in a round number, and never under what is spent already. */
export function forecast(paise: number, spent: number) {
  const step = paise < 100_000 ? 100 : paise < 1_000_000 ? 1_000 : 10_000
  return Math.max(Math.trunc((paise + step / 2) / step) * step, spent)
}

/** ₹339, ₹15.7K, ₹1.2L, ₹3Cr: for labels on a chart. */
export function shortMoney(paise: number) {
  const rupees = round(paise / 100)
  const [value, unit] = rupees < 1_000 ? [rupees, ''] : rupees < 99_950 ? [rupees / 1_000, 'K'] : rupees < 9_995_000 ? [rupees / 100_000, 'L'] : [rupees / 10_000_000, 'Cr']
  const tenths = (value as number) * 10, up = Math.round(tenths)
  // Exactly halfway goes to the even one, as on the iPhone.
  return '₹' + (tenths % 1 === 0.5 && up % 2 ? up - 1 : up) / 10 + unit
}

// MARK: What is typed on the keypad. Several amounts can be added up: "120+45.5".

const termPaise = (term: string) => { const [a, b = ''] = term.split('.'); return (Number(a) || 0) * 100 + Number(b.slice(0, 2).padEnd(2, '0')) }
const termShown = (term: string) => { const [a, b] = term.split('.'); return money((Number(a) || 0) * 100) + (b === undefined ? '' : '.' + b) }

export const typedFrom = (paise: number) => String(Math.trunc(paise / 100)) + (paise % 100 ? '.' + String(paise % 100).padStart(2, '0') : '')
export const typedPaise = (text: string) => text.split('+').reduce((sum, term) => sum + termPaise(term), 0)
/** The total, or a half-typed "12." or "12.5" exactly as typed. */
export const typedShown = (text: string) => text.includes('+') ? money(typedPaise(text)) : termShown(text)
/** "₹120 + ₹45" while adding up, otherwise null. */
export const typedSum = (text: string) => text.includes('+') ? text.split('+').map(term => term ? termShown(term) : '').join(' + ') : null

export function press(text: string, key: string) {
  const terms = text.split('+'), last = terms.at(-1)!
  if (key === '+') return termPaise(last) > 0 && terms.length < 20 ? text + '+' : text
  if (key === '.') return last.includes('.') ? text : text + (last ? '.' : '0.')
  if (!/^\d$/.test(key)) return text
  const dot = last.indexOf('.')
  if (dot >= 0) return last.length - dot <= 2 ? text + key : text
  if (last === '0') return text.slice(0, -1) + key
  return last.length < 7 ? text + key : text
}
