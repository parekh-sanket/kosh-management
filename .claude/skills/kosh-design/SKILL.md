---
name: kosh-design
description: The complete look of Kosh Management, the open-source expense manager, black and white with liquid glass, soft pastel colours, iPhone springs, and its shared components. Use when building or changing any screen, component, chart, colour, text or animation in Kosh, when reviewing one, or when someone wants the same theme in another app or page.
---

# Kosh design

Black and white, liquid glass, and very little on the screen. Colour belongs to the user's own things: categories, people and money that is over. It should feel like a calm iPhone app that answers at once.

In the Kosh project the code is in `src/`. When this skill came as a ZIP, the same files are in `source/src/` next to this file. **The code is right** when it differs from this text.

| For | Read |
|---|---|
| Colours, sizes, glass, movement | This file, and `src/ui/style.css`, `src/ui/theme.ts`, `src/ui/motion.ts` |
| Every shared component, and recipes for pages | [references/components.md](references/components.md) |
| Every animation, when to use it, and making one | [references/motion.md](references/motion.md) |
| The same look in another project | [references/another-project.md](references/another-project.md) |
| Icons | The skill `kosh-icons`, or `src/ui/art.ts` when you do not have it |

## Rules

1. **Dark first**, and always check the light look too.
2. **Use what is there.** Each thing exists once, in `src/ui`. Never build a second button, card, drop-down or pop-up. If something is missing, add it to `src/ui` so that every page can use it.
3. **No colours, sizes or shadows of your own.** Use the variables and classes below.
4. **Nothing moves under a finger.** Typing a number or picking something must not push other things around. Keep room for text that comes and goes.
5. **One hand.** What you do most is at the bottom right. Touch areas are at least 38 high, better 44.
6. **Fast.** A tap answers at once. Save first, animate after. No spinners.
7. **Amounts, never the number of expenses.** The rupee sign and the paise are quiet, the rupees are what you read.
8. **Simple words.** "Left", "Over", "Save". No jargon, no exclamation marks. Everyone together is always called "All".
9. **Budgets are never added up.** The one for All is its own.
10. **No libraries** for looks, icons, charts or movement.

## Colours

Every colour has a light and a dark value, written as `light-dark(light, dark)`.

| Variable | Light | Dark | For |
|---|---|---|---|
| `--background` | `#f1f1f3` | `#060607` | Behind everything |
| `--ink` | `#101012` | `#f7f7f8` | Text, lines, the chosen thing |
| `--muted` | `#5c5c64` | `#a4a4ac` | Less important text |
| `--over` | `#cc2f2f` | `#ff7a7f` | Over budget, deleting. Nothing else is red |
| `--glass` | `rgb(240 240 243 / .55)` | `rgb(56 56 58 / .36)` | Cards |
| `--inner` | `rgb(255 255 255 / .6)` | `rgb(255 255 255 / .075)` | Tiles on a card |
| `--frost` | `rgb(238 238 241 / .62)` | `rgb(50 50 52 / .5)` | Glass over things that scroll |
| `--edge` | `#fff` | `rgb(255 255 255 / .22)` | The light on the rim of glass |

`ink(.3)` from `src/ui/theme.ts` is the text colour at 30%.

### The 10 colours for categories and people

A category stores the light one. `colour(hex)` gives the full colour in both looks, `surface(hex)` a breath of it for the background of a card.

| | Light, stored | Dark |
|---|---|---|
| Peach | `0xFFC2A0` | `0x74D3FF` |
| Yellow | `0xFFDF8C` | `0xB8C7E6` |
| Mint | `0xA6EBC3` | `0x74E6B0` |
| Teal | `0x9EE4E2` | `0x5FDCD6` |
| Blue | `0xA9CFFF` | `0x82AEFF` |
| Violet | `0xC5B4FF` | `0xA695FF` |
| Orchid | `0xE6BBFB` | `0xD19CFF` |
| Pink | `0xFFB0D2` | `0xF7A3DC` |
| Coral | `0xFFA9A6` | `0xFF9CC2` |
| Grey | `0xD8DAE0` | `0x9AA3B5` |

The dark ones are cooler on purpose: yellow, orange and red turn muddy on black. So peach is light blue in the dark look: do not put it next to blue or teal when the difference matters. Always go through `colour()`, never write one directly.

## Text

The system font (San Francisco on an iPhone). Small and light: the only bold is `.b`, weight 510.

| Class | Size | For |
|---|---|---|
| `.display` | 30 | A big amount |
| `.title` | 22 | The title of a pop-up |
| `.heading` | 17 | The title of a card |
| `.body` | 15 | Text. Also the usual size without a class |
| `.small` | 13.5 | The second line |
| `.caption` | 11.5 | The smallest there is |

`.m` is muted, `.red` is over, `.one` keeps it on one line, `.two` on two. Amounts go through `Amount` or `money()`: `₹1,08,571`, in Indian groups.

## Shape and space

- Corners: `.card` 26, `.tile` 20, `.pill` fully round, a pop-up 34 at the top. An icon tile rounds 0.32 of its size.
- Pages keep 16 to the sides, a card has 18 inside. Between cards 10, in a row 6 to 14.
- The size to design for is an iPhone 15 Pro, 393 by 852, with 59 for the clock (`--top`) and 34 for the home bar (`--bottom`). It must also fit every phone in `tests/devices.ts`, from 320 wide, without changing anything there: `across(width)` for widths, `room` for heights, both in `src/ui/app.ts`.
- Lay out with `.row`, `.col`, `.grow`, `.grid2` and `.grid3`.

## Glass and liquid

| Class | Use |
|---|---|
| `.glass` | A card on the page. A thin line of light runs around its edge |
| `.inner` | A tile or button on a card |
| `.frost` | Floats over what scrolls, and blurs it |
| `.on` | The chosen one: white on black turned around |
| `.lit` | The chosen one in a list or menu |

- Glass needs light behind it. `Glow` paints that once behind each page, tinted when the page is about one category.
- A category card is tinted: ``linear-gradient(${see(surface(hex), .72)}, ${surface(hex)}), var(--glass)`` as its background.
- `.lit` is for things on a card or in a list. On a `.glass` card it draws a second rim, so take the first away with `.rim`.
- A card with liquid in it needs `overflow: hidden`, so the liquid follows its corners.
- Do not put `.frost` in `.frost`, and do not blur inside a pop-up: a phone draws it with a hard edge.
- **Money is liquid.** What is left of a budget is `Pour`: it is poured in when it shows, and falls as you spend. Over budget is an empty glass with a red shade.

## Movement

Everything uses the springs from `src/ui/motion.ts`, the same as SwiftUI's. They are `cubic-bezier` curves on purpose: an iPhone moves those smoothly by itself, but not `linear()` with many points. For the same reason, move with `transform` and `opacity`, not with `clip-path`, `width` or `height`. What closes gets quicker, and is out of sight before it is taken away. Everything can be interrupted: start from where it is right now (`place`, `useLeaving` in `src/ui/motion.ts`), never from where it should have been. What a finger pulls comes along with it.

| Variable | For |
|---|---|
| `--smooth` | Pop-ups, things that draw themselves |
| `--snappy` | Menus, small changes |
| `--lively` | Things that change place |
| `--springy` | Letting go of a button |

In CSS, multiply times by `var(--span)` for springs and `var(--pace)` for fades, so the speed setting works. Numbers glide with `glide()`. Everything also has to work with reduced motion. Which movement to use for what is in [references/motion.md](references/motion.md).

## Before it is done

Look at it at 393 by 852 **and** 375 by 667, dark and light. Tap everything. Did anything jump, get cut off or answer late? In the Kosh project, go on with the list in the skill `kosh-test`, and run `npm run ready`.
