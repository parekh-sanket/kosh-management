import { readFileSync, writeFileSync } from 'node:fs'
import { openPhone } from '../tests/phone.ts'
// Makes public/opening*.png, which an iPhone shows from the tap on the icon until the page is there: a photo of how index.html begins.
// Every size of iPhone needs its own, and without one the screen is black for a moment. An Android makes its own from the manifest.
// Run it after changing #wait in index.html. `npm run dev` must be running. `node scripts/opening-picture.ts others` leaves the first one alone.
const sizes = [[393, 852, 3], [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [390, 844, 3], [414, 896, 2], [414, 896, 3], [428, 926, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3]] as const
const place = new URL('../index.html', import.meta.url).pathname, whole = readFileSync(place, 'utf8'), page = whole.replace(/<script.*<\/script>/, '').replace('</style>', '#wait * { animation: none !important } #wait span { opacity: 0 }</style>')
const name = (w: number, h: number, s: number) => w === 393 ? 'opening.png' : `opening-${w * s}x${h * s}.png`
const p = await openPhone('http://127.0.0.1:5180/?demo')
await p.run(`document.documentElement.innerHTML=${JSON.stringify(page.slice(page.indexOf('<head>'), page.indexOf('</html>')))}`)
for (const [width, height, scale] of sizes) {
  if (width === 393 && process.argv[2] === 'others') continue
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: true }); await p.wait(400)
  await p.snap(new URL(`../public/${name(width, height, scale)}`, import.meta.url).pathname)
}
await p.close()
const links = sizes.map(([w, h, s]) => `  <link rel="apple-touch-startup-image" href="./${name(w, h, s)}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${s})">\n`).join('')
writeFileSync(place, whole.replace(/(  <link rel="apple-touch-startup-image".*\n)+/, links))
