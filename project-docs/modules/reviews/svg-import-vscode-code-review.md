# SVG import, step 7 (VS Code): code review

2026-12-04. The code reviewer agent on the working tree before step 7's commit. It read the changed sources in `packages/` and `src/`; it ran nothing, and didn't read the new tests, the docs sentence or the check script.

**No blocker.**

## Should fix

| # | Finding | Done |
|---|---|---|
| 1 | **The program list's row with no line (`wholeFile`) might change rows for data files too.** The mark is on every load error type, and the reviewer couldn't confirm which readers set it. | Checked: only the SVG reader sets it, for a file that isn't SVG at all (`readDataFile`, `src/host/load-modules.ts`). The JSON and CSV readers always give a line; a file over the size limit or not UTF-8 is an error at the import. Pinned by a test: a JSON mistake (`Error in data/gears.json line 3`), a file that isn't UTF-8 (`Error in rows.pathogen line 2`), a module that doesn't parse (`Error in parts/broken.pathogen line 2`). |
| 2 | **The type-check test skips, without failing, when the library isn't built.** On a CI job that tests without building it would never run. | Left, and said here: no CI job runs the suite (the one workflow deploys the API). The test's title says what it needs when it skips, as the preview panel's tests do. Its header says it is as fresh as the last build. |

## Nits

| Finding | Done |
|---|---|
| `isDataFile` had no caller left in the extension. | Removed. The extension asks one thing of a file: is it one an import reads (`isImportedFile`). The data files' test asks that now. |
| An SVG file created or deleted (build output, icons) rechecks every open document, as a JSON file does. | Left: it may be the file an import couldn't find, and it changes the list completion offers. The comment there says so. |
| Any saved `.svg` now counts as a project document: does typing in one no program reads redraw the preview? | No. Tested: an icon changed on disk, and typed in, posts no update. (The program list is read again, as for any JSON tab.) |
| Other classes with `private` members (the error classes, the JSON and CSV readers, the shape builder): are any reachable from `Value`? | None is: the type-check test would fail if one were, and it passes. |

## Checked and clean

- Every place in the extension and the server that asked "is this a data file?" now asks "is this a file an import reads?": the preview's watcher and its open documents, the texts sent to the server, the tab's rule, the glob, the server's watched-files handler.
- A changed SVG file no program reads is cheap: the preview refreshes only for a file it watches (or when an import failed), and the server rechecks only the documents that depend on it.
- The tab's rule: names in capitals count; `.svgz` doesn't; untitled documents are skipped.
- Removing `private` from `SvgDocument` and `Paint`: nothing outside their files reaches the members; exporting `Walk` is harmless.
- Running `tsc` from the test through Node and the repository's own TypeScript is sound, and a failure's first lines are what the test shows.
