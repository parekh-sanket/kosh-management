# Movement in Kosh

A movement shows where something comes from or where it went. If it does neither, leave it out. **Nothing ever waits for it:** save first, move after.

## Which one to use

| What happens | Use | From |
|---|---|---|
| A pop-up opens or closes | Nothing: `present` does it | `src/ui/app.ts` |
| Something is pressed | Nothing: `Button` does it | `src/ui/parts.tsx` |
| Something is deleted | `sweep(id, change)` on what has a `data-key` | `src/ui/sweep.ts` |
| A list gets something new, or another order | `arrange(change)` | `src/ui/sweep.ts` |
| Another month, person or choice | `useEnter(key, way)` | `src/ui/flow.ts` |
| A card gets longer | `stretch(el, change)` | `src/ui/flow.ts` |
| One thing gets another place | `useGlide(ref, key)` | `src/ui/flow.ts` |
| "Here it is" | `land(el)` | `src/ui/flow.ts` |
| A total changes | `Amount` with `roll` | `src/ui/parts.tsx` |
| A number or level goes to a new value | `glide(from, to, ms, set)` | `src/ui/motion.ts` |
| Money in a budget | `Pour` | `src/ui/liquid.tsx` |
| Something shows or goes, softly | `animation: in calc(.3s * var(--pace))`, and `out` | `src/ui/style.css` |
| Something grows out of a button | `boxOf(button)` for where it is, then `el.animate(…, moves(ms))`, as in `src/pages/review.tsx` | `src/ui/app.ts` |
| A finger holds something | `useHold(ms, run)` | `src/ui/motion.ts` |

## Making one of your own

```ts
if (still()) return                                              // switched off, or reduced motion
const from = place(el)                                           // where it is right now, also halfway
el.animate([from, { transform: 'none', opacity: 1 }], moves(260))
```

```css
.yours .leaf { animation: yours-leaf calc(.4s * var(--span)) var(--smooth) both; }
@keyframes yours-leaf { from { transform: translateY(12px); opacity: 0; } }
```

1. Only `transform` and `opacity`. An iPhone does those by itself, and they stay smooth.
2. Springs times `var(--span)`, fades times `var(--pace)`, waiting with `pause(ms)`. Then the speed in Settings works, also "off".
3. Short: a press .2, a small change .25, a pop-up .4 seconds. What closes is quicker than what opens.
4. It can be interrupted at every moment. Start from `place(el)`.
5. With `still()` everything is at its end at once, and nothing is missing.
6. Put the name of your part in front of a class and of its `@keyframes`. Both are shared by the whole app.
7. Many things at once: let them start one after another by .03 to .3 seconds, never all together.
8. Nothing repeats for ever, but for a small light that says something is there.

## Pictures that tell something

`src/pages/review.tsx` has a ball that fills, glasses, a scale, a calendar that lights up, a medal and a target. Icons drop in with `.drop`, amounts count up with `glide`. It is the place to look for a page that may be more playful. Everywhere else, stay calm.

## Check it

- `npm run ready -- smooth still` watches every frame for jumps, also when interrupted.
- Settings, Animations: the slowest, and off.
- Tap it twice quickly, and close it halfway.
