# Phase 3b docs: the content review

2026-11-28. A content-reviewer pass over the 3b drafts (note 87's answers), in three parts run side by side, since its replies cut off near 4,000 characters:
1. `docs/data-import.md` "CSV and TSV", "How cells are read", "Hints", and the new lines of "In the editor";
2. `docs/data-import.md`'s intro bullets, File types, and the new Errors rows;
3. the changes to `docs/workspace-files.md`, `docs/modules.md`, `docs/syntax.md` and `docs/cli.md`.

Claims about how the language behaves today were checked first (`tmp/phase3/docs-3b-probe.ts`, `tmp/phase3/docs-3b-null-probe.ts`): `null` in arithmetic is an error (`Cannot use null in arithmetic expression`), `!= null` works as a check, `let with = 2;` works, `` `${order.id}` `` gives `"1001"`, and `"\t"` is a tab.

The biggest finding was found by parts 1 and 2 independently: the page's own `prices.csv`, read without hints, isn't one column. Its numbers hold commas, so it fails as a row with too many cells, and the wrong-delimiter hint the draft hung on the "has no column" underline never showed. The hint now rides on that error too, and the mockups gained a state for it (4b).

## Part 1: CSV and TSV, cells, hints, the editor

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. "`city.population * 2` works on every row or on none" is false with an empty cell: `null` in arithmetic is an error | **Taken, checked.** A bullet of its own: an empty cell is still `null`, and `null` in arithmetic is an error; check with `if (city.population != null) { … }` |
| 2 | must-fix. `prices.csv` read without hints is a ragged row (`line 2: 3 cells, but the header has 1`), not one column. The hint should ride on that error, name `decimal: ","` when the numbers hold commas, and tell a tab file to become `.tsv` | **Taken.** "In the editor" and a new Errors row. The mockups' 1e now uses `parts.csv` (no commas, so one column), and 4b shows the error with the hint |
| 3 | must-fix. The encoding gotcha comes last, after the instruction that leads Excel users to a file that fails on `Tromsø` | **Taken.** The section's opening says to choose CSV UTF-8 in Excel. Not kept: "on Windows". Whether Excel for Mac's plain CSV is UTF-8 wasn't checked, so the page says Excel's plain CSV can't be read once the table holds a letter such as ø |
| 4 | should-fix, a decision. Spaces beside quotes: `Oslo, "Oslo, Norway"`, `"Oslo" ,60`; do tabs count as spaces? | **Decided** (note 87, "Settled in the content review"): spaces outside the quotes are dropped, as for any cell, so a quote after spaces still opens the cell. Tabs aren't dropped |
| 5 | should-fix. `1,234` bare is two cells in a comma file | **Taken:** `"1,234"`, "as a spreadsheet quotes it" |
| 6 | should-fix, a decision. A row of only delimiters; trailing empty header cells; `""` and a cell of only spaces | **Decided:** a row of empty cells is skipped, like a blank line; columns at the end with no name and no cells are dropped; `""` and a cell of only spaces are empty, so `null`. Spreadsheets write the first two for rows and columns that were once formatted |
| 7 | should-fix. "a number can't hold all its digits exactly" is false for most 16-digit values | **Taken,** in the reviewer's words, with the long-decimal sentence |
| 8 | should-fix. "written back as a string" suggests the cell comes back | **Taken:** it writes the number, not the cell, so `1.50` comes back as `1.5` |
| 9 | should-fix. The quote rules say "commas" | **Taken:** "the delimiter" |
| 10 | should-fix. "the cell that did it" → "the first cell"; the `NA` bullet: hover names the line | **Taken** |
| 11 | should-fix. "byte-order mark" untranslated | **Taken,** in the reviewer's words |
| 12 | optional. Dates and times; `1E5`; `skip`'s wording; Bergen north of Oslo; split the header bullet; document `\t` in syntax.md | **Taken:** dates and times are named as text; `1E5` gets a line; `skip` counts blank and comment lines, and with `header: false` counts to the first row; Bergen at y 28 (60.4°N is north of Oslo's 59.9°N), in the page and the mockups; the bullet split. **Not taken:** documenting string escapes in syntax.md. The parser's escape handling is a chain of replacements (`parseStringContent`), so `"\\n"` doesn't come out as backslash-n; documenting escapes means fixing that first, which is outside 3b. The page's one use, `"\t"`, works |

## Part 2: intro, File types, Errors

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. The ragged-row error never carries the wrong-delimiter tip | **Taken,** as part 1's finding 2, for a header of one cell holding `;`, a tab or `\|` |
| 2 | must-fix. Spaces outside quotes: a quoted cell, or a ragged row? Is `"Oslo" ,60` "text after a closing quote"? | **Taken,** as part 1's finding 4. The Errors row says spaces aren't counted |
| 3 | should-fix. `with { delimiter: ";" }` on `prices.csv` reads its prices as strings | **Taken:** the advice names `decimal: ","` when the numbers hold commas |
| 4 | should-fix. What counts as the same set of hints? | **Taken:** "hints in another order, or a hint given its default, count as the same" |
| 5 | should-fix. File types' `.csv` row leaves out `header: false` | **Taken** |
| 6 | should-fix. Three messages don't say what to do | **Taken:** the unclosed quote says how to fix it; two columns with one name: "Rename one of them."; the delimiter messages name the character given, each with its reason |
| 7 | should-fix. "or import the file with { header: false }" drops every name to fix one | **Taken:** "Name it in the header, or delete the column." (Trailing nameless empty columns, the usual cause, are now dropped: part 1's finding 6) |
| 8 | should-fix. `add delimiter: ";"`: wrong when `delimiter: ","` was written, a third verb, no closing period | **Taken:** `import it with { delimiter: ";", decimal: "," }.`, only when the shared character is `,` |
| 9 | should-fix. "Take out with { … }" misreads; the two messages aren't parallel | **Taken:** `A JSON file takes no hints. Remove with { … } from this import.` and `A module takes no hints. …`, in modules.md too |
| 10 | should-fix. "isn't a hint for CSV files" suggests other files take hints; give the no-match form; say the other hints read the same | **Taken:** `delimeter isn't a hint. Did you mean delimiter? …`; `type isn't a hint. A file is read by its extension. …`; "and the same for each hint" |
| 11 | should-fix. "save it as CSV UTF-8" is wrong for a `.tsv` | **Taken:** a TSV's message adds `… and import the .csv file.` |
| 12 | should-fix. The closing sentence repeats the intro; show a hint mistake as the terminal shows it | **Taken:** an example, `Error: Line 1, col 47: delimeter isn't a hint. …` (col 47 counted from the page's own import line) |
| 13 | optional. The extension message names `.xlsx` but says nothing to do | **Taken:** a spreadsheet's extension adds `Save the sheet as CSV.`; a `.txt` or `.dat` adds `If it's a table, rename it to .csv or .tsv.` |

## Part 3: workspace-files.md, modules.md, syntax.md, cli.md

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. "about half a million short JSON records or CSV rows": a short CSV row is about 23 bytes, so 50 MB is 2 to 3 million rows, each an object with its keys; note 77 measured 500,000 JSON records at 360 MB | **Taken:** cli.md names JSON's figure only. data-import.md's header comment says CSV's figure, and whether CSV keeps the 50 MB limit, wait on the build plan's memory gate |
| 2 | must-fix. A non-UTF-8 CSV is left out at upload, before any import, so the Excel advice never reaches the playground | **Taken:** the upload's message gives the advice an import gives |
| 3 | should-fix. Semicolons alone never cause an underline; decimal commas do | **Taken:** "a `prices.csv` imported `with { delimiter: ";", decimal: "," }` isn't underlined as rows with too many cells" |
| 4 | should-fix. A CSV no program imports; two imports with different hints | **Decided and taken:** checked without hints; with two sets, with each, and an underline names the import its hints are for. It's a playground rule (VS Code leaves a data file's own editor to VS Code), so it stays on the playground's page |
| 5 | should-fix. The Data files intro has only a JSON example | **Taken:** a CSV import too, and a link to "CSV and TSV" |
| 6 | optional. The mockup-dependent lines; `.csv`'s list text; the header comment's count | **Taken:** `.csv` reads "CSV: a table from a spreadsheet" (a `.csv` may hold semicolons), `.tsv` "TSV: a table with tabs between cells", in the page and the mockups; the header comment says three lines and the icon |
| 7 | optional. "Hints are for CSV files" vs "CSV and TSV files"; "a cell too many" | **Taken:** "CSV and TSV files"; "more or fewer cells than the header" |
| 8 | optional. `with` inside a path command's numbers reads as a corner suffix | **No change:** syntax.md's "only after an import's path or a path command" covers it, and so does modules.md's "and `with` after a path command, as a corner suffix" |
