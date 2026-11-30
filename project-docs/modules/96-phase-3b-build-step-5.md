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

## Wording for your approval

The docs give the advice and say an upload gets it, but don't write out the joined line. As built, under "Not added":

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

## Next

Step 6, the playground's engine. Two things from here to check there: the playground handles an empty CSV (`''`) as a file, not as a missing text; and the data check gives the Excel advice only where the loader does, since a workspace never holds a file that isn't UTF-8.
