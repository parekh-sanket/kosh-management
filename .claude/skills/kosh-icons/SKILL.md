---
name: kosh-icons
description: Draws icons in the exact style of Kosh Management, the open-source expense manager, with a fine rounded line on a 24 by 24 grid and a soft coloured glow behind it. Use when adding, changing or reviewing an icon for a category, person, way to pay, tab or button in Kosh, when the Kosh app icon is needed, or when someone wants icons in the Kosh style for another project.
---

# Kosh icons

Every icon is drawn by hand as a short line of text. There is no icon library, no font and no image file. Do not add one, do not paste paths from an icon set, and do not copy Apple's SF Symbols: only the *names* look like theirs.

In the Kosh project the code is in `src/`. When this skill came as a ZIP, the same files are in `source/src/` next to this file.

## How one is made up

`art` in `src/ui/art.ts` holds each icon as `[back, line, solid?]`:

| Part | What it is |
|---|---|
| `line` | The drawing. No fill, round ends and corners, in the text colour |
| `back` | The shape that glows in the category's colour, behind the line. Empty `''` gives the usual soft circle at the bottom right |
| `solid` | Rare: a part filled with the text colour. Only `appearance` and `suggested` have one |

`AppIcon` in `src/ui/parts.tsx` adds the line width, the glow and the colours. Never put a colour or a line width in a drawing.

### The drawing language

Capitals only, one space between everything, coordinates from the top left of a 24 by 24 grid.

| Step | Means |
|---|---|
| `M x y` | Start here |
| `L x y` | Straight line to |
| `C x1 y1 x2 y2 x y` | Curve to `x y` |
| `Z` | Close the shape |
| `O x y r` | Circle: centre and radius |
| `R x y w h r` | Rounded box: corner, size, corner radius |

`H`, `V`, `A`, `Q`, `S`, `T`, small letters and commas do not work.

## The style

1. **One everyday thing**, from the side people know it by: a car from the front, a scooter or a shoe from the side. No scenes, no letters, no brand logos.
2. **Fill the grid.** Usually from about 3.5 to 20.5 both ways, and about 17 wide and 17 high. Never outside 2 to 22. A round thing may be a little bigger than a square one, so they look equal.
3. **Few steps.** Most have about 11, none more than 22. If a detail is gone at 18 pixels, leave it out.
4. **Room between lines.** At least 2.5 between two lines side by side, or they grow together when small.
5. **Soft corners.** `R` with a radius of 2 to 3.5 for boxes, `C` for bends. Sharp corners only where the thing has them, like a roof.
6. **Dots are tiny lines**, as in `M 9.7 11 L 9.7 11.4`. The round ends make the dot.
7. **Numbers with one decimal at most**, and halves where possible.
8. **Middle at 12.** What is the same on both sides is mirrored around x = 12: the partner of x is 24 - x.

### The glow

- Most often the right half of the main shape, cut straight at x = 12, as if light falls on it. `basket`, `fork.knife` and `heart` do this.
- Or the lower part, when the thing has one: `car`, `tram`, `creditcard`.
- It follows the line exactly, so reuse the same points. It never sticks out.
- For an icon that is only picked now and then, `''` is fine and usual.

### An example

```ts
'basket': [
  'M 12 9.5 L 21 9.5 L 19 20 L 12 20 Z',                       // back: the right half of the basket
  'M 3 9.5 L 21 9.5 L 19 20 L 5 20 Z '                         // line: the basket
  + 'M 7.5 9.5 L 10.5 4 M 16.5 9.5 L 13.5 4 '                  // the handle
  + 'M 9.5 13 L 9.8 16.5 M 14.5 13 L 14.2 16.5'],              // two slits
```

In the file each icon is on one line, without comments.

## Adding one

1. **Look first.** `node .claude/skills/kosh-icons/scripts/icons.ts list` names every icon there is, and `search bike` finds one by a word. Maybe one only needs another word in `src/core/icons.ts`.
2. **Draw it** in `art` in `src/ui/art.ts`, next to related ones. Name it in small letters, with a dot between words.
3. **Let people pick it.** In `src/core/icons.ts`:
   - add the name to the right group in `iconGroups`, next to what is like it. That is also the order people see;
   - add its words to `meaning`: everyday English first, then the Hindi and Gujarati words people type in English letters (`petrol`, `kirana`, `dawai`), and shops or apps it is used for. **The first words count most.** Put what only this icon is about first, and words it shares with another icon last, or it takes that icon's place;
   - try it: `icons.ts search bike` shows what people get. The icon they expect must still be first.
   - For a person or a way to pay, also add it to `peopleIcons` or `paymentIcons` in `src/core/model.ts`, with its words in the list below it.
4. **Check it:**
   ```sh
   node .claude/skills/kosh-icons/scripts/icons.ts check
   node .claude/skills/kosh-icons/scripts/icons.ts search a word
   node .claude/skills/kosh-icons/scripts/icons.ts sheet the.name scooter
   ```
   From a ZIP: `node scripts/icons.ts ...`. It needs Node 22.18 or newer.
   `check` finds mistakes in the text of a drawing. It cannot see whether it looks good: the rules about size, steps, room and glow are yours to judge.
5. **Look at the picture.** `sheet` prints where the PNG is. Name a related icon too, to compare with. To choose between two ideas, add both under a name of their own for a moment. Open it and compare with the known icons in it. Ask yourself:
   - Do I know what it is at 18 pixels, without the name?
   - Is it as heavy and as big as the others?
   - Does the glow stay inside, and does it look right in both looks?

   Change it and look again until all three are yes. The first try is rarely the best one.
6. In the project, run `npm run check` and `npm test`.

**Never rename or remove an icon.** Its name is stored with people's categories. Improving a drawing is fine.

### Small signs

Arrows, a cross, a plus and other marks on buttons are in `signs`, in the same file. They have only a line, are used through `Sign`, and are not for categories.

## Colours

An icon has no colour of its own. A category has one of the 10 in `palette` in `src/core/model.ts`, and `colour()` in `src/ui/theme.ts` turns it into the right one for the light and the dark look. The full list is in the skill `kosh-design`.

## The app icon

The drawing is `assets/app-icon.svg`: a glass ball half full of blue liquid, a white rupee sign, on near black. It fills the whole square, because the iPhone rounds the corners itself.

After a change, make these PNG files from it, without transparency: `public/icon-512.png` (512), `public/icon-192.png` (192) and `public/kosh-icon-180.png` (180). People who already have the app on their Home Screen see a new icon only after adding it again. Another app or a copy of this one should have an icon of its own.
