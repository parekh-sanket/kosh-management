// Which screen tests belong to which files. The first word is the file in tests/screens, the rest is what it is started with.
// A new screen test goes in here too: tests/skills.test.ts looks after that.

const data = ['money', 'saving', 'return', 'account', 'log', 'monkey 7 50'], budgets = ['budgets', 'budgets2', 'choices', 'first'], review = ['review', 'review-days', 'review-safe', 'review-people', 'review-fit', 'review-fit long', 'review-fit hands', 'year', 'year fit']
const names = ['names'], fingers = ['touch', 'touch2', 'twice', 'closing'], moving = ['smooth', 'still'], opening = ['opening', 'host', 'update'], back = ['back'], numbers = ['analysis', 'pages'], people = ['people', 'stays', 'all'], phones = ['devices', 'android']
const rules: [files: RegExp, tests: string[]][] = [
  [/^src\/core\/(store|disk|table|sync|backup|model)\.ts$|^src\/online\/|^firestore\.rules$/, [...data, 'lists', 'years']],
  [/^src\/core\/(plan|insights)\.ts$|^src\/pages\/budgets/, [...budgets, ...numbers, 'review']],
  [/^src\/core\/(money|dates|filter)\.ts$/, ['money', 'keyboard', 'budgets', ...numbers]],
  [/^src\/core\/icons\.ts$|^src\/ui\/art\.ts$|^src\/pages\/category/, ['lists', 'choices', 'choose', ...names]],
  [/review\.tsx?$/, review],
  [/^src\/pages\/entry|^src\/ui\/keypad/, ['money', 'keyboard', 'saving', 'island', 'twice', 'choose', 'people', 'pages', ...names]],
  [/^src\/pages\/home|^src\/ui\/(tabbar|topbar)/, ['lists', 'touch', ...people, ...names, 'smooth', 'review']],
  [/^src\/pages\/(overview|analysis)|^src\/charts\/|^src\/ui\/sections/, [...numbers, ...moving, ...names]],
  [/^src\/pages\/history/, ['again', 'touch', 'touch2', 'pages', 'saving', ...names]],
  [/^src\/pages\/settings/, ['lists', 'choices', 'log', 'touch', 'update', ...names]],
  [/^src\/main|^src\/ui\/(phone|theme)/, back],
  [/^src\/ui\/(overlays|phone)/, ['island', 'saving', ...fingers, ...names]],
  [/^src\/ui\/(parts|dropdown|move|liquid|theme|app)\.tsx?$|^src\/ui\/style\.css$/, ['again', ...fingers, ...moving, ...people, 'keyboard', 'pages', 'lists', 'island', 'saving', 'review-fit', ...names]],
  [/^src\/ui\/(phone|back|install|keypad|app|overlays)\.tsx?$|^src\/ui\/style\.css$|^src\/pages\/|^tests\/devices\.ts$/, phones],
  [/^src\/ui\/(motion|flow|sweep|wave)\.ts$/, [...moving, ...fingers, 'saving', 'island', 'review-fit hands']],
  [/^src\/ui\/(sw\.js|updates\.ts)$|^vite\.config\.ts$|^index\.html$|^public\/|^src\/main\.tsx$|^package/, opening],
]
/** Everything there is, each once. */
export const every = [...new Set([...rules.flatMap(([, tests]) => tests)])]
/** These look at the finished app in `dist`. */
export const needBuild = opening
export function testsFor(files: string[]): string[] {
  const own = files.flatMap(f => /^tests\/screens\/([\w-]+)\.ts$/.exec(f)?.[1] ?? []), found = new Set([...rules.filter(([r]) => files.some(f => r.test(f))).flatMap(([, tests]) => tests), ...every.filter(t => own.includes(t.split(' ')[0]!))])
  return own.includes('lib') || files.includes('tests/phone.ts') ? every : every.filter(t => found.has(t))
}
