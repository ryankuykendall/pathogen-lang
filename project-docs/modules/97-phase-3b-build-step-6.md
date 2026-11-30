# Phase 3b, step 6: the playground's engine

2026-11-30. Note 91's step 6: "Workspaces compile with CSV; editing a CSV redraws its programs; a CSV checked with each importer's hints, its dots and error places; Copy Debug Info fences a CSV as `csv`; the typing gate", done when there are "tests for each reader; the typing check". Note 91's amendment, approved the same day, makes the first changes: "The main thread never parses a data file, so typing never stalls, whatever the size", and the wait after a data edit follows the file's last read.

Three commits: 6a the compile, 6b the editor's check, 6c the waits, the fence and the typing gate.

## 6a: the compile reads no data file on the main thread

The amendment named the editor's check. Mapping the playground found two more reads of a data file on the main thread, each at every pause in typing in it:

- **The compile.** `compileAs` read the program's imports on the main thread (`resolveWorkspaceImports` → `resolveModules`), data files included, then posted them as text for the worker to read again.
- **A failure.** Placing a failed compile's errors (`_readFailure`) built the program's import graph on the main thread and ran the program again there (`getDiagnostics`), with its data read. A CSV being typed in fails often (a row half typed has too few cells), so this ran at most pauses.

The program list's drawings and Copy Debug Info built the same graph too. One read of the largest file the playground holds, measured in Node (`tmp/phase3/step6-read-cost.ts`):

| 5 MB file | One read |
|---|---|
| CSV, types read from the cells (144,700 rows) | 120 ms |
| CSV, columns declared | 81 ms |
| JSON | 47 ms |

So moving the editor's check alone would have left a stall of about 120 ms at every pause.

| | Before | After |
|---|---|---|
| A compile's imports | Read on the main thread, data files included, then read again in the worker | The main thread walks them without reading a data file; the worker reads them, once |
| Imports that can't load | Found on the main thread, so a mistake inside a data file was too | The worker's walk finds all of them, in the CLI's order; the panel's text is unchanged |
| A failure's place in the panel and the editor | The program's graph built, and the program run again, on the main thread | Done in the worker, beside the data, and sent back with the failure |
| The program list's drawings, Copy Debug Info | The full graph, data read | The same walk as the compile's, no data read |
| No worker (a page that can't start one) | **Broken:** a data import failed, `Cannot import "./data/cities.csv": the file was not loaded.` The fallback compiled with the data still as text | Runs the worker's own code on the main thread, so data imports work |

### How

- **The main thread's walk** (`resolveModulesWithoutReadingData`, `src/host/load-modules.ts`) does everything `resolveModules` does but read a data file: every path, size, UTF-8 and hint check. It goes through a host that records each answer it gives (`recordingHost`, `src/host/recorded-host.ts`). The walk gives the files whose `@font` directives load, and what a drawing depends on.
- **The worker** (`answerCompileRequest`, `src/compile-request.ts`) runs the unchanged `resolveModules` over a host that gives the same answers (`replayHost`). So every load error and its order, every log line and every value is the CLI's own; nothing in the playground merges errors or writes log lines. The walk runs twice, once on each thread, but only the worker's reads a data file; walking the modules costs little.
- **A path the first walk never asked for** makes the replayed walk throw rather than guess. A test checks both walks ask for the same files across every branch: hints with a mistake, a format imported after its user, a format that isn't written out, one file read by two imports, one read two ways, a CSV mistake met twice, letter case, a folder, a missing file, JSON.
- **The answers are text,** never a memory host's `bytes`, which encodes on read: posting them never encodes a 5 MB text.
- **When the main thread's walk already finds an import that can't load,** no font is loaded, and the worker's answer is the whole list: a missing module and a CSV mistake both show, in the CLI's order, as they did.
- **The no-worker fallback** calls the same `answerCompileRequest`, so it reads data files as the worker does. That fixes the fallback bug above, which 3a shipped.

### What still reads a data file on the main thread

- **The open program's hover, completion and underlines** need the data's values, so their graph reads it (`refreshOpenFileModules`). That graph is built only while a program is open, and is cached by the text and the hints. So:
  - opening a program after editing its CSV reads the CSV once (about 120 ms for 5 MB);
  - **typing an import's hints** (`with { delimiter: ";" }`) reads it again at each pause, since each pause is new hints. This was so from step 3. Moving it off the main thread means the editors get the columns and keys from the worker rather than the values: a change to how completion and the underlines get their data, so it's for you to decide (below, "For your decision").
- **A failure that comes back without its place,** as before 6a: a failure before the worker ran (a font that won't load), a crashed worker, or one asking for more Font slices that can't be had. Its place comes from the program's graph on the main thread. None of these comes from typing in a data file.

### Changed by the order of work

A program whose only mistake is inside a data file used to fail before any font was loaded. Now the main thread's walk finds no mistake, so the program's fonts load first (from the cache, or Google Fonts the first time), then the worker reports the mistake. With a font not yet loaded, the error shows after that download. Font notices don't go with it, as before.

### Tests (6a)

`tests/playground-compile-off-main-thread.test.ts` (new). Its fake worker structured-clones each message both ways and runs the real `answerCompileRequest`. The CSV and JSON readers are counted (`vi.mock`), and a test sees the worker's read counted, so a zero is no read at all.

- The main thread's walk reads no data file; its answers are text alone and clone without encoding; an empty CSV is a file whose text is `''`.
- For each of ten workspaces: both walks ask for the same files; the worker's errors equal `resolveModules`' errors, in order, and their panel text; with none, the output equals `compile` with the CLI's graph.
- Log lines and values: one CSV read two ways, each bound by its own hints, the same as the CLI.
- Placing a failure in the worker gives exactly the diagnostics the main thread made: a CSV mistake, a call that fails in a module, the program's own error. Without `placeErrors`, nothing is placed (the program list needs only the message).
- The compile client posts the recorded answers, never a graph or a value, having read no data file. A load error comes back as a `WorkspaceLoadError` with today's text, its diagnostics, and no font notice.
- With no worker, the same request on the main thread: values bound, a CSV mistake placed.
- `programImports` reads no data file, and a CSV with a mistake is still among the program's files; the editor's own graph isn't built while a data file is open.
- What the worker doesn't place: imports it couldn't read again (an empty list, so the panel reads the message, never the no-project-folder error), and a failure asking for more Font slices, which is retried with them.
- A result that won't clone is posted as a failure (`postAnswer`), so the page hears back.

Two older tests changed with the new shape: `playground-workspace-files.test.ts` (load errors now come from the compile, not the walk) and `compiler-worker-fonts.test.ts` (the fallback's library stand-in gains `answerCompileRequest`).

### Checks (6a)

- The full suite: 298 files passed.
- `npm run build`; `npm run typecheck:playground` (the three known errors only); lint on the changed lines. The worker bundle stays 1.86 MB: it already held the editors' code.
- The real worker in the browser: `verify-3a-step6.ts` on the dev playground, 11/11 (draws, redraws on an edit, places a JSON mistake in the panel, saves).
- This commit's tree alone.
- The semantics audit wasn't run: a one-file program never reaches the import walk, and the CLI's walk is the same code as before with its data read (`resolveModules` and the new walk share `walkImports`), which the full suite and the ten-workspace comparison cover.
- A code review: nothing critical. Taken:
  - the worker lost a failure it couldn't post, and the page would wait for ever (`postAnswer`);
  - placing a failure whose imports weren't read gave the no-project-folder error;
  - a failure retried for Font slices was placed each time;
  - the fallback guards a page served with an older library, as the editor's graph does;
  - this note's lines on typing hints, and on the order of work.

## 6b: the editor's check, in a worker, with each import's hints

| | Before | After |
|---|---|---|
| Where an open data file is checked | On the page (`_markJsonMistake`, the JSON reader), after each pause | In a worker of its own, the data checker (`dataChecker`); the page never reads the file |
| A CSV file | Read as JSON: every CSV showed a JSON mistake (step 2's known gap) | Read as CSV |
| How it's read | One way, JSON | Once for each way the workspace's imports read it, as each import's compile would: its hints, or its format's from a module. No import: its format's defaults (docs/workspace-files.md "Data files") |
| Imports whose hints have a mistake | — | A CSV or TSV file isn't read: the mistake shows at the import, and the hints are what say how to read the file. A JSON file reads one way whatever its imports say, so it's still checked |
| A mistake found by one reading of two | — | Its mark names the imports whose hints find it, in the error panel's words (wording below) |
| The wait after an edit | 150 ms | Twice the last check's time, from asking to the answer, at least 150 ms and at most a second (`dataCheckWait`; note 91) |
| An answer for a text no longer shown | (none: the check was synchronous) | Dropped; the newer text is checked next |
| Typing while a check is out | — | One check at a time: the next goes out when that one comes back, with the text then shown |

How:
- **How the imports read the file** (`dataFileReadings`, `src/host/data-readings.ts`): each Pathogen file that imports it is walked as its own compile walks it, without reading a data file (6a's walk), so a format comes from the module that file imports it from. Readings with the same hints are one, listing every import; the first import's format name stays, as in a compile. Worked out on the page, and kept until a Pathogen file, a path or a folder changes (`services/data-check.ts`): typing in the data file doesn't change them.
- **The reads** (`answerDataCheck`, `src/data-check.ts`) run in the data checker's worker. A mistake that two readings find is listed once, with both imports. The answer says how long the reads took, for the wait.
- **Its own worker,** so a compile cancelled by a keystroke never takes a check with it, and a check never waits behind a compile. It starts with the first data file opened. In a page that can't start a worker, the check runs on the page, as the compile does then: the one case where the page reads a data file.
- **One check at a time.** A pause that ends while a check is out waits for it, then checks the text then shown. Every check sets the pace, its answer used or dropped, so typing faster than a large file reads still spaces the reads out.
- **A check that fails answers why** (`answerDataCheck` never throws), so the editor hears back; a check stopped with its worker is quiet.
- **An import counts whether it's in a program or a module, and this differs from an approved docs line, so it's for your approval.** docs/workspace-files.md says "A CSV file no program imports is checked without hints". As built, a CSV that only a module imports, which no program imports yet, is checked with that module's hints, not without hints. Checked without them, a semicolon file a module reads correctly would show rows with too many cells. Either the docs line becomes "A CSV file nothing imports is checked without hints" (a docs change, with its content review), or the check is changed to count only imports a program reaches.

### Wording for your approval

The docs say the underline "names the import whose hints it's for" but don't write it out. As built, it uses the error panel's own words for an import, `imported from <file> line <n>`, only when the file is read two ways or more. For `prices.csv`, read with `semis` by `main.pathogen` and without hints by `other.pathogen`:

- **On hover over the mark** (the message, then one line for each import whose hints find it):
  ```
  2 cells, but the header has 1. The header is one column, part;price: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.
  imported from other.pathogen line 1
  ```
- **For a screen reader** (the status line under the editor): `Line 2: 2 cells, but the header has 1. … import it with { delimiter: ";", decimal: "," }. (imported from other.pathogen line 1)`. With several imports: `(imported from main.pathogen line 1, parts/kit.pathogen line 2)`. Several mistakes are each a sentence, ending in a full stop, so a screen reader pauses between them.

Read one way, a mark is the message alone, as a JSON mistake's was.

### Tests (6b)

- `tests/playground-data-check.test.ts` (new):
  - the readings: no import; one, with its file and line; the same hints in two files as one reading, other hints as another; a format's hints with its name and module; hints with a mistake (written out, or a format that isn't imported) read nothing; an import whose path differs in letter case isn't this file's;
  - the check: no import reads with the defaults, so semicolons get the delimiter advice; the semicolon hints find nothing; of two readings, the mistake names only its own import, in the compile's words (compared with `resolveModules`' error for the same workspace); one mistake two readings find, listed once with both; hints with a mistake read nothing; JSON as before;
  - the marks and the screen reader's line, one reading and two, and two mistakes at one place in one mark;
  - the wait: 150, 150, 200, 600, 998 and 1000 ms after reads of 0, 40, 100, 300, 499 and 800 ms;
  - the readings are worked out once while the CSV is typed in, and again when the program's import changes;
  - the data checker posts to its own worker and hears back.
- `tests/playground-editor-data-file.test.ts`: the JSON mark now follows the checker's answer; an answer for a text no longer shown is dropped (it fails with that check taken out); with a worker slower than the typing, one check is out at a time, and a dropped answer's 400 ms sets the next wait to 800 ms (it fails, 150 ms, with the old order).
- Added after the code review: a JSON file imported only with hints is still checked; one file importing the same CSV twice with the same hints in another order is one reading; a check that fails answers why.

### Checks (6b)

- `project-docs/modules/verify/verify-3b-step6.ts` (new) on the dev playground, with the real compile worker and data checker, 13/13: the main draws a circle per CSV row; `prices.csv` has one mark, naming `other.pathogen`'s plain import, and the format's reading finds none; the screen reader's line names it too; `orphan.csv`, imported by nothing, is checked without hints; an edit to `cities.csv` redraws; a row with a cell too many is marked at its line (no import named: one reading), shown in the panel under `data/cities.csv` with `imported from main.pathogen line 1`, and dotted in the tree; fixed, all three go; the page started the workers; no page errors.
- `verify-3a-step7.ts` again: the JSON marks pass in both themes (32 checks). Its two failures are the new-file dialog's list, which the script expects to hold four extensions: it has six since CSV and TSV came in step 2. The script is out of date, not the dialog; step 7 checks the dialog again.
- The full suite; this commit's tree alone; `npm run build`; the typecheck (the three known errors); lint on the changed lines.
- A code review. Taken:
  - **critical:** the wait followed only answers that were used, so typing faster than a large file reads never slowed the checks; now every check sets it;
  - checks could queue behind each other in the worker: now one is out at a time;
  - a check that threw in the worker had no answer;
  - a JSON file imported only with hints wasn't checked;
  - the screen reader's line runs mistakes together without a stop;
  - tests for each, and for one file importing the same CSV twice.

  Left, with the reason:
  - **A CSV whose imports all have hint mistakes isn't checked.** Read with the defaults instead, a file with semicolons would show rows with too many cells while you're still typing its `delimiter`: the import's own mistake says what's wrong.
  - **Readings with the same hints share the first import's format name,** which a mistake's advice may name. A compile does the same, so the check gives the compile's words.

## 6c: the wait after a data edit, Copy Debug Info, the typing gate

| | Before | After |
|---|---|---|
| The redraw after a data edit | 150 ms after the last key | Twice the last compile's time, from asking to the answer, 150 ms to a second (`dataCheckWait`, the editor's check's rule) |
| A CSV file in Copy Debug Info | Fenced as `json` | Fenced as its format: `csv`; `tsv` for a TSV; `json` for JSON, GeoJSON, TopoJSON and FOLD |
| An empty CSV (a new one starts empty) | Untested in the playground | A file with no rows: the check finds nothing, imported or not; the compile reads `[]` (6a's test) |

The Excel advice from step 5 never shows in the editor's check: it reads the text the workspace holds, which is always UTF-8 (an upload leaves anything else out).

### The typing gate

`project-docs/modules/verify/verify-3b-step6-typing.ts` on the dev playground in headless Chrome. The program imports a 5.1 MB CSV of 140,839 short rows, the largest the playground holds, and a small one. Each run types three bursts of ten keys, 100 ms apart, with 1.5 s pauses, into line 2 of a CSV. Long tasks are the page's (`PerformanceObserver`, which reports only tasks of 50 ms or more). A long task can't be traced to its cause, so the small CSV, typed the same way, is the control. The table is the last of five runs (`verify-3b-step6-typing-results.json`), with the spread over the five where it varied.

| | Measured |
|---|---|
| Long tasks while typing in the 5 MB CSV | 2, the longest 62 ms (five runs: 1 or 2, the longest 56–63 ms). The control: 1, 54 ms (51–54 ms). None over 100 ms, the gate: no read on the page, which would take 70–90 ms on its own |
| One read of the 5 MB CSV in the worker | 72–90 ms |
| Each redraw while typing (the compile reads the CSV in the worker) | 91–111 ms, so the next waits about 200 ms |
| A cell too many typed: its underline after the last key | 199 ms (199–208 ms) |
| Fixed: the underline gone after the last key | 243 ms (236–244 ms) |
| A late answer: the mistake taken back on the page the moment its check is sent, five times | 10 checks sent, 5 answers shown, each for the text taken back and marking nothing: the 5 late answers were dropped |
| Typing an import's hints in the program (the decision below) | 2 long tasks, the longest 98 ms (93–100 ms over three runs), with 2 pauses after new hints |

Before 6a and 6b, each pause in typing in that CSV would have read it on the page at least once, for the compile: 70–90 ms in this browser (120 ms in Node), and more while a row was half typed. That's estimated from the read time and the code paths, not measured in the browser before the change.

`_lastCompileMs` follows any compile, not only one after a data edit: after a slow program, the first edit to a small CSV can wait up to a second, and the next compile sets it back. A workspace that loads starts it again at 0.

### Tests and checks (6c)

- `tests/playground-debug-capture.test.ts`: a CSV, a TSV and a GeoJSON file fenced by format.
- `tests/playground-data-check.test.ts`: an empty CSV, imported or not, has nothing marked.
- The typing gate above, 7/7, and `verify-3b-step6.ts` again, 13/13.
- This commit's tree alone; lint; `playground/CLAUDE.md`'s compile flow brought up to date.
- A code review: nothing critical. Taken: the late-answer check passed on one answer, so it now takes the mistake back on the page the moment its check is sent, which makes every round's answer late; the table's numbers now come from the saved run; the long-task threshold and the runs are said; `_lastCompileMs` starts again when a workspace loads; the test's library stand-in is put back.

## Every reader of a data file in the playground's engine

Note 91's done-when for step 6 is "tests for each reader". Each place the engine reads a data file, the import graph, or a file's kind, with what covers it:

| Reader | Where | Covered by |
|---|---|---|
| The compile's imports | `resolveWorkspaceImports` on the page; `answerCompileRequest` in the worker | `playground-compile-off-main-thread.test.ts` (ten workspaces against the CLI); `verify-3a-step6.ts` 11/11; `verify-3b-step6.ts` 13/13 |
| The no-worker fallback | `fallbackSync` | `playground-compile-off-main-thread.test.ts` ("with no worker") |
| A failure's place in the panel and the editor | `placeErrors` in the worker; `_readFailure` | `playground-compile-off-main-thread.test.ts` (three kinds against the main thread's own); `verify-3b-step6.ts` (the panel) |
| The program list's drawings | `programImports` | `playground-compile-off-main-thread.test.ts` |
| Copy Debug Info: the files reached, the fence | `programImports`; `debug-capture.ts` | `playground-compile-off-main-thread.test.ts`; `playground-debug-capture.test.ts` |
| The error places and the tree's dots | `error-place.ts` (its file pattern comes from `DATA_EXTENSIONS`) | `playground-error-place.test.ts` (a CSV row's error, file and line, no column: added with this note); `verify-3b-step6.ts` (the dot) |
| The editor's check of an open data file | `services/data-check.ts`; the data checker | `playground-data-check.test.ts`; `playground-editor-data-file.test.ts`; `verify-3b-step6.ts` |
| The waits after a data edit | `dataCheckWait`: the check and the redraw | `playground-data-check.test.ts`; `playground-editor-data-file.test.ts`; the typing gate |
| The open program's hover, completion and underlines | `refreshOpenFileModules` (reads on the page) | step 3's tests; "For your decision" below |
| Whether a file is data | `isDataFile` (the engine's `workspaceFileKind`, from `DATA_EXTENSIONS`) | steps 2 and 5's tests |
| An open CSV's highlighting, and the read-only viewer's language | `_dataExtensions`, `viewerLanguage`: still JSON | step 7, the UI |

## For your decision

Typing an import's hints re-reads its data file on the page at each pause in typing: 93–100 ms for a 5 MB CSV, so the editor hitches once at each pause while you type `with { … }`. It comes from step 3: hover, completion and the "has no column" underlines read the file's values, on the page, with the hints as typed. Each new set of hints is a new reading; a hint at its default reads nothing new.

1. **Leave it,** and add it to the backlog. It happens only while typing the hints of an import of a large file, about once a pause, and never while typing in the data file or anywhere else in the program.
2. **Move the editors' reads to a worker too.** The worker would read the file and send back what the editors use: each column's or key's name and type, and the rows' shapes, never the values. That changes how hover, completion and the underlines get their data (`src/language-services/data-shapes.ts`), so it would be a step of its own, with its own tests, before step 7.
3. **Read for the editors only after a longer pause,** say 600 ms, when the hints change. The hitch comes less often but stays as long.

Options 1 and 3 keep a known exception to the amendment you approved, "The main thread never parses a data file, so typing never stalls, whatever the size": two places still read on the page, typing an import's hints and opening a program after its CSV changed (one read, about 80 ms at 5 MB). Only 2 keeps the promise whole, and you said a better opportunity for the experience should be taken. I'd still take 1: the hitch happens only with a file of several MB, at most once a pause, while typing the hints of its import, and 2 rebuilds step 3's data path late in 3b. If the promise should hold everywhere, 2 is the way.

## Live on pathogen.studio: the no-worker fallback

3a's fallback, pushed on 2026-11-24, is live: in a page that can't start the compile worker, every data import fails with `Cannot import "./data/gears.json": the file was not loaded.` The fallback compiles the posted graph with its data files still as text (`git grep` shows the pushed `fallbackSync` calls `lib.compile(source, compileOptions)` at `playground/services/compiler-worker.ts:541`). Browsers start workers almost everywhere, so few pages take this path. 6a fixes it, but main can't be pushed until step 9. A standalone fix on the pushed main is one line, `graphFromMessage` before the compile, as the worker did; it goes out only on your word.

## For the CHANGELOG (step 9)

- **Playground, Fixed:** in a page that can't start the compile worker, a program that imports a data file failed with `the file was not loaded`. (3a shipped this.)
- **Playground, Changed:** typing in a large data file no longer stalls the editor: the compile reads it in the worker, once, where it read it on the page too. A failure's place is found in the worker too.
- **Playground, under 3b's CSV entry:** an open CSV file is checked with the hints of the imports that read it, in a worker; read two ways, a mark names the import whose hints find it. Copy Debug Info fences a CSV file as `csv`.
- **Playground, Changed:** after an edit to a large data file, the check and the redraw wait about twice as long as the last one took (150 ms to a second), so they don't queue reads they'd throw away.

## Your answers, 2026-11-30

"1. a; 2. a; 3. b; 4. a;"

1. **The wording (6b) is approved as built:** on hover, the message, then `imported from <file> line <n>` for each import whose hints find it; for a screen reader, the same in brackets after the message. Only when the file is read two ways or more.
2. **The docs change to match the build.** Drafted as "A CSV file nothing imports is checked without hints.", then put through a content review (`reviews/phase-3b-step6-docs-review.md`), which put it in the page's own words: "A CSV file that no program or module imports is checked without hints, so it's read with commas between cells (tabs in a `.tsv` file)." The section's opening says "A program or a module imports one", as docs/modules.md does. Committed only once you've seen the review and approved it: approved as reviewed on 2026-11-30 (note 98, "Your answers").
3. **The no-worker fallback waits for step 9.** No fix goes out on its own; 6a's fix ships with 3b, and its CHANGELOG item is above.
4. **Typing an import's hints stays as it is,** on the backlog: "Typing an import's hints reads its data file on the page" (`backlog.md`, Performance). The two reads on the page stay the known exceptions to "the main thread never parses a data file".

## Next

Step 7, the playground's UI: the CSV kind and its sheet icon, the CSV highlighting (an open CSV is still highlighted as JSON) and the read-only viewer's language, the dialog's two entries starting empty, Format Document off, the console's log lines, the storybook's stale message. Its verify script also takes `verify-3a-step7.ts`'s dialog check, out of date since step 2.

