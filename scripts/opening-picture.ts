import { readFileSync } from 'node:fs'
import { openPhone } from '../tests/phone.ts'
// Makes public/opening.png, which an iPhone shows from the tap on the icon until the page is there: a photo of how index.html begins.
// Run it after changing #wait there. `npm run dev` must be running.
const p = await openPhone('http://127.0.0.1:5180/?demo'), page = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script.*<\/script>/, '').replace('</style>', '#wait * { animation: none !important } #wait span { opacity: 0 }</style>')
await p.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 3, mobile: true })
await p.run(`document.documentElement.innerHTML=${JSON.stringify(page.slice(page.indexOf('<head>'), page.indexOf('</html>')))}`); await p.wait(400)
await p.snap(new URL('../public/opening.png', import.meta.url).pathname)
await p.close()
