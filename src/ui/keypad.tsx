import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { press, typedPaise } from '../core/money.ts'
import { iPhone, layers, panel, question, room, settings } from './app.ts'
import { Liquid } from './liquid.tsx'
import { still, swallowTap } from './motion.ts'
import { AppIcon, cx, Sign, Tick } from './parts.tsx'
import { colour } from './theme.ts'

const gap = 5
/** How high a key is. On a phone that is lower than an iPhone 15 Pro all of them give a little, and on a very low one more. */
const high = () => Math.max(40, Math.round(57 - Math.min(7, -room.value / 4) - Math.max(0, (-room.value - 120) / 4)))
/** How long a screen stays open to show that it was saved. The saving itself is already done, so this is only a flash. */
export const farewell = () => still() ? 0 : 120

/** A key answers as soon as a finger touches it, so quick typing with two thumbs never loses a digit. */
const Key = ({ name, onPress, children, style }: { name: string; onPress: () => void; children: ComponentChildren; style?: object }) =>
  <span class="press" style={{ position: 'relative', height: high(), ...style }} onPointerDown={e => { if (e.button === 0) { tick(); onPress() } }}>
    <button type="button" aria-label={name} class="glass card circle title" style={{ width: '100%', height: '100%', borderRadius: 26 }} onClick={e => { if (e.detail === 0) onPress() }}>{children}</button>
    <Tap />
  </span>
/** Every phone but the iPhone vibrates when asked. Many cannot be felt when it is shorter than this. */
const tick = () => { if (settings.vibration.value && !iPhone) navigator.vibrate?.(18) }
/** An iPhone never vibrates for a website, except when a finger taps a real switch. So an unseen one lies over the key: the key types when it is touched, the switch ticks when it is let go. */
const Tap = () => iPhone && settings.vibration.value ? <label class="tap" aria-hidden="true"><input type="checkbox" tabIndex={-1} ref={el => el?.setAttribute('switch', '')} /></label> : null

/** Digits on the left. Delete, plus and Done are on the right, under the thumb. */
export function Keypad({ value, onType, title, hex = 0xA6EBC3, done = false, active = true, onReturn, onEscape }: {
  value: string; onType: (text: string) => void; title: string; hex?: number
  /** Turns the button into a tick, just before the screen closes. */
  done?: boolean
  /** Off while a text field has the keyboard. */
  active?: boolean; onReturn: () => void; onEscape: () => void
}) {
  // Two quick taps can come before the page is drawn again, so the newest text is kept here.
  const now = useRef(value), last = useRef({ onReturn, onEscape, active, own: 0 })
  now.current = value
  last.current = { ...last.current, onReturn, onEscape, active }
  const type = (text: string) => { if (text !== now.current) { now.current = text; onType(text) } }, key = (c: string) => type(press(now.current, c)), back = () => type(now.current.slice(0, -1))
  useEffect(() => {
    const open = () => layers.value.filter(l => !l.closing).length, depth = open()
    // A real keyboard works too: digits, point, plus, delete, return and escape.
    const down = (e: KeyboardEvent) => {
      if (!last.current.active || e.metaKey || e.ctrlKey || open() !== depth || panel.value || question.value || document.activeElement instanceof HTMLInputElement) return
      if (e.key === 'Enter') last.current.onReturn(); else if (e.key === 'Escape') last.current.onEscape(); else if (e.key === 'Backspace') back(); else if (/^[\d.+]$/.test(e.key)) key(e.key); else return
      e.preventDefault()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  const digit = (c: string, style?: object) => <Key key={c} name={c === '.' ? 'Point' : c} onPress={() => key(c)} {...(style ? { style } : {})}>{c}</Key>
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap, flex: 'none' }}>
    {digit('1')}{digit('2')}{digit('3')}<Key name="Delete digit" onPress={back}><Sign name="backspace" size={25} weight={1.7} /></Key>
    {digit('4')}{digit('5')}{digit('6')}<Key name="Plus, add another amount" onPress={() => key('+')}><Sign name="plus" size={22} /></Key>
    {digit('7')}{digit('8')}{digit('9')}<DoneKey title={title} hex={hex} ready={typedPaise(value) > 0} done={done} onClick={onReturn} />
    {digit('.')}{digit('0', { gridColumn: 'span 2' })}
  </div>
}

/** The key that saves. A little of the category's colour rests at the bottom like liquid. Saving sends the arrow up,
    the liquid rises after it, and then a tick is drawn on top. */
function DoneKey({ title, hex, ready, done, onClick }: { title: string; hex: number; ready: boolean; done: boolean; onClick: () => void }) {
  const h = high() * 2 + gap, tint = colour(hex), from = useRef<{ x: number; y: number }>(undefined)
  return <button type="button" disabled={!ready} class={cx('press card col glass small b', ready && 'on')} aria-label={done ? 'Saved' : title}
    style={{ gridRow: 'span 2', alignItems: 'center', justifyContent: 'center', gap: 7, overflow: 'hidden', isolation: 'isolate', color: done ? '#101012' : ready ? 'var(--background)' : 'var(--muted)', padding: 1.3, ...(ready ? { background: 'linear-gradient(var(--ink), var(--ink)) content-box, var(--glass)' } : {}), '--line': 'currentColor', boxShadow: done ? `0 0 24px color-mix(in srgb, ${tint} 55%, transparent)` : 'none' } as never}
    // When the finger lifts, also while another finger is still on a digit.
    onPointerDown={e => { from.current = { x: e.clientX, y: e.clientY } }} onPointerUp={e => { const at = from.current; from.current = undefined; if (at && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 50) { tick(); swallowTap(); onClick() } }}
    onClick={e => { if (e.detail === 0) onClick() }}>
    <Liquid h={h} level={done ? 1.06 : ready ? .13 : 0} phase={done ? 1 : 0} top={`color-mix(in srgb, ${tint} 75%, white)`} bottom={tint} spring={!done} ms={done ? 120 : 500} />
    <span class="circle" style={{ position: 'relative', height: 36 }}>
      <span style={{ gridArea: '1/1', transition: 'transform .08s ease-in, opacity .08s', transform: done ? `translateY(${-h * .6}px)` : 'none', opacity: done ? 0 : 1 }}><AppIcon name="arrow" size={30} /></span>
      <span style={{ gridArea: '1/1', transition: 'transform .12s ease-out, opacity .06s', transform: done ? 'none' : 'scale(.7)', opacity: done ? 1 : 0 }}><Tick size={32} /></span>
    </span>
    <span class="one" style={{ position: 'relative' }}>{done ? 'Saved' : title}</span>
  </button>
}
