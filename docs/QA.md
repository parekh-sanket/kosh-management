# QA notes

What was checked for a new feature, and every problem that was found. Newest first.

## Deleting the app and adding it again (29 December 2026)

Not published yet. With nothing done before signing in, everything already came back the same.

| # | Problem | Result |
|---|---|---|
| 1 | After signing in, Home showed ₹0 for a moment, as if everything was lost | It says "Getting your expenses" |
| 2 | An expense added before signing in brought back standard categories and ways to pay that had been removed before the first copy | They stay away, unless used |
| 3 | A budget made before signing in took the place of the old one, also for earlier months | It counts from this month on |
| 4 | In the message after saving, a very long name pushed the amount over the budget out of sight | The name is shortened, the amount stays whole |

Tried with 700 expenses over 14 months, five things done before signing in, slow internet, and hundreds of random changes on three phones. Against a pretend server, not the real one, and not on a real iPhone.

## The month review (29 December 2026)

Not published yet. Last month as a short animated story in a pop-up. It only reads expenses, and saves nothing but how often it was shown.

| # | Problem | Result |
|---|---|---|
| 1 | The glasses touched the text below them | There is room between them |
| 2 | On a high phone the larger pictures ran off the right side | They only get as large as there is room |
| 3 | A style of the calendar had the name of one in History, and the list there fell together | The styles of the review only count inside it |
| 4 | Its button in Overview moved the page down when the month changed | It is in the free corner beside the ring |
| 5 | On a phone of 320 wide, amounts of crores were cut on both sides | They get as small as they need to |
| 6 | On that phone the pictures lay over the lines at the top and the text | The pictures get smaller there |
| 7 | A note of wide letters with a large amount stuck out of the pop-up, on every phone | The note is shortened, the amount stays whole |

Tried with made-up expenses on 320, 375, 393 and 440 wide, in the light look, with long names, crores, one single expense, nothing at all and All, without internet, with animations off, and with very quick taps. The clock of the test was set to the 1st, 3rd, 5th and 6th. Everything was run twice. Not tried on a real iPhone.

## The new message after saving, and very long names (29 December 2026)

Not published yet. The amount is large in the middle, the category and the person are under it, then **Edit** and **Delete**. Undo is gone. It can be switched off in Settings. Saved data is not read or written in another way.

| # | Problem | Result |
|---|---|---|
| 1 | A warning with long names ran out of the message on both sides | It ends in three dots, and the amount is always in full |
| 2 | One very long word in a text ran off the screen | It goes on in the next line |
| 3 | On screens 320 wide, "Today" beside the ball was cut off | A smaller ball there |
| 4 | On screens 320 wide, the averages in Analysis lay over each other, and the lowest month was cut off | Smaller letters there |
| 5 | While it opened, the buttons could be seen outside of the black shape | They are cut to the shape as it grows |
| 6 | Delete became "Sure?" in the same place, so a double tap could delete | It asks in the same window as History |
| 7 | After Edit the page was there from one moment to the next | It comes down out of the message, and the amount moves along to its place |
| 8 | It came two frames before the add page was gone | It waits a moment longer |
| 9 | In questions like "Who is this expense for?", a long name stuck out of its button | At most two lines, then three dots |
| 10 | A total in crores was cut off in the small bar at the top | It leaves out its paise and gets smaller. An amount never ends in dots |
| 11 | A question and the message could be on the screen together | The message goes first |
| 12 | The activity log was shortened by itself at 4,000 lines | It can have 5 MB, and **Remove the old activity log** keeps the last 7 days. Tried with 9,000 lines: only the old ones went, every expense stayed |
| 13 | A stopped site that answers with a normal page, for example about paying, could be kept as a file of the app | Only real files of the app are kept |
| 14 | Signing in from the Home Screen needed the site | The app takes Google's answer itself. Tried without a site, not with a real account on an iPhone |
| 15 | The app could start again by itself after an update | Only after **Update now**, or at the next opening |
| 16 | The way back from Google needed a rule at the host | It is a page of the app now, so every host works |

Names can have 24 letters now, notes 120. Longer ones from before stay as they are.

`tests/screens/names.ts` puts long names and notes everywhere: 57 letters with spaces, 57 and 300 without, and Hindi with Gujarati and emoji, on screens of 320, 375 and 393. It goes through every page, all nine ways Home can look, every question that says a name, every list that opens, what a hold shows, and everything you can type in. `INSET=0 BIG=1` does it as in a browser, with amounts in crores. It finds text that lies over other text, leaves the screen, or is cut off without dots.

## The dashed line in the ball (29 December 2026)

Not published yet. Over the budget, a dashed line in the ball on Home showed where the budget ended. It was not understood and did not look good, so it is gone. The red ball and "Over" beside it say the same.

## Still an empty screen while opening (29 December 2026)

Not published yet. Seen again on an iPhone after the changes of 26 December.

| # | Problem | Result |
|---|---|---|
| 1 | The picture an iPhone shows from the tap on the icon until the page is there was plain black, so every slow start looked like an empty screen | It shows the glass ball of the icon: `public/opening.png` |
| 2 | The page waited a quarter of a second before it showed that it was opening | It begins with that same picture, at once. The liquid flows and rises only while there is something to wait for: once the app is ready the picture is gone in 0.1 seconds |
| 3 | Tried with a host that stops the site (`503` and `404` for everything): Kosh opened and saved, but not when the phone had also cleaned up its files | What it cannot do without is kept a second time on the phone |

The app itself is on the screen in less than 0.2 seconds, also on a computer made 6 times slower. What comes before that is the iPhone starting, and a web app can only choose the picture for it. Not tried on a real iPhone: one that already has Kosh on its Home Screen may keep the old black picture, and then number 2 has to do the work.

## The message that comes out of the camera (28 December 2026)

Not published yet. Rebuilt after [Apple's guide](https://developer.apple.com/design/human-interface-guidelines/live-activities): 371 wide, something on both sides of the camera, and an edge in the colour of what it says. Nothing about saving or Undo was changed. `tests/screens/island.ts`.

| # | Problem | Result |
|---|---|---|
| 1 | The black shape was one box that was stretched, so its corners were bent while it grew and shrank | Four circles and two bars, moved by the phone itself. A true pill at every moment |
| 2 | The space beside the camera was empty, so it looked like a card behind the camera | The icon is on the left of it, and a tick, a bin or a warning on the right |
| 3 | It closed to a place near the camera and faded | It goes back into the camera |
| 4 | It started at full speed, went 8 px too far and crept back, and its letters were stretched on the way, which looked like a jerk | It starts gently, stops where it has to be, and the letters keep their size |
| 5 | After Undo the new words were there from one moment to the next | They fade in |
| 6 | It already came while the add page was still going away, so for 0.4 seconds both were on the screen | The page goes first. The expense is saved before either of them moves |
| 7 | A page that was opened meanwhile, such as a budget, had its bin and X covered by it | Opening a page sends it away |
| 8 | Found while testing: the bin was a question mark, and a very large amount was cut off after "changed" | Fixed |

Still so: on a screen of 320 wide, the word after an amount near one crore is cut off. No iPhone that gets updates is that narrow, except with Display Zoom. Only seen in a pretend iPhone, not on a real one.

## All on Home, only to look at (28 December 2026)

Not published yet. Nothing about how expenses are stored was changed. The sum of everyone's budgets is worked out each time and never saved. `tests/together.test.ts`, `tests/screens/all.ts`.

What was decided: All shows what everyone spent. Adding, changing and deleting an expense happens at a person: Kosh asks, and switches. A budget for all can still be set, as it belongs to nobody. Kosh opens with the last person, never with All.

| # | Problem | Result |
|---|---|---|
| 1 | From All, + and the cards saved for whoever was chosen before, without saying so | It asks who the expense is for |
| 2 | "Can I buy it?" for All then chose someone by itself | It asks too, and keeps the price |
| 3 | Adding up budgets while someone has none would say "over" when nobody is | Then only what was spent is shown |
| 4 | Dragging a card in All would have changed the order of one person | Cards stay in place there |
| 5 | The cards said "All:" on a page that is about All already | Left out |
| 6 | In the first half second after opening, a tap on the name opened no list: it counted as the second half of a double tap | It opens |
| 7 | A test depended on which cards are suggested on that day | Fixed |

## The tick beside the note (27 December 2026)

Seen on an iPhone: a small jerk of the tick while the keyboard opens. Not published yet.

| # | Problem | Result |
|---|---|---|
| 1 | The tick pushed the field narrower while it came in | Its place is always kept. It only grows and fades in |
| 2 | The note moved slower than the keyboard | It takes as long, and moves in the same way |
| 3 | When the keyboard was a little lower than expected, the note went up and then down again | Once up it stays |

Looked at frame by frame, also with a processor six times slower: no frame was lost. Tried with an imitated keyboard, not on a real iPhone.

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
