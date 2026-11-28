# Phase 3b: the docs and the mockups, for your review

2026-11-28. Note 87's answers ("All recommended"), drafted into the docs, put through a content review, and drawn as mockups.

## Before and after

| | Today | With 3b |
|---|---|---|
| A table from a spreadsheet | Saved as JSON by hand | `import cities from "./data/cities.csv";`: rows keyed by the header, numbers already numbers |
| A European Excel export | Not readable | `with { delimiter: ";", decimal: "," }` |
| A ZIP code or a long ID | — | Kept as text, and hover says why |
| A file read with the wrong delimiter | — | The error says which hints to add |
| In the playground | `.json` and its kin | `.csv` and `.tsv` too, with their own icon and highlighting |

## What to look at

**The docs** (drafts, not committed; see "Commit plan"):
- `docs/data-import.md`: a new "CSV and TSV" section ("How cells are read", "Hints"), CSV lines in "In the editor", and 13 new Errors rows;
- `docs/workspace-files.md`: Data files, the dialog's list, the upload message;
- `docs/modules.md`, `docs/syntax.md`, `docs/cli.md`: a line or two each.

**The mockups:** in the gallery, http://localhost:3001/website/bbwp/2026-11-28-09:39:12--modules--3b-csv-files-mockups-v1.bbwp.html (10 states, light and dark). The PNGs, `shoot.ts` and a README are in `mockups-3b-csv-files/`.

**The content review:** `reviews/phase-3b-docs-review.md`, three parts, 33 findings. All were taken except two:
- documenting string escapes in syntax.md (the parser's escapes need a fix first);
- one wording point that was already covered.

The decisions it asked for are in note 87, "Settled in the content review".

## What the review changed

- **The wrong-delimiter hint rides on the error.** A semicolon file whose numbers hold commas (most European exports) fails as rows with too many cells before any column is read. So the hint, first drafted on the "has no column" underline alone, would never have shown. Now that error says which hints to add, `decimal: ","` included when the numbers need it (mockup 4b).
- **Spreadsheet leftovers are skipped:** a row of empty cells (`,,,,`), and empty unnamed columns at the end (`name,x,y,,`). Excel writes both.
- **Spaces outside quotes are dropped,** so `Oslo, "Oslo, Norway"` is two cells.
- **Excel's "CSV UTF-8"** moved from the last bullet to the section's first paragraph. A playground upload of a non-UTF-8 CSV now gives the same advice.
- **Every new message says what to do,** and the hint mistakes show at the import line, as the terminal prints them.
- **cli.md names no CSV row count.** A short CSV row is about 23 bytes, so 50 MB is 2 to 3 million rows, each an object with its keys. The build plan's memory gate decides CSV's figure, and whether CSV keeps 50 MB.

## Questions for you

1. **The 15-digit rule, narrowed.** Note 87 said a cell of more than 15 significant digits keeps its column as text. As written, that turns columns of computed decimals to text: Python writes `0.30000000000000004`, which has 17. So I made it **whole numbers of more than 15 digits** (card numbers, long IDs). A long decimal stays a number. *Recommended: as narrowed.*
2. **The icon** (1a): a sheet with a header row and three columns, for `.csv` and `.tsv`. *Recommended: as shown.*
3. **CSV highlighting:**
   - **(A)** Each cell coloured as Pathogen reads it, in the JSON colours (1a). *Recommended:* a cell that keeps its column as text, such as `0150`, stands out plain among the numbers.
   - **(B)** Each column its own colour (1b): easier to follow across a wide file, but says nothing about types.
4. **The dialog's list** (2a): `.csv` "CSV: a table from a spreadsheet" and `.tsv` "TSV: a table with tabs between cells", after the JSON formats. *Recommended: as shown.*
5. **A new `.csv` or `.tsv` starts empty** (2c). *Recommended.* Or with a header line such as `name,x,y`.

And your approval of the docs drafts.

## New rules inside the drafts (each can go the other way)

Approving the docs approves these too. They change what a program gets back, beyond the seven answers:
- a row of empty cells, such as `,,,,`, is skipped, like a blank line;
- empty, unnamed columns at the end (`name,x,y,,`) are dropped;
- `""` and a cell of only spaces are `null` (d3 would give an empty string);
- spaces around a cell are trimmed, but tabs aren't;
- a space can't be the delimiter;
- `skip` counts every line, blank and comment lines included;
- a CSV no program imports is checked without hints; one read with two sets of hints is checked with each, and the underline names the import. That last one is build scope in the playground.

## Commit plan

As 3a's (note 73): `tests/docs-examples.test.ts` parses every example, and the page's three `with { … }` examples don't parse until 3b's grammar change.
1. This note, note 87's additions, the review record, the mockups and the gallery script are committed now, locally.
2. The docs stay uncommitted in the tree, and go in with the commit that makes those examples parse.
3. Nothing is pushed until 3b works on all three surfaces, and then the API goes first, with your go-ahead.

## Next

After your answers: the build plan (note 89), with its gates:
- the memory a 50 MB CSV takes;
- the typing cost over 500,000 rows;
- the semantics audit, since `with` changes the grammar.

Its first step is answer 7: `deploy-api.yml` watches the three `src/` paths the API bundles.
