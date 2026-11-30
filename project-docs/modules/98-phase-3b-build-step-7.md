# Phase 3b build: step 7, the playground's UI

2026-11-30. Note 91's step 7: "A CSV kind with the sheet icon (`TreeFileKind`, `FILE_ICONS`, tabs); the CSV highlighting and read-only viewer language; the dialog's two entries, starting empty; Format Document off; the console's log lines; the storybook's stale 'data files come later' message". Done when: "A verify script on the real dev playground, both themes, against mockups v1 and v2". Nothing is pushed.

| | Before (after step 6) | After |
|---|---|---|
| A CSV or TSV file's icon | The braces, as a JSON file | The sheet (mockup 1a, approved in note 90): in the tree, its drag label, the tab, the read-only viewer's list and file line, and the list of a new workspace from a project |
| An open CSV file | Highlighted as JSON, by accident: numbers and quoted text coloured, the header plain, `0150` coloured as a number | Highlighted as a table (proposal A): the header bold; each cell coloured as Pathogen reads it on its own, so `0150` is plain among the numbers; split as the import that reads it splits it |
| The read-only viewer (the public page, a review, the snapshots page) | A CSV highlighted as JSON | As a table, with its extension's defaults |
| The storybook's upload toast | "cities.csv: workspaces hold .pathogen files for now; data files come later." | Step 5's reason: `cities.csv: isn't UTF-8 text, so it can't be a data file. In Excel, save it as "CSV UTF-8".` |
| `verify-3a-step7.ts`'s dialog check | Four extensions (out of date since step 2) | Six; the new script checks their texts |

## Already there, checked

Four of step 7's items were done by earlier steps; the new script checks each in the real playground:
- **The dialog's two entries:** `.csv` "CSV: a table from a spreadsheet" and `.tsv` "TSV: a table with tabs between cells", last (step 2, with `DATA_EXTENSIONS`).
- **A new CSV or TSV starts empty** (step 2).
- **Format Document is off** on a CSV: it's a data file by the engine's own rule (3a's `isDataFile`), which has held `.csv` since step 5.
- **The console's log lines** (mockups 5f, 5g): the loader's notes are log entries since step 2, so the console shows them as it shows any log, word for word.

## How

- **The cell rule is the reader's.** `csvCellKind(cell, decimal)` (`src/data/csv-reader.ts`) wraps the reader's own `numberOf` and `booleanOf`: a number, true or false, empty, or text. `tests/csv-cell-kind.test.ts` holds it to the type the reader gives a column of that one cell, quoted and unquoted, for 35 cells. `defaultHintsOf(format)` gives an extension's default hints. Both are exported from the library and from the small highlight bundle that a static page loads.
- **The tokenizer** (`playground/utils/cm-csv-language.ts`), a CodeMirror stream language like the JSON one:
  - it splits with the shape's delimiter;
  - the header is the first line after `skip` that holds a cell, past blank lines, comment lines and rows of empty cells, as the reader finds it;
  - a quoted cell can run over lines;
  - comment lines and the lines `skip` passes over are comments.
- **The editor** starts a CSV file's state split with its extension's defaults. When the data check answers (step 6), it gives the first reading's hints, and the editor splits the file again with them, only if they differ from what it's split with: that colours the whole file again.
- **The viewer** splits with the extension's defaults: it doesn't work out how imports read a file. On a static page its engine is the highlight bundle, loaded with CodeMirror, so a CSV row drawn before it came is drawn again with the sheet.
- **The icon** is the engine's format (`dataFormatOf`), so `.CSV` has it too. A library too old to say keeps the braces and the JSON highlighting.
- **The highlight bundle** grew 5.1 KB (307.8 KB to 312.9 KB). It first grew 58 KB: `dataFormatOf` came from `data-files.ts`, which builds a set of every built-in name as it loads. It now comes from the extension table itself.

## Decided while building (confirm or overrule)

1. **The icon follows the format; the kind stays `data`.** Note 91 said "a CSV kind". A CSV file is a data file in every other way (its menu, its tab, its rules, the error places), so a kind of its own would have to be added to every check for `data`, about twenty, to change one icon.
2. **Each cell is coloured on its own, not by its column's type,** as mockup 1a shows (`5003` green in the postcode column, which reads as text). A column's type needs every cell, which only a read of the whole file gives, and the page never reads a data file.
3. **Quotes don't change a cell's colour, as they don't change its type** (docs/data-import.md: "`"12"` is the number 12"). Mockup 1a drew every quoted cell in the string colour; its one quoted cell is text, and that shows as drawn. A quoted number has the number colour, and quoted `"true"` true's colour. Unquoted text stays plain.
4. **Declared columns don't change the colours.** `007` in an `Integer` column reads as 7, but it's plain, as it reads on its own. The colours say how a cell reads without `columns`.
5. **Comment lines and the lines `skip` passes over** are in the comment colour: the import doesn't read them.
6. **The header's delimiters are bold too,** so the whole line is, as mockup 1a drew it.
7. **The viewer uses the extension's defaults.** A semicolon file there shows each line as one cell, its decimal-comma numbers plain. The editor follows the import.
8. **Until the first check answers,** a moment after the file opens, a file whose import has hints is split with the defaults, then split again with the hints.

## Checks

- **`project-docs/modules/verify/verify-3b-step7.ts`** on the dev playground, 55/55 in both themes (`verify-3b-step7-results.json`; screenshots in `verify/3b-step7/`). It checks:
  - the sheet on the CSV and TSV rows and tabs, the braces on the JSON;
  - the bold header; `0150` plain, `5003` and `60` numbers, `true` its own colour, the quoted city the string colour;
  - `prices.csv`, read by a module with `{ delimiter: ";", decimal: "," }`: `1,5` a number, no mark; a later check with the same hints leaves the highlighting as it is;
  - `stations.tsv` split at its tabs;
  - Format Document off;
  - both log lines, word for word, at `Line 2:`;
  - `77,000` in line 4: the mark, the panel under `data/cities.csv` with `imported from main.pathogen line 2`;
  - the dialog's six extensions and texts, `.csv` chosen, the new file empty with the sheet;
  - the viewer's story: the sheet, the bold header, `0150` plain;
  - the toast story's reason;
  - no page errors.
- **The gallery page:** each screenshot beside the mockup it's checked against, at `website/bbwp/2026-11-30-10:20:00--modules--3b-step7-built-vs-mockups.bbwp.html` (localhost:3001). The builds match mockups 1a, 2a to 2c, 4a, 5f and 5g, with the differences in "Decided while building".
- **The typing gate again** (`verify-3b-step6-typing.ts`, which now takes where to write its results), since the tokenizer is new work on the page, three runs:

  | | Step 6 (JSON highlighting) | Step 7 (CSV highlighting) |
  |---|---|---|
  | Longest long task typing in the 5.1 MB CSV | 56–63 ms | 62–63 ms |
  | The control (a small CSV) | 51–54 ms | 0–53 ms |
  | The underline after the last key | 199–208 ms | 184–214 ms |
  | Gone after the fix | 236–244 ms | 242 ms |
  | Typing an import's hints (the backlog's read on the page) | 93–100 ms | 95–110 ms |

  None over 100 ms while typing in the CSV. The last run is `verify-3b-step7-typing-results.json`.
- **What the gate doesn't do: split a large file again.** Its CSV is imported without hints, and it never scrolls. `verify-3b-step7-recolour.ts` opens two 5.1 MB CSV files from the tree:
  - `control.csv`, imported without hints;
  - `hinted.csv`, imported `with { comment: "#" }`, which the editor splits again once the check answers.

  It leaves each 3 s, scrolls it to its end, and leaves it 3 s more. Four runs: no long task on the page in any of the four windows, and `hinted.csv` was split again each time. In the last two, the observer saw the page's own long tasks while the workspace loaded (2, the longest 158–159 ms), so it was listening (`verify-3b-step7-recolour-results.json`, the last run).
- Tests:
  - `tests/csv-cell-kind.test.ts` (new): the cell rule held to the reader.
  - `tests/playground-csv-language.test.ts` (new):
    - the header, the cells and their colours, quotes, spaces;
    - semicolons and decimal commas, against the same line read with commas;
    - TSV, `skip`, `comment`, `header: false`;
    - blank lines and empty rows before the header;
    - quoted cells over lines, in a row and in the header;
    - which files are tables, the highlight bundle's exports, an older library.
  - `tests/playground-editor-data-file.test.ts`: a CSV's state has the table split with its extension's defaults (a JSON one keeps JSON's); a long-lined CSV is plain; the editor follows the first import's hints, and splits again only when they differ.
  - `tests/playground-source-files.test.ts`: the sheet from the playground's library at once, and on a static page once `activate()` has loaded the bundle.
  - `tests/playground-file-tree.test.ts`, `tests/playground-editor-tabs.test.ts`: the sheet on a CSV's and a `.TSV`'s row and tab, the braces on JSON, the data menu.
  - `tests/playground-cm-json.test.ts`: the viewer's language for a table.
- The full suite (301 files); this commit's tree alone; `npm run build`; the playground typecheck (the three known errors); lint on the changed lines.
- **A code review:** nothing critical. Taken:
  - a header row opened by a quote alone on its line wasn't taken as the header (the reader takes it);
  - on a static page, a CSV row drawn before the bundle came kept the braces;
  - the browser check now proves a later answer with the same hints colours nothing again: it fails if the editor can't read back what it split with;
  - the header's delimiter style is a named constant.

  Left, with the reason:
  - **A delimiter of several characters** can't happen: a delimiter is one character, by the hint's own rule.
  - **The compartment made again on a second init** can't happen: the editor is made once per pane, and kept files are dropped when a workspace loads.
  - **Keeping the last language for a hint that flips** isn't needed: the editor splits again only on a real change.

## Your answers, 2026-11-30

"1. approved; 2. approved; Per the pausing on large files: Does CodeMirror allow us to virtualize the rendering of large files so that it is not having to fully manage the extents of a large data file?"

1. **The step 6 docs line, as reviewed, is approved:** "A CSV file that no program or module imports is checked without hints, so it's read with commas between cells (tabs in a `.tsv` file)." With the section's opening, "A program or a module imports one by a name". Committed with the two code comments that quoted the old line.
2. **The eight choices above are approved as built.**
3. **The question about CodeMirror** is answered in "Large files in the editor" below.

## Large files in the editor

CodeMirror 6 already virtualizes, and step 7's measurements show it:
- **It draws only what's on screen.** It keeps DOM for the lines in view, plus a margin, and estimates the heights of the rest. A 5.1 MB CSV has 140,839 lines, and the page holds a few dozen of them at a time.
- **It keeps the text in a tree of chunks,** so an edit changes one chunk and never copies the file.
- **It highlights lazily.** It colours the lines up to the view in short slices of idle time, so scrolling to the end colours the rest in the background.

So opening a 5.1 MB CSV, colouring it again with its import's hints, and scrolling to its end costs the page no long task (`verify-3b-step7-recolour.ts`).

CodeMirror pays for a file's size in one case: a single long line, which it lays out whole. That's why a data file with a line over 20,000 characters is shown plain (3a, 71 ms a keystroke for 4 MB on one line).

The pauses that remain aren't CodeMirror's drawing:
- **Typing an import's hints: 95–110 ms.** The language services read the CSV on the page to answer hover, completion and the "has no column" underlines (backlog: "Typing an import's hints reads its data file on the page"). The CSV isn't open in the editor then. The fix is that backlog item: the read moves to a worker.
- **Typing in the 5.1 MB CSV: one or two tasks of about 62 ms across 30 keystrokes** (in some runs, the small control file had one of about 53 ms). Not yet traced. Our own code, not CodeMirror's, handles the whole text on an edit: on every keystroke the editor builds the document as one 5 MB string twice (`_updateExtension`: once for the store's `code`, once for the `code-change` event), and the workspace hands the text on to the autosave and, after the pause, to the compile's request to its worker.

## For the CHANGELOG (step 9)

- **Playground, under 3b's CSV entry:**
  - CSV and TSV files have a sheet icon in the tree, the tabs and the read-only viewer;
  - an open CSV file is highlighted as a table: the header bold, each cell coloured as Pathogen reads it, split as its import reads it;
  - the read-only viewer highlights it too.

## Next

Step 8, everything that carries a workspace: upload, project import, Download workspace, snapshots, Copy Workspace, public pages and the review viewer, Copy Debug Info. Each round-trips a workspace with `data/cities.csv`. Step 8 also checks the sheet and the table highlighting on a real public page, which loads the highlight bundle.
