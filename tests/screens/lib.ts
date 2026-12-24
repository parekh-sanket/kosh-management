import { mkdirSync } from 'node:fs'
import { openPhone, type Phone } from '../phone.ts'
export { openPhone }
/** Pictures of what was on the screen end up here. */
export const S = new URL('../../node_modules/.pictures/', import.meta.url).pathname, U = 'http://127.0.0.1:5180/'
mkdirSync(S, { recursive: true })
export const scroll = (p: Phone, y: number) => p.run(`(()=>{const s=[...document.querySelectorAll('.scroll.fill')].at(-1);s.scrollTop=${y}})()`)
export const ok = (name: string, good: unknown, more: unknown = '') => console.log(good ? '  ok ' : 'FAIL ', name, good ? '' : more)
export const step = async (p: Phone, name: string, f: () => Promise<any>) => { try { await f() } catch (e) { console.log('FAIL ', name, String(e).split('\n')[0]); await p.snap(`${S}fail-${name.replaceAll(' ', '_')}.png`) } }
