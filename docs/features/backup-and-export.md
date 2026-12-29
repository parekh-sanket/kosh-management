# Backup and export

[All features](README.md) · [Back to the start](../../README.md)

A backup is one file with everything in it. An export is a table for Excel.

## The rules

- **Save a backup** makes a JSON file. **Restore from a backup** replaces what is on the phone.
- A file is checked completely before anything is replaced. A damaged one changes nothing.
- Files of every version since the first can be read.
- **Export for Excel** makes a CSV file. A note that starts like a formula stays text.
- The activity log says what was changed, without notes. It can have 5 MB (10,000 lines). Only when it is full the oldest lines make way. **Remove the old activity log** removes everything but the last 7 days, and asks first.

## In the code

| File | What it does |
|---|---|
| [`src/core/backup.ts`](../../src/core/backup.ts) | Writing and reading the files |
| [`src/core/disk.ts`](../../src/core/disk.ts) | Storage on the phone, with a copy for each of the last 7 days the app was used |

## Tests

- `npm test`: files of every version, and damaged ones

## If you change it

- A new field has to be written and read in `model.ts`, `backup.ts` **and** `sync.ts`, or it gets lost.
- Prove that a file of the version before yours still opens.
