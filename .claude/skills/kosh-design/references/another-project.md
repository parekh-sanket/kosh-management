# The Kosh look in another project

For when someone wants the same theme outside of Kosh. Copy the real files instead of rebuilding them from a description: that is the only way to get exactly the same.

## Any web page: start from the starter

`assets/starter` in this skill is a finished example, a water tracker, without a framework or a build step. It works from a server and as a file.

| File | What it is |
|---|---|
| `style.css` | The whole look, the same file as `src/ui/style.css`. Do not change it |
| `kosh.js` | Colours, icons, springs, the light behind the page and the liquid, as `window.kosh`. Do not change it |
| `index.html`, `page.css`, `page.js` | The example. Change these |

From a ZIP all five are there. In the Kosh project run `npm run skills` first, and take the folder `skill-zips/starter`: `style.css` and `kosh.js` are made from the real code, so they are always the same as the app.

`page.js` shows how to do each thing:

- `kosh.setPace(1)` once, or things move with a plain curve.
- The light and the dark look: `color-scheme` and `data-look` on `<html>`.
- On a computer: the classes `desk` and `short` and the variable `--zoom` draw the phone around it.
- `kosh.paintGlow(hex, dark)` paints the light on `<canvas class="glow">`. Glass on plain black looks flat without it.
- `kosh.tile(name, hex, size)` and `kosh.icon(name, hex, size)` give an icon as text for `innerHTML`.
- `kosh.wave(...)` with `kosh.glide(...)` is the liquid.

The title of a page is `.display.b`. The one big button at the bottom is in `index.html`, with its size in `page.css`.

## With Preact or React

Copy `src/ui/style.css`, `src/ui/motion.ts`, `src/ui/art.ts`, `src/ui/theme.ts` and `src/ui/wave.ts`, and from `src/ui/parts.tsx` the pieces you need. These lean on nothing else: `cx`, `AppIcon`, `Sign`, `Chevron`, `Tick`, `IconTile`. The others use the Kosh store in some places; take that part out.

In React, write `className` instead of `class`, or keep Preact's own way of reading JSX.

## With something else, such as SwiftUI or Flutter

Take the numbers from the tables in SKILL.md: colours, text sizes, corners and spaces. The springs are those of SwiftUI: `.smooth` has no bounce, `--snappy` 0.15, `--lively` 0.22, `--springy` 0.37. Use the system's own glass when it has one.

## What to change

The code is under the Apache License 2.0: put a copy of `LICENSE` and `NOTICE` from the Kosh project with what you copy, and say what you changed.

Give the new app its own name and app icon. "Kosh Management" and the glass ball with the rupee sign belong to this app.
