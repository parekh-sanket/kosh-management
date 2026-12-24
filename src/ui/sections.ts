/** The parts of the Overview page under the ring, in the order they start with. */
export const sections = ['trend', 'insights', 'categories', 'months', 'calendar', 'people', 'payments', 'numbers'] as const
export type Section = typeof sections[number]
export interface Placed { section: Section; hidden: boolean }

/** Reads "months,trend,-calendar". A part that came with an update goes after the one it normally follows. */
export function readLayout(text: string): Placed[] {
  const items: Placed[] = []
  for (const word of text.split(',')) {
    const section = sections.find(s => s === word.replace('-', ''))
    if (section && !items.some(i => i.section === section)) items.push({ section, hidden: word.startsWith('-') })
  }
  sections.forEach((section, i) => {
    if (!items.some(p => p.section === section)) items.splice(i ? items.findIndex(p => p.section === sections[i - 1]) + 1 : 0, 0, { section, hidden: false })
  })
  return items
}
export const layoutText = (items: Placed[]) => items.map(i => (i.hidden ? '-' : '') + i.section).join(',')
export const sectionTitle: Record<Section, string> = {
  trend: 'This month and last month', categories: 'Where it went', months: 'Month by month', calendar: 'Day by day', insights: 'Worth a look',
  people: 'Spent by', payments: 'Paid by', numbers: 'Your numbers',
}
/** Why a section can be missing although it is switched on. */
export const sectionHint: Partial<Record<Section, string>> = { insights: 'With the arrow to the full analysis', people: 'Only for All' }
