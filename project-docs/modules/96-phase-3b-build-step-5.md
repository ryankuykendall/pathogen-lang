# Phase 3b, step 5: the workspace rules and the API

2026-11-29. Note 91's step 5: "`.csv` and `.tsv` in `DATA_EXTENSIONS`; uploads' reasons and the Excel advice for a CSV that isn't UTF-8; the generated extension message", done when the API tests pass: "a `.csv` saves; 5 MB + 1 byte doesn't; a non-UTF-8 CSV is refused with the advice".

Much was in place from step 2: `.csv` and `.tsv` in `DATA_EXTENSIONS`, so the API, the uploads and the editors take them, and the extension message built from that list (`a workspace holds .pathogen files and data files (.json, .geojson, .topojson, .fold, .csv and .tsv).`), already pinned in the API, upload and project-import tests. What step 5 found missing is below.

## What changed (5a)

| | Before | After |
|---|---|---|
| A CSV import of a file that isn't UTF-8 | `import file "./data/cities.csv" isn't UTF-8 text, so it can't be read. Save it as UTF-8.`, JSON's message | adds `In Excel, save it as "CSV UTF-8".`; a TSV import adds `In Excel, save it as "CSV UTF-8" and import the .csv file.` (docs/data-import.md "Errors") |
| An upload or a project import of such a file, under "Not added" | `cities.csv: isn't UTF-8 text, so it can't be a data file.` | the same reason, then the same advice (docs/workspace-files.md "Uploading files": "A CSV or TSV file that isn't UTF-8 gets the advice an import gives") |
| `Remove with partsFormat from this import.` (a format's name on a JSON file or a module) | built, untested | pinned, for a JSON file, a module, and `formats.partsFormat` |
| The API with CSV and TSV | took them since step 2, untested | six tests |

The advice is one function, `notUtf8Advice(format)` in `src/module-messages.ts`:
- The loader's message takes it, so the CLI and VS Code give it. The playground compiles through the same loader, but a workspace never holds a file that isn't UTF-8: the upload leaves it out.
- The library exports it for the playground's `textOf` (`playground/services/uploads.ts`), which an upload, a project import and a drop on the tree all read bytes through.

Excel's "Unicode Text" is UTF-16 and starts with the bytes FF FE, which UTF-8 never holds, so an import refuses it with the advice. An upload refuses it too, and also a UTF-16 file without that mark, by its NUL bytes. An import doesn't check for NUL bytes, so a UTF-16 file without its mark would read as garbled text in the CLI. Excel always writes the mark, so this is left as is.

## Step 2 missed one Errors row

Step 2 was done when "each Errors row word for word" held, and one didn't: the Excel advice was never built. To find any other, `tmp/phase3/step5-errors-pinned.ts` lists every message in a docs page's Errors table that no test holds word for word. On data-import.md, of 62 messages:
- 9 are in tests with other numbers or file names (`line 14, col 9` in the docs, `line 2, col 5` in a test);
- 3 are built in tests from template strings (the list of hints, `is given twice` for each hint, the extension list);
- 2 weren't pinned: the Excel advice, and `Remove with partsFormat from this import.` (built, untested).

Both are pinned now. The probe isn't a test: its loose matching needs a person to read what it lists.

## The API can't give the advice

Note 91 asked for an API test where "a non-UTF-8 CSV is refused with the advice". The API can't tell that a file is a CSV when its bytes aren't text:
- `PUT /workspace/:id/file` takes a file's raw bytes and no name: a save names the file later, by its hash.
- A save or a create carries each text in JSON, so it's always text by the time it arrives.

The playground reads each file's bytes before it sends anything (`textOf`), and leaves a CSV that isn't UTF-8 out with the advice. The API keeps its plain refusal as a backstop, `400 The file isn't UTF-8 text.`, now pinned with Excel's own bytes.

## Wording (approved 2026-11-30)

The docs give the advice and say an upload gets it, but don't write out the joined line. As built, under "Not added", and approved as is on 2026-11-30:

- `cities.csv: isn't UTF-8 text, so it can't be a data file. In Excel, save it as "CSV UTF-8".`
- `cities.tsv: isn't UTF-8 text, so it can't be a data file. In Excel, save it as "CSV UTF-8" and import the .csv file.`

"Import the .csv file" is the import's word, as the docs say. After a refused upload, it still reads right: save the sheet as CSV UTF-8, upload that file, and import it by its `.csv` name.

## The API tests (tests/api/workspace-data-files.test.ts, "CSV and TSV files")

- A `.csv`, a `.tsv` and a `.CSV` are saved and loaded as sent, their sizes in UTF-8 bytes.
- **An empty CSV** (a new one starts empty, docs/workspace-files.md "Data files") is created, loaded as `text: ''` (not deferred), copied, and stored by itself and saved by its hash. This was the likeliest bug, a check that took `''` for no text, and there isn't one.
- A CSV of exactly 5 MB in UTF-8 bytes (about 2.6 million characters, mostly `ø`) saves; one byte more is refused: `"data/cities.csv" is larger than 5 MB, the most a file of its kind can be.`
- A CSV can't be in `entryPoints`.
- Stored by itself, Excel's plain "CSV" (Windows-1252) is refused; Excel's "CSV UTF-8" has its mark dropped, so its hash is that of the text the playground keeps.

## Other tests

- `tests/data-import-csv-encoding.test.ts` (new): the import's message for a CSV (Windows and Mac Excel), a TSV, Excel's UTF-16 "Unicode Text", a `.CSV`, a CSV with hints, two imports of one file; JSON's unchanged; plain-English Windows-1252 reads, as the docs promise; Excel's "CSV UTF-8" reads (its mark dropped, `\r\n` line ends); the CLI's printed line and exit code.
- `tests/playground-uploads.test.ts`: `textOf` for CSV, `.CSV`, TSV, UTF-16 and JSON; Excel's "CSV UTF-8" read as text.
- `tests/project-import.test.ts`: a project with a CSV that isn't UTF-8 leaves it out with the advice and brings the other CSV in.

## Checks (5a)

- The full suite. One test timed out under the suite's load (`node-host.test.ts`, a download that trickles past its time limit, over a real connection); alone, with the files edited after the suite started, all pass.
- `npm run build`; `npm run typecheck:playground` (the three known errors only); lint on the changed lines.
- This commit's tree alone: 293 files passed, 2 skipped (they need a build).
- A code review: nothing critical, no warnings. Taken: this note said the playground gives the advice through the loader, and a workspace never holds such a file; and an import of UTF-16 had no test. Left: the CLI test spawns the CLI, as `data-import-csv-cli.test.ts` does.

## 5b: in VS Code, an open data file's tab counts only with unsaved edits

Found while checking the advice: a gap from 3a that CSV makes likely. VS Code sent the text of every open data file's tab to the language server and the preview, edited or not. But VS Code shows a file that isn't UTF-8 anyway, with a replacement character for each byte it can't read (or in an encoding it guessed), and the CLI refuses that file. So opening Excel's plain "CSV" in a tab, just to look at it, made the error and its advice go away, and the program read `Troms�` (or, with a guessed encoding, read the file the CLI refuses).

| | Before | After |
|---|---|---|
| A data file open in a tab, nothing unsaved | its text, as VS Code decoded it, stood for the file | the file on disk counts, as in the CLI |
| A data file's tab with unsaved edits | its text | its text, as before |
| Saved, closed, or undone back to the saved text | taken back only when closed | taken back each time; the server is told only about files it holds a text for, so opening a tab rechecks nothing |
| A `.pathogen` tab | its text | its text, as before: the language server reads every open program's text |

One rule, `openTabText` (`packages/vscode-pathogen/src/data-files.ts`), used by all three readers:
- the language server's (`sendDataFiles`, moved from `extension.ts` to `data-file-texts.ts` so a test can drive it, now also on a save);
- the preview's imports (`openBufferText` in `preview.ts`);
- the program list's small drawings (`openTexts` in `preview.ts`).

This is what docs/data-import.md already says ("Data files work as in the CLI"; "Editing or saving a data file redraws the preview"), so no docs change.

Typing in the tab of a file that isn't UTF-8 still counts, as any edit does: the program then reads the tab's text, replacement characters included, until it's saved or reverted. Saving writes that text, so the file is UTF-8 from then on. That's the rule working as meant; the error is there for as long as nothing was changed.

Left as they were (code review):
- **A restarted language server** (vscode-languageclient restarts one that crashed) doesn't get the unsaved text of a data tab until its next edit, nor a `pathogen.maxDataSize` changed since VS Code started. Both were so before this step.
- **A take-back before the save's write lands** (VS Code marks the tab clean as it saves): the server also rechecks a data file's importers when the file changes on disk (`onDidChangeWatchedFiles`, fed by the extension's watcher on every importable extension), so the recheck after the write reads the new text.

### Checks (5b)

- `tests/vscode-data-file-texts.test.ts` (new), with the fake VS Code: the rule; and the sends to the server: nothing for a clean tab at start or when opened, an edit sent after its pause, a save taking it back once, a save during the pause, Don't Save, a tab closed while its text waits and reopened clean, an undo back to the saved text, a `.pathogen` or untitled tab.
- `tests/vscode-preview-panel.test.ts`: Excel's plain "CSV" on disk, open in a clean tab: the preview shows the CLI's error with the advice; typing in the tab draws its text; reverted, the error again. The 3a test's edit is now marked unsaved, as typing makes it.
- With the rule switched off, six of these fail, so they test it.
- `project-docs/modules/verify/verify-3b-step5.mjs` (new), 6/6, against the built artifacts: the package's CLI prints the message with its advice; the browser bundle the playground loads has `notUtf8Advice`; the built extension's rule; the bundled language server underlines the importer with the advice, reads a tab's unsaved text when sent, and the disk again when taken back.
- After `npm run build:vscode`: `verify-3b-step4.mjs` 16/16, `verify-3a-step4.mjs` 15/15 (their results files unchanged but for temp folder names, so not committed).
- The full suite (297 files); this commit's tree alone; lint on the changed lines (the new module keeps the extension's `import * as vscode`; `isProjectDocument` used before its definition is as it was).
- A code review: nothing critical. Taken: the server's comment named the old sender; two more tests (a tab closed while its text waits; a revert in the preview); this note's lines on typing in such a tab, and on the two cases left as they were. The server's comment changed after the last `build:vscode`; the bundle differs only by it.

The scripts drive the built code but not VS Code itself; the installed-`.vsix` hand check stays with the release. To see it by hand: save a CSV with `ø` as Windows-1252, open it in VS Code and leave it unedited: the program that imports it shows the error with the advice.

## For the CHANGELOG (step 9)

- **Core, under 3b's CSV entry:** an import of a CSV or TSV file that isn't UTF-8 says how to save it from Excel (`In Excel, save it as "CSV UTF-8".`).
- **Playground, the same entry:** an upload or a project import leaves such a file out with the same advice.
- **VS Code, under the release's data-files entry, not as a fix:** an open data file's tab counts only with unsaved edits, so a file that isn't UTF-8 is an error as in the CLI. No released `.vsix` had the old behaviour: 3a's `.vsix` waits for the release (backlog.md "Waiting a while").

## Next

Step 6, the playground's engine. Two things from here to check there: the playground handles an empty CSV (`''`) as a file, not as a missing text; and the data check gives the Excel advice only where the loader does, since a workspace never holds a file that isn't UTF-8.
