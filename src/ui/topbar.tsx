import type { ComponentChildren, RefObject } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { unsafe } from '../online/account.ts'
import { present } from './app.ts'
import { Settings } from '../pages/settings.tsx'
import { Button, IconButton, Scroll } from './parts.tsx'

/** The page's title and total in small, for when the big ones have scrolled away. A tap goes back to the top. */
export interface Compact { title: string; amount: string }

/** The same first row on every tab: settings on the left, the page's own item on the right. */
export const TopBar = ({ compact, toTop, children }: { compact?: Compact | undefined; toTop?: () => void; children: ComponentChildren }) =>
  <div class="row" style={{ gap: 8, padding: 'calc(var(--top) + 7px) 16px 7px', minHeight: 'calc(var(--top) + 58px)', flex: 'none', position: 'relative' }}>
    <span style={{ position: 'relative', flex: 'none' }}><IconButton name="Settings" icon="settings" onClick={() => present(close => <Settings close={close} />)} />
      {unsafe() && <span class="unsafe" role="img" aria-label="No copy online" style={{ position: 'absolute', right: 1, top: 1, width: 10, height: 10, borderRadius: 5, background: 'var(--over)', pointerEvents: 'none' }} />}</span>
    {compact ? <Button class="col grow fade" style={{ height: 44, justifyContent: 'center', paddingLeft: 4 }} onClick={() => toTop?.()}><span class="caption m one">{compact.title}</span><span class="b one">{compact.amount}</span></Button> : <span class="grow" />}
    {children}
  </div>

/** A page that scrolls underneath its bars. Once the big total is out of sight, the bar shows a small one. */
export function ScrollPage({ compact, right, children, scroller }: { compact: Compact; right: ComponentChildren; children: ComponentChildren; scroller?: RefObject<HTMLDivElement | null> }) {
  const own = useRef<HTMLDivElement>(null), at = scroller ?? own, [step, setStep] = useState(0)
  return <div class="fill"><Scroll scroller={at as RefObject<HTMLDivElement>} onStep={setStep} top={<TopBar compact={step === 2 ? compact : undefined} toTop={() => at.current?.scrollTo({ top: 0, behavior: 'smooth' })}>{right}</TopBar>} bottom={<div class="under-tabs" style={{ height: 'calc(76px + var(--bottom))' }} />}>{children}</Scroll></div>
}
