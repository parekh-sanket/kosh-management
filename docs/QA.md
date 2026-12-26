# QA notes

What was checked for a new feature, and every problem that was found. Newest first.

## Closing without lag (26 December 2026)

Measured frame by frame, also with a slowed down processor, and in Apple's engine. `tests/screens/closing.ts` checks it: the version before failed 8 of the first 14 checks.

| # | Problem | Result |
|---|---|---|
| 1 | Springs were written as `linear()` with many points. Apple's engine then moves things on the same thread as all other work, so they stop when it is busy | Written as `cubic-bezier`, which it moves by itself. In a test with the thread blocked for 0.9 s, these went on |
| 2 | Opening another category within 0.4 s after closing gave an invisible page, and Home did not answer. New since the round below | Fixed |
| 3 | The add page was cut away, became an empty slab, and white when it came from + | It gets smaller and fades in one piece |
| 4 | With the keyboard open it closed into the wrong place | It closes at its full height |
| 5 | Settings and other pop-ups shot off, crawled, and were taken away before they were out of sight | They get quicker, and are gone first |
| 6 | A pulled pop-up ignored how fast the finger was, and the page behind stayed dark | It goes on at that speed, and it gets lighter behind it |
| 7 | The screen flashed bright when one pop-up took the place of another | It stays dark |
| 8 | Menus and questions vanished without movement, and the words of the saved notice were cut off | They get smaller while they fade, and the words go first |
| 9 | The saved notice could not be swiped away | Fixed |
| 10 | Going back in Settings started at the top again | It is where you left it |
| 11 | The light behind the add page was made while it opened | Made ahead, one colour at a time, with fewer steps |
| 12 | Found while testing: the white shape behind the chosen tab could have come apart in place and width with the new springs | One movement for both |
| 13 | Found while testing: after pulling a pop-up a little and letting it go back, X no longer faded what is behind it, and a very quick flick did nothing | Fixed |

Not measured on a real iPhone.

## Movement everywhere (26 December 2026)

`tests/screens/still.ts` does 45 things and reports every change of the screen without movement. `tests/screens/saving.ts` checks that the flight of a saved amount never delays, hides or loses anything: quick ones one after another, Undo, leaving in the middle, from every page, animations off and very slow. Expenses are stored at the tap on Done, as before.

| # | Problem | Result |
|---|---|---|
| 1 | After Done the page was cut away, and the total had changed already behind it | The amount flies to its category, the page closes into that card, and then the totals change |
| 2 | Without movement: another tab, another person, another month or filter, Show all, the note going above the keyboard, the search field, the pages of a calendar, Undo, something new in a list | All move now |
| 3 | The typed amount was shown twice at the start of its flight | Found while testing, fixed |
| 4 | On an iPhone the page waited for the keyboard before making room | Fixed. It remembers the height of last time |

## A round for everything that can be touched (26 December 2026)

Four ways of looking, because the earlier tests only checked what was already known:

- **Random fingers** (`tests/screens/monkey.ts`): taps, holds, drags, swipes, typing, second fingers, interruptions, by chance. After every few, nothing may be stuck, hidden, on top of something else or lost. It finds the vanishing card in the version before the fix, and nothing in this one.
- **Double taps and second fingers** (`tests/screens/twice.ts`): each check failed first, then passed.
- **Apple's engine**: the main pages in WebKit, which the iPhone uses too.
- **A second pair of eyes** read all the code that answers touches.

| # | Problem | Result |
|---|---|---|
| 1 | Tapping a suggested note while typing did nothing | Fixed |
| 2 | Tapping an icon while searching for one did not choose it | Fixed |
| 3 | A double tap on X opened Settings, which is behind it | Fixed |
| 4 | A double tap on a category also typed a digit, or opened the keyboard | Fixed |
| 5 | A double tap on Delete or Cancel opened the expense behind the question. The same beside a menu | Fixed |
| 6 | A double tap on another tab went back to the first person and dropped the filters | Fixed |
| 7 | Adding a person or a way to pay on an iPhone: the page shrank to half with no keyboard | Fixed. Tap Name to type |
| 8 | A page pulled down while a second finger touched the screen stayed hanging | Fixed |
| 9 | Sliding after holding an expense also swiped its line open, behind the menu | Fixed |
| 10 | The page behind blinked when one pop-up followed another | Fixed |

## Keyboard, holding, deleting, rolling digits and vibration (26 December 2026)

### Is older data safe?

Nothing that stores, counts or copies expenses was changed. Only what you see and touch is different, plus one new setting (Vibration).

### Problems found

| # | Problem | Result |
|---|---|---|
| 1 | The note was hidden behind the keyboard of an iPhone | Fixed. The page now follows exactly the part of the screen that can be seen, and keeps checking while you type |
| 2 | A held card jumped onto the first card, and stayed there when the phone did not tell that the finger was gone | Fixed. It stays under the finger, and is always put back |
| 3 | A hold stopped by the phone (a call, a system gesture) still opened the Home choices, or the add page when the finger was lifted | Fixed. Nothing opens |
| 4 | Going from the note back to the amount squeezed the keypad for a moment | Fixed |
| 5 | The cards on Home moved behind an open page when the keyboard came | Fixed |
| 6 | A page could stay pushed up after typing | Fixed |
| 7 | On a small phone the bottom bar covered the search field of History while typing | Fixed. The bar steps aside, and the results show |
| 8 | A removed category, person, budget or expense was gone without any movement | Fixed. It is swiped away and the others close the gap |
| 9 | Lists and questions vanished at once | Fixed. They fade out |
| 10 | Removing something while another row was held could stop the list from working | Fixed |
| 11 | Digits that were there already rolled again with every key | Found in the first round, fixed |

### Known limits

- Tested in Chrome at iPhone size with an imitated iPhone keyboard, not on a real iPhone.
- An iPhone does not let websites vibrate. The keys use the tick of a real switch instead, which comes when the finger is lifted. Developers report that iOS 26.5 blocks some ways of doing this, so it may not work on every version.

## Budgets with a start, an end or their own dates (25 December 2026)

### Is older data safe?

- The same data was opened in the version before this feature and in this one: 20,792 answers compared (what is left, warnings, Home cards, "Can I buy it?", ideas, backups). All equal.
- The old version was used in a browser, then updated to the new one in place. Expenses and budgets stayed the same.
- Hundreds of random changes, moves, ends and stops: no month before the change ever moved.

### Problems found

| # | Problem | Result |
|---|---|---|
| 1 | Moving a budget to another category or person also moved it in earlier months | Fixed. The old budget stays for the earlier months |
| 2 | Changing the amount of a budget with a planned change or an end removed that plan | Fixed. It counts until the planned change, unless you choose otherwise |
| 3 | Opening a one-month amount under Coming up and saving it made it count for ever | Fixed. It stays one month |
| 4 | Choosing Own dates on a monthly budget ended the monthly one | Fixed. Both stay, and the page says so |
| 5 | Changing the length for a limited time ended the old budget for good | Fixed. It comes back afterwards |
| 6 | Changing dates that were over into a monthly budget removed the finished one | Fixed. It stays under Finished |
| 7 | Deleting a budget with a gap this month did not offer to keep earlier months | Fixed. It offers to stop |
| 8 | Deleting a finished budget did not say that earlier months lose it | Fixed. The question says so |
| 9 | Tapping "Ends after" under Coming up opened the month after the end | Fixed. It opens the current amount |
| 10 | "Then ₹40,000 again" was shown for an amount that was never there before | Fixed |
| 11 | The keypad was cut off on small phones | Fixed. The small chart is hidden there |
| 12 | Picking only an end for a budget you already have did nothing | Fixed. It ends after that month |

### Known limits

- Earlier amounts were not stored before this version, so older months show the amount a budget had when it was updated.
- If two phones change the same budget while offline, the newest change wins, as with everything else.
- A backup that contains a budget with its own dates needs this version or a newer one to open.
- Tested in Chrome at iPhone size, not on a real iPhone.
