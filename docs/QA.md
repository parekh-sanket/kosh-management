# QA notes

What was checked for a new feature, and every problem that was found. Newest first.

## Typing a note, and staying with one person (26 December 2026)

Nothing that stores, counts or copies expenses was changed. `tests/screens/keyboard.ts` looks at every frame, with four sizes of keyboard; `tests/screens/stays.ts` does everything as Home, Wife, Me and All.

| # | Problem | Result |
|---|---|---|
| 1 | Tapping the note made the whole page about half as high at once, before the keyboard was there: a black flash, and then everything had moved | The page keeps its size. The keyboard slides over the keypad, and the note goes up only by what is missing |
| 2 | The same flash in every pop-up with a text field | The pop-up goes on behind the keyboard, and only Save glides up |
| 3 | Leaving Kosh for a moment, as for paying in another app, went back to Me | The person stays, also after closing Kosh |
| 4 | Choosing someone on the add page and tapping Done went back to the person from before | The app stays with the person you chose |
| 5 | Tapping an open tab twice went back to Me | It only clears the filters |
| 6 | "Can I buy it?" for All chose whoever had the most room | The person Home shows, when they have that category |
| 7 | The tick beside the note came and went without any movement, and searching for an icon jumped to the top | Both move |

Known limit: tried with an imitated iPhone keyboard, not on a real iPhone.

## An empty screen while opening (26 December 2026)

Seen on an iPhone: now and then 5 or 6 seconds of nothing. `tests/screens/opening.ts` opens the finished build with slow, broken and no internet, with files missing, and during an update.

| # | Problem | Result |
|---|---|---|
| 1 | When the phone had cleaned up the stored files of the app, every opening after that waited for the internet, because nothing put them back | The page is part of what the phone keeps in another place, and missing files are put back in the background |
| 2 | With a file missing and a newer version online, the screen stayed empty until the next opening | It fetches the new version and goes on by itself |
| 3 | A new version started the app again while you were leaving it. An iPhone stops everything then, so you could come back to an empty screen. Suspected, it cannot be tried without an iPhone | Only when you come back after 5 minutes or more, or at the next opening |
| 4 | The database not answering the first time meant an empty screen for good | Asked again after 1.2 seconds |
| 5 | Nothing was drawn until everything was ready | After a quarter of a second there is a small picture, and after 5 seconds a sentence |

| 6 | The waiting picture lay under the empty page of the app as soon as the styles had loaded | On top now, tested by what is really at that place |
| 7 | When the storage never answered, it waited for good | Starts again by itself once, and after 9 seconds there is an "Open again" button |
| 8 | A part of the app or its styles missing, without internet or with another version online | It only starts complete, and tries again by itself |

The activity log in Settings now says how long each opening took, and which part of it.

## Looking for what nobody reported yet (26 December 2026)

Three separate reviews of the code, and every number of Overview and Analysis against a recount that shares nothing with the app (`tests/analysis.test.ts`: 3,120 comparisons and 400 times Overview, on days such as the 31st, 29 February and New Year; `tests/screens/analysis.ts`: what is really on the screen).

| # | Problem | Result |
|---|---|---|
| 1 | No wrong number was found in Overview or Analysis | |
| 2 | Analysis said "Both counted from day 1 to 1" on the first, and "average of 0 months" for someone who just started | Said in normal words |
| 3 | A budget for its own dates: a day still to come became today | It stays the day that was tapped |
| 4 | With only one person, Home did not show the budget for all spending | It does |
| 5 | A category deleted while History showed it left "Unknown" and ₹0 | History shows everything again |
| 6 | Changing a budget or an order on a new phone before signing in brought old names back on every phone | What came with the app and was never touched no longer counts as a change |
| 7 | When the phone stopped answering while saving, the expense was on the screen but never stored, without a word | Tried again after 6 seconds, and then it says "Not saved" |
| 8 | A copy online that was due while the app was away waited until the next change | It is made when you come back |
| 9 | A hidden category added again on another phone stayed hidden | It is shown again |

## Every movement, also halfway (26 December 2026)

`tests/screens/smooth.ts` watches everything that moves frame by frame, in 42 situations, most of them interrupted halfway by a quick finger. It reports jumps, what vanishes while it can still be seen, and what is not moved with `transform` and `opacity`. The first run found about 20 situations with a problem.

| # | Problem | Result |
|---|---|---|
| 1 | A pop-up, menu, question or the add page that was closed while it still opened jumped to fully open first, up to 680 px in one frame | It leaves from where it is |
| 2 | The add page opened again while it closed: it blinked | It grows again from where it is |
| 3 | Back in Settings while a page still came in: it jumped 257 px | It turns around |
| 4 | Swiping back from the left edge in Settings moved nothing until the finger was gone | Both pages come along with the finger |
| 5 | Pulling the add page down moved nothing until the finger was gone | It comes along, and goes back when it is not pulled far |
| 6 | The white shape behind a choice jumped when another one was tapped quickly | It goes on from where it is |
| 7 | The saved message changed its width and height on the way, which an iPhone has to lay out again each time | Only its shape is scaled |
| 8 | Another tab, month or filter blinked to black first | It starts lighter |
| 9 | Found while testing: a white box behind the saved message, and the Settings menu took no taps for 0.4 s after going back | Fixed, both have a test |

Still with a changing height, on purpose: a card that gets longer or shorter, because what is below has to make room, and bars of a chart. Not measured on a real iPhone.

## Swiping to the next person (26 December 2026)

Swipe up or down on the name at the top right. `tests/screens/people.ts` checks it on every page, on the add page and in a pop-up.

| # | Problem | Result |
|---|---|---|
| 1 | Found while testing, and older than this: after the add page was open, the next page sometimes took no taps at all (9 in 198 checks in Chrome). `inert` on the page behind stayed on for what had moved in there | `inert` is not used there any more. 0 in 240 checks |
| 2 | Swiping down on the name could have closed the add page or pulled a pop-up down | The name keeps the gesture for itself |
| 3 | Halfway a swipe the button was empty | The next person comes in under the finger |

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
