# 131. The editor's warnings in the playground: built

2026-12-05. Your answers on note 130's mockup, and the piece as built. The push waits for your go-ahead, and for your approval of four docs changes and the CHANGELOG entry's changed bullets (the last section).

**As built, beside the mockup:** <http://localhost:3001/website/bbwp/2026-12-05-10:00:00--modules--editor-warnings-built.bbwp.html>

## Your answers (2026-12-05)

"1. a; 2. a; 3. we can go with a for now, but please make a note in anticipation of the redesign of the console, that we should try to develop categories of errors and warnings that users can filter on in the console. This is going to be particularly true once we add error messages to the console (and we should identify categories of errors when we do that work.)"

| | Asked | Answer |
|---|---|---|
| 1 | Where the warning's words show | (a) In the hover box, and as a row in the Console |
| 2 | The hover box for a compile's own warnings too | (a) Every warning underline shows its words on hover |
| 3 | The row's place in the Console | (a) First, for now. For the Console's redesign: categories of errors and warnings to filter on |

The note you asked for is in `backlog.md`, under "A console 'mole', with the errors in it": the categories, what today's rows already carry that a filter could start from, and that the row's place is part of it.

## Before and after

| | Before | Now |
|---|---|---|
| `plate.querySelector("#outlne")`, the `null` checked for | Compiles; nothing says why the outline isn't drawn | `#outlne` is underlined. Hover says `art/plate.svg has no element with the id outlne. Did you mean outline?` The same words are the Console's first row |
| `gear.radus`; a CSV column the file lacks or `columns` leaves out | Nothing | The same three |
| In a module the program imports | Nothing | The Console's row names the module and its line; the underline is in the module when it's the file open |
| A compile's own warning (a number that isn't finite, a fillet that doesn't fit) | An underline with no words at the place | The underline says its words on hover, above the name's own hover. One box for a place: a thousand alike are the first, `(×1000 similar)` |
| The `null` is used | The error panel shows the error at its line | Unchanged, and no warning beside it |
| A hover box, a completion list or signature help on a name near the editor's right edge | Drawn over the pane beside the editor | Moved left, inside the editor |
| VS Code, the CLI | | Unchanged |

## How it's built

- **The worker makes the list.** A compile that works answers with the names the program and each of its modules read that their imported files don't have (`importWarnings`, `src/compile-request.ts`). It's `getDiagnostics`' own code (`getImportedFileWarnings`), so the words and the places are VS Code's. The page still reads neither a data file nor an SVG file.
- **Only the editor's compile asks.** The program list's drawings, thumbnails and exports don't.
- **The page turns the list into marks and rows** (`playground/utils/warning-marks.ts`): a mark over the name's own reach, with its words; a `warn` row for the Console, before the program's rows.
- **A mark carries its words,** and the hover box reads the marks under the pointer (`cm-error-highlight.ts`, `cm-hover-tooltip.ts`). The words are text, never HTML or Markdown.
- **A file shown later gets its marks without a compile,** as before: the last compile's warnings are kept.

## Decisions I made, for you to confirm

1. **The warnings are about the program the preview shows and its modules,** not about whichever file is open (note 130, decision 1). The docs say so.
2. **They aren't the compiler's warnings** (note 130, decision 2): the CLI doesn't print them, and strict mode doesn't count them. `docs/debug.md` says so now.
3. **Every box of the editor keeps to the editor's width.** The mockup showed the hover box inside the editor. The first build drew it over the Console, on top of the row with the same words, because CodeMirror keeps a box inside the window, not the editor. I gave it the editor's width instead, which also moves a completion list or signature help that would have crossed the edge. Up and down are unchanged. This is the one change here to something that wasn't in the mockup's questions.
4. **A place has one mark and one box.** A compile's warnings at one place are grouped as the Console groups them: each kind's first message, with how many more there were like it.
5. **The Console no longer counts two files' warnings as one.** Its rows were grouped by line and message alone, so the same warning on line 3 of the program and line 3 of a module was one row marked ×2. It's by file too now. Found while writing the rows; it was wrong before for a compile's own warnings.
6. **After an edit, an underline says nothing on hover until the next compile.** The playground's marks are drawn again at their lines and columns while you type, as they always were, so for a moment an underline can sit on other text. It stays, as before, but its words wait for the compile that places it again (the code review's item 5).
7. **Copy Debug Info lists these warnings** under Warnings, marked `[editor]`, where a compile's warning has its code. Without it the report said a warning was left out of the log and then listed none (the code review's item 1).
8. **The names imported files lack are marked first.** The editor draws at most 200 places; a program with more than that from its own warnings keeps these.

## What it costs

In the worker, never on the page (`verify/editor-warnings/measure-cost.ts`, Node on this machine, medians of five):

| Case | Compile | With the warnings | Added |
|---|---|---|---|
| An ordinary program: 200 lines, two small files | 5 ms | 11 ms | 7 ms |
| A 5 MB SVG file of 76,000 shapes, 200 queries, 50 misspelled | 260 ms | 513 ms | 252 ms |
| A 5 MB JSON file, 200 keys read, 50 misspelled | 11 ms | 19 ms | 8 ms |
| A 1 MB program: 20,000 declarations, each reading a key | 398 ms | 876 ms | 478 ms |
| The same 1 MB program with no import | 401 ms | 399 ms | none |

- **The SVG case's 0.25 s is its limit:** the search for "Did you mean" stops after 400,000 comparisons a pass, so more misspellings don't add more.
- **The 1 MB case took 1.6 s when first measured.** Each key read searched every declaration in the file for its name. The declarations are indexed by name once now (`declarationFinder`), with the same answers, which also speeds VS Code's pass.
- **On the page:** no long task past the page's own start-up in the real-page runs.

## Checks

- **The real page, both themes:** `verify/editor-warnings/verify-editor-warnings.ts`, 35 of 35. The selector case (underline over `#outlne`, the first row, the hover box and that it stays inside the editor, Copy Debug Info, the drawing unharmed, fixed by fixing the name, the error as before when the `null` is used); the data key; the module; a compile's own warning with the name's hover under it; no page error.
- **A narrow editor:** `verify-narrow-editor.ts`, 6 of 6. At 1024 px with the tree and the Console open (the editor 388 px wide), and at a phone's 390 px, the hover box, the completion list and signature help are each shown, inside the editor.
- **Step 6's checks again,** since the boxes' placement changed: `verify-step6.ts`, 28 of 28 (completion and hover among them).
- **Tests:** `compile-request-import-warnings` (9), `playground-warning-marks`, `language-services/declaration-finder`, and additions to `playground-compile-off-main-thread` (the client carries the list, a compile that didn't ask has none, and the no-worker path answers the same) and `playground-debug-capture`.
- **The code review** (`reviews/editor-warnings-code-review.md`): no defect on the compiler's side; two in the wiring, both fixed (the debug report, and a file opened while another program's compile is out); six more points taken, and every test gap it named closed.
- **The content review** of the four docs changes (`reviews/editor-warnings-docs-review.md`): three must-fixes and three improvements, all taken.
- **The full suite:** 11,671 pass, none fail (8 skipped), on the final code. A run before it had one failure, in step 6's `playground-svg-file-view` ("the view writes 200 lines as it opens…"): it ran while I was building twenty gallery pages, and the test passes alone and in the run after. I didn't find a cause in the test beyond the load.
- **Lint and types:** clean on every changed line; the playground's type check shows its three long-standing errors and no other.
- **`npm run check-links`** on the rebuilt site: 55 pages, 1,898 links, none broken, the two new links on the debug page among them.

## What waits for you

**To approve before the push:**

1. **Four docs changes** (the table in `reviews/editor-warnings-docs-review.md` has each before and after):
   - `docs/svg-import.md`, "In the editor": the selector bullet is back to both tools, and says "An underlined selector doesn't stop the program: `querySelector` gives `null` for it, and `querySelectorAll` gives no elements. Hover the underline to read the warning; in the playground it's also a **warn** row in the console. The playground checks the program in the preview, and the modules it imports, each time that program compiles without an error; a file it doesn't import isn't checked."
   - `docs/data-import.md`, "In the editor": the key bullet is back to both tools, with the same three sentences, opening "An underlined name doesn't stop the program: reading it gives `null`."
   - `docs/debug.md`, "Warnings": the playground's squiggle now ends "hover the squiggle to read the warning;".
   - `docs/debug.md`, "Warnings", a new paragraph: "The editors add warnings of their own about imported files: a name the program reads that the file doesn't have, such as a data file's key or column, or an SVG file's id or class (Data Import, SVG Import). Both editors underline them like the compiler's warnings, with the words on hover; the playground also lists them in its console. They aren't the compiler's: the CLI doesn't print them, the structured result doesn't list them, and strict mode doesn't turn them into errors."
2. **The CHANGELOG entry's changes since you approved it.** It's in `CHANGELOG.md` now, dated 2026-12-05, above the font files entry. What changed:
   - the lead: one sentence on the playground's underlines;
   - **Added › Language services:** the selector's underline is both tools'; the library's new export, `getImportedFileWarnings`;
   - **Added › Playground:** "The editor's warnings" and "Every warning underline says its words on hover"; the Show the picture bullet without its tag and its question;
   - **Added › Documentation and Development:** the docs changes above; three new tests; the two checks and the cost; notes 130 and 131;
   - **Changed:** a pass of underlines over a long program is faster (Language services); the editor's boxes keep to the editor's width (Playground);
   - **Fixed › Playground:** the playground didn't underline a data file's missing key though the docs said so; the console counted the same warning in two files as one. The Documentation bullet that said the docs had been corrected to "in VS Code" is gone, since the playground now does what they said;
   - the test count (11,671) and the reviews' count.
3. **The decisions above,** 3 most of all: every box of the editor keeps to the editor's width. If you'd rather only the warning's box did, or none, say so.

**Then the push,** on your go-ahead, as you chose on note 129: `git push origin b263f9b5:main` (the API's commits), wait for "Deploy pathogen-api", then `git push origin main`, then the read-only checks of production. Nothing built since note 129 touches the API.

**Open, and not in the way of the push:** the list in note 129 (5 to 9), unchanged.

## Your answers on this note (2026-12-05)

"1. approved; 2. approved; 3. a; 4. Proceed with the push."

| | Asked | Answer |
|---|---|---|
| 1 | The four docs changes | Approved |
| 2 | The CHANGELOG entry's changes | Approved |
| 3 | Where the editor's boxes may sit | (a) All of them keep to the editor's width, as built |
| 4 | The push | Proceed: two pushes, the API first |

## Pushed, 2026-12-05

1. `git push origin b263f9b5:main` (526dcc6c..b263f9b5): notes 115 to 125, the approved docs, and steps 0 to 5. "Deploy pathogen-api" (run 47570128969) succeeded in 40 s.
2. `git push origin main` (b263f9b5..aadf7c71): steps 6 to 9, the editor's warnings, notes 126 to 131 and the CHANGELOG. No commit in it touches the API, and no second API deploy started.

About a minute and a half passed between the two pushes.

**Read-only checks of production** after the second push (`tmp/svg/prod-svg-probe.ts`, GET requests only, naming no one):

- `utils/warning-marks.js`, new in the last commit, is served 181 s after the push, with `components/svg-file-view.js` (it holds "Show the picture") and `utils/cm-tooltip-space.js`;
- the library holds `getImportedFileWarnings`, the selector's warning and `querySelectorAll`; the worker answers `svgDetails` and `importWarnings`;
- the docs page has "SVG Import", the underline's approved line, the debug page's new paragraph and the workspace page's SVG files;
- the homepage and Explore answer 200;
- the API's `/me` answers a visitor `200 {"currentUser":null}`.

**Not checked live:** uploading an SVG file to a signed-in workspace and importing it, which would write to production. The dev stack's checks stand for it (`verify-step6.ts`, `verify-editor-warnings.ts`, `api-round-trip.ts`).

**Not released:** the npm package and the VS Code extension, as after fonts (the backlog's "Waiting a while").
