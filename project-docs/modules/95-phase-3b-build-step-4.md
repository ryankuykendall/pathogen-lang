# Phase 3b, step 4: VS Code

2026-11-29. Note 91's step 4: CSV imports in VS Code, done when "the preview redraws on a CSV edit; hover and completion in the built `.vsix`".

## What changed

| | Before | After |
|---|---|---|
| The preview's message to its webview | each data file by its path: `{ path, text, name, importedFrom }` | each reading by its key, with its format and hints (and a format's name for its advice), plus which reading each import is (`dataKeys`) and the loader's log lines |
| The webview reading it | its own copy of the JSON reader, cached by path: a CSV read with hints was read as if it had none, and two readings of one file collided | the bundled library's `graphFromMessage`, the playground worker's path: each reading read as its import reads it, through the loader's cache, once a text |
| The VS Code fixture project's preview | failed: `sizes.csv` was read with commas (note 93) | draws what the CLI draws |

`modulesForCompile` (preview-modules.ts), which the tests use to read the message as the webview does, calls the same function.

## Already in place from earlier steps

- The extension's list of data extensions, and the watchers' glob built from it, take in `.csv` and `.tsv` (step 2).
- The language server's rechecks follow a data file by its path, whatever its hints (`editorModulePaths`, fixed in step 2's review).
- An open data file's unsaved text reaches the server by path (`pathogen/dataFile`), so a CSV edit rechecks its importers.
- The TextMate grammar colours `with { … }` (step 1a).
- Hover, completion and the underlines are the shared language services (step 3).

## Checks

- **Built:** `npm run build:vscode` compiled the language server and the extension against the new library types, and packaged `dist-vsix/vscode-pathogen.vsix`.
- **`project-docs/modules/verify/verify-3b-step4.mjs`, 16/16** (new), against the built code:
  - the extension host's message;
  - the real webview under its CSP: a CSV read two ways (inline hints and a format from a module) draws what the CLI draws within 1e-9; an unsaved CSV edit redraws;
  - the bundled language server over stdio:
    - hover on a CSV import read with hints;
    - a row's columns after a dot;
    - the hints inside `with { }`;
    - the whole list after `columns: `, as plain text;
    - the "has no column" warning;
    - an unsaved CSV edit rechecking its importer, and closing it;
    - a format's mistake on its name after `with` and at its line in the open module;
    - a half-typed clause's message.
- **Reruns:** `verify-3a-step4.mjs` 15/15 (JSON through the new webview path; C4 now shows the PascalCase types), `verify-step6d-preview.mjs` 8/8 (modules through the new path).
- **Tests:** `tests/data-import-csv-vscode.test.ts` (new: the message, drawing, an unsaved CSV, the fixture project, JSON keyed by path, the server's recheck); the 3a VS Code tests now pass the library to `modulesForCompile`.
- The full suite; lint on the changed lines (the new test keeps the 3a VS Code test's imports, which lint flags the same way there).
- A code review: no critical findings. Taken:
  - the webview page's own copy of the rebuild (`graphFromUpdate`, inline in its script) had no test: one now runs it, taken from the page, against the real library, and compares it with `modulesForCompile` and the CLI;
  - the test's third import logs a row, which reading it with the wrong hints would change, rather than a count, which it wouldn't.

  Noted, left as is:
  - **A reading the webview can't read** is left out, so the import falls back to the path's only other reading, if there is exactly one. It can't happen while the extension host and the webview run the same library from one `.vsix`.
  - **Each reading's text crosses to the webview,** so a 40 MB file imported with three sets of hints sends about 120 MB a redraw. Sending each text once would need the webview to rejoin them. Worth doing only if someone imports one large file several ways.

## For you, when you want it

The scripts above drive the built code, but not VS Code itself. The hand check of an installed `.vsix` stays with the release (backlog.md "Release"). To try it now: `npm run build:vscode:install`, then open `packages/vscode-pathogen/test-fixtures/modules/main.pathogen` and its preview. It draws two small gears from `sizes.csv` and three marks from `marks.csv`. Hover `sizes`, and type inside its `with`.

## Next

Step 5: the workspace rules and the API. Much is in place from step 2: `.csv` and `.tsv` in `DATA_EXTENSIONS`, so the API accepts them once deployed with them, and the generated extension message. Left are the API tests note 91 names (a `.csv` saves; 5 MB and one byte doesn't; a CSV that isn't UTF-8 is refused with the Excel advice) and the uploads' reasons.
