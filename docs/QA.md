# QA notes

What was checked for a new feature, and every problem that was found. Newest first.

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
