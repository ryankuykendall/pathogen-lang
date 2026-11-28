# Phase 3b design round: CSV and TSV imports

2026-11-27. You chose 3b next ("Let's focus on 3b"). The release waits a while, at the bottom of `backlog.md`.

Most of 3b was settled in October and in note 72:
- `02-decision-log-v1.md` §14.3, §15.2 and §16.5, and decisions 10 to 12;
- note 72's split and its answers;
- note 75's format order.

This note lists what's decided, proposes the reading rules the docs will state, and asks only what's still open. Docs and mockups come after your answers, as 3a went from note 72 to its docs.

## Before and after

| | Today (3a) | With 3b |
|---|---|---|
| A table from a spreadsheet | Saved as JSON by hand, or typed as a Pathogen list | `import cities from "./data/cities.csv";`: an array of rows, each keyed by the header, numbers already numbers |
| A tab-separated file | Not readable | `.tsv`, read the same way with tabs |
| A semicolon CSV with comma decimals (European Excel) | Not readable | `import prices from "./prices.csv" with { delimiter: ";", decimal: "," };` |
| Hover on the name | `data/gears.json · an array of 2 objects: name, x, y, radius, teeth` | `data/cities.csv · 212 rows: name (string), population (number), capital (boolean)`. A column that was kept as text says why |
| `city.populaton` | (JSON) `data/gears.json has no key radus. Did you mean radius?` | `data/cities.csv has no column populaton. Did you mean population?` |
| In the playground | A workspace holds `.pathogen` and JSON files | `.csv` and `.tsv` too: uploaded, created, edited, in every carrier |

## Already decided (not asked again)

| What | Decision | From |
|---|---|---|
| Syntax | `import <name> from "<path>" with { <hints> };`. Hints are literals, checked per type; an unknown hint is an error that lists the valid ones; the editor completes them | decision 10, §14.3 |
| Value | An array of row objects keyed by the header, in the header's order | §14.3 |
| Cell types | Inferred per column: numbers, booleans, empty cells as `null`. A value with a leading zero keeps its column as text, and hover says why | decision 11, §14.3 |
| Structure | A header that isn't a name is read with brackets, `row["Population (2020)"]`. Duplicate headers and ragged rows are errors that name the row | §14.3 |
| Hints in 3b | `header`, `delimiter`, `decimal`, `skip`, `comment` | note 72's split |
| Casting columns | `columnTypes`, with type names, comes in **3c** | note 72 answer 2, note 75 |
| Surfaces | CLI, VS Code and the playground together | note 72 answer 1 |
| Editors | Hover, completion of columns and the "Did you mean" underline arrive with the type | note 72 answer 4 |
| Limits | 50 MB a file on disk (`--max-data-size`, `pathogen.maxDataSize`); 5 MB a file and 50 MB a workspace in the playground | note 72 answer 6 |
| Fixed | Imported data is fixed all the way in, as JSON is | decision 8, 3a |
| Editing | Data files are editable in the playground | note 72 answer 5 |

## Proposed reading rules (my defaults: say if any is wrong)

These are what the docs page and the tests will pin. The open choices among them are the questions below.

**Text and lines**
- UTF-8. A byte-order mark is dropped; `\r\n`, `\n` and `\r` all end a line; the last line's break is optional.
- A blank line is skipped (pandas does the same), so a stray empty line at the end or between rows isn't a ragged row.

**Cells**
- **Quotes** follow RFC 4180, in CSV and TSV alike. A cell in double quotes can hold the delimiter, a line break, and `""` for one quote. A quote can only open a cell: `ab"c` is the text `ab"c`. A quote that's never closed is an error at the line and column where it opens.
- **Quoting doesn't change a cell's type:** `"12"` is a number, as in pandas. Quotes are how a cell holds a comma. Keeping `12` as text is 3c's `columnTypes`.

**Inference, per column.** Every non-empty cell decides together:
- **Numbers:** an optional `-` or `+`, then digits with an optional `.` and fraction, or a fraction alone (`.5`), then an optional exponent (`1e3`, `-2.5E-4`).
- **Not numbers, so the column stays text:**
  - thousands separators (`1,234`, `1 234`);
  - currency and percent (`$12`, `12%`);
  - hex (`0x1F`);
  - `NaN` and `Infinity`. They'd meet the non-finite warnings, so they stay text.
- **Leading zero:** a cell with a zero before another digit (`007`, `02134`, `-007`) keeps its column as text. `0`, `0.5` and `-0.25` are numbers.
- **Too many digits:** a cell with more than 15 significant digits keeps its column as text, because a number can't hold it exactly. Long IDs and card-style numbers stay as written.
- **Booleans:** a column whose cells are all `true` or `false` (letter case: question 4). A column of `0` and `1` stays numbers.
- **Empty cells** are `null` in any column. A column with only empty cells is all `null`.
- **Mixed:** any other mix gives text. Hover names the first cell that made it so: `zip (string): kept as text because line 3 holds 02134, which starts with a zero`.

**Shape**
- **`header: true`** (the default): the first line, after `skip`, names the columns. Each later line is an object with the header's keys in order.
- **`header: false`:** each line is an array of its cells, still inferred per column.
- **An empty header cell** is an error: `data/cities.csv line 1: column 3 has no name`.
- **A duplicate header** is an error naming both columns.
- **A row with more or fewer cells than the header** is an error: `data/cities.csv line 14: 4 cells, but the header has 3`.
- **An empty file,** or one with only a header, is an empty array. With a header, its columns are still known for completion.

**Hints**
- `header` (`true` or `false`).
- `delimiter`: one character. The default is `,` for `.csv` and a tab for `.tsv`.
- `decimal`: `.` or `,`.
  - With `,`, a number reads `3,25`, and `.` is no longer a decimal point.
  - A `decimal` the same as the `delimiter` is an error.
- `skip`: a whole number of lines before the header.
- `comment`: one character. A line that starts with it is skipped, before or after the header.
- **Values must be literals.** An import is read before the program runs, so a variable there is an error that says so.
- **`with` on a JSON file** is an error ("JSON files take no hints"). **On a module import**, too.
- **The same file with different hints** gives different values; with the same hints, one shared value. So "each data file is read once per compile" becomes "once per compile for each set of hints".

**Messages**
- A mistake reads as 3a's JSON mistakes do. For example, `data/cities.csv line 14, col 9: the quote that opens here isn't closed before the file ends`, then `imported from main.pathogen line 2`.
- **A file separated by `;` or tabs read as commas** comes out as one column whose header holds `;`. That's a valid file, so it isn't an error. But the "has no column" underline and the hover say: `The header is one column, name;x;y: if the file is separated by ;, import it with { delimiter: ";" }`.
- **A file that isn't UTF-8** gets 3a's message, plus `In Excel, save it as "CSV UTF-8".` Excel's plain "CSV" on Windows isn't UTF-8.

## Found in the code (facts for the build plan)

- **The API deploy doesn't watch `src/`.**
  - The API Worker bundles `src/workspace/files.ts` (the kinds a workspace holds), and through it `src/data/data-extensions.ts` and `src/module-messages.ts`.
  - `.github/workflows/deploy-api.yml` runs only on changes under `api/`, `website/api/` and `website/auth/` (plus a manual run).
  - So adding `.csv` and `.tsv` in `src/` would reach the playground, but the live API would keep refusing them in saves and uploads until something else redeployed it (question 7).
- **Grammar.**
  - `with` is already a contextual keyword (`withKw`, for a path command's `with <cornerOp>(…)`), so the import's clause can reuse it after the path string.
  - The hints parse as an object literal, and `module-check.ts` checks they're literals, so a mistake gets a real message.
  - The new-syntax checklist applies in full: the formatter (a missing case deletes the clause), the AST builder, the path-args shadow boundary, the TextMate grammar, `all-syntax.pathogen`, and completion inside the braces.
- **VS Code keeps a copy of the data extensions** (`packages/vscode-pathogen/src/data-files.ts`), pinned to `src/` by `tests/vscode-preview-parity.test.ts`. Its file watcher's glob is built from that copy, so `.csv` and `.tsv` join by adding them there.
- **Messages the docs and the CHANGELOG quote, which change:**
  - `src/module-messages.ts:307` lists the JSON extensions by hand ("Imports read .pathogen modules and JSON files (.json, .geojson, .topojson, .fold).");
  - `KINDS_HELD` (`src/workspace/files.ts`) is built from the list ("a workspace holds .pathogen files and data files (…)"), and `docs/workspace-files.md` and `playground/services/uploads.ts` quote it;
  - in `docs/data-import.md`: the File types table, and the "Data files are JSON" and "read once per compile" bullets.
- **Hover's words for types** are `DataTypeLabel` (`src/language-services/data-shapes.ts`): `number`, `string`, `true/false`, `null`, `array`, `object` (question 6).

## Questions for you

1. **The `type` hint.** `with { type: "csv" }` would let the CLI read a `.dat` or `.txt` file as CSV. But a workspace can't hold those extensions, and `type: "text"` is on hold, so it would be a CLI and VS Code feature the playground can't have.
   *Recommended: leave `type` out of 3b.* A file is read by its extension; rename it to `.csv` to read it as CSV.
2. **Keeping a number column as text before 3c.** The leading-zero and 15-digit rules cover ZIP codes and long IDs. A column like `1001, 1002` that you want as text would still read as numbers until 3c's `columnTypes`.
   - **(a)** Inference only in 3b; casting waits for 3c. *Recommended:* 3c is the next step, and a switch now would be a second way to say what `columnTypes` says.
   - **(b)** A file-wide switch now (§14.3's `types: "strings"`), kept beside `columnTypes` later.
3. **Spaces around cells.** A hand-written `name, x, y` has a space after each comma. Kept as written, the header's keys are `" x"` and `" y"`, and `" 12"` is text.
   *Recommended: trim spaces around an unquoted cell and a header name.* A quoted cell keeps its spaces. pandas and d3 keep them; I think a key with a hidden space is the worse surprise.
4. **Booleans' letter case.** Excel and Google Sheets write `TRUE` and `FALSE`.
   *Recommended: `true` and `false` in any letter case* (`TRUE`, `True`).
5. **Missing values.** Only an empty cell is `null`.
   *Recommended: keep it that way.* `NA`, `N/A`, `null` and `-` stay text, so a column holding one becomes text, and hover says which line. `NA` is also Namibia's country code, and `null` can be a real word in a table. R writes `NA` for a missing value, so a CSV from R needs those cells emptied, or 3c's casting.
6. **Hover's word for a boolean.** 3a says `true/false`. 3c's `columnTypes` will write `boolean` (decision 12).
   *Recommended: `boolean` everywhere, 3a's JSON hover and completion details included,* so hover teaches the word `columnTypes` uses. Or keep `true/false`, the plainer word.
7. **The API deploy.**
   - **(a)** Add the three `src/` files the API bundles (`src/workspace/**`, `src/data/data-extensions.ts`, `src/module-messages.ts`) to `deploy-api.yml`'s paths. *Recommended:* this can't happen again, and the API deploys on its own when 3b's push changes them.
   - **(b)** Run the deploy by hand (its manual run) with each push that changes them.

   Either way, 3b's push goes API first, as 3a's did, with your go-ahead.

## After your answers

1. **Docs drafts:**
   - `docs/data-import.md` gains CSV and TSV, `with { … }`, the reading rules above, and the new errors;
   - `docs/workspace-files.md`, `docs/cli.md` and `docs/syntax.md` (if `with` needs a keyword note) change with them.

   Then a content review and your approval.
2. **Mockups** of the playground changes, with a page in the BBWP gallery:
   - an icon for CSV and TSV in the tree and tabs (the braces icon reads as JSON);
   - CSV highlighting in the editor;
   - the New data file dropdown's new entries and their hint text;
   - what a new `.csv` starts with (empty, or a header line).
3. **A build plan,** with these gates:
   - the memory a 50 MB CSV takes as row objects (each row repeats its keys, so it may cost more than 3a's JSON);
   - the typing cost of inference and hover over 500,000 rows;
   - the semantics audit, since `with` changes the grammar.

## Answered 2026-11-28

"All recommended." So:

1. **No `type` hint in 3b.** A file is read by its extension.
2. **Inference only.** Keeping a number column as text waits for 3c's `columnTypes`; no `types: "strings"` switch.
3. **Spaces are trimmed** around an unquoted cell and a header name. A quoted cell keeps its spaces.
4. **Booleans in any letter case:** `true`, `TRUE`, `True`, and the same for `false`.
5. **Only an empty cell is `null`.** `NA`, `N/A`, `null` and `-` are text.
6. **`boolean` everywhere** in hover and completion, 3a's JSON included, in place of `true/false`.
7. **`deploy-api.yml` watches the three `src/` paths** the API bundles. 3b's push still goes API first, with your go-ahead.

Next: the docs drafts and their content review, then the mockups (note 88).

## Settled while drafting the docs (2026-11-28, for your review in note 88)

One change to a rule above, and five details the rules left open:

- **Changed: the 15-digit rule is for whole numbers only.** As written above, it would keep `0.30000000000000004` as text (17 significant digits). That's what Python and pandas write for many computed floats, and a long GPS coordinate can hit it too, so whole columns of measurements would turn to strings. A decimal that loses its 17th digit is still the number it was meant to be. A whole number that loses digits is a different ID. So the rule is now: **a whole number of more than 15 digits** (no `.`, no exponent) keeps its column as text.
- **A space can't be the delimiter.** Spaces around cells are trimmed (answer 3), and a space-separated file usually lines its columns up with several spaces, which would read as empty cells. Neither can a double quote or a line break. `comment` can't be the delimiter.
- **`skip` counts every line,** blank ones and comment lines included, since that's what you count by eye.
- **"line N" in a message is the line in the file,** as the editor numbers it, even when a quoted cell spans lines (a ragged row names the line it starts on).
- **Text after a closing quote is an error:** `"Hello," she said` in a cell. It names the line and column, and says to quote the whole cell and double the quotes inside.
- **A CSV file open in the playground is checked with its importers' hints,** so a semicolon file imported `with { delimiter: ";" }` isn't underlined as ragged rows.

## Settled in the content review (2026-11-28, `reviews/phase-3b-docs-review.md`)

The review asked for these decisions. Each follows from your answers or from what spreadsheets write:

- **Spaces outside quotes are dropped,** as for any cell: `Oslo, "Oslo, Norway"` is two cells, and `"Oslo" ,60` isn't "text after a closing quote". Only spaces: tabs are kept.
- **`""` and a cell of only spaces are empty,** so `null`.
- **A row of empty cells (`,,,,`) is skipped,** like a blank line, and **columns at the end with no name and no cells are dropped** (`name,x,y,,`). Excel writes both for rows and columns that were once formatted.
- **The wrong-delimiter hint rides on the ragged-row error,** not only on the "has no column" underline, when the header is one cell holding `;`, a tab or `|`. It names `decimal: ","` when the cells hold comma decimals, and tells a tab-separated `.csv` to become `.tsv`. A semicolon file with decimal commas fails as ragged rows before any column is read, so the underline alone would never show.
- **A CSV no program imports is checked without hints;** with two imports' hints, with each.
- **Messages that say what to do:**
  - an unclosed quote;
  - two columns with one name;
  - each delimiter that can't be one;
  - a spreadsheet's or a `.txt` file's extension;
  - a TSV that isn't UTF-8;
  - `A JSON file takes no hints. Remove with { … } from this import.`
- **The memory gate decides CSV's size figure,** and whether CSV keeps the 50 MB limit: a short CSV row is about 23 bytes, so 50 MB is 2 to 3 million rows, each an object with its keys.
