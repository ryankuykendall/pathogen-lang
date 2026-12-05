# SVG import: VS Code (step 7)

2026-12-04. Step 7 of note 118's plan: SVG import in the VS Code extension and its language server, with the `.vsix` rebuilt and checked against what it ships.

## Before and after

| In VS Code | Before | Now |
|---|---|---|
| The `.vsix` | **Didn't build** (since step 3; see below) | Builds |
| `import plate from "./art/plate.svg";`, saved files | Read from disk by the shared loader, once it built | The same |
| Editing the SVG file in a tab, unsaved | Nothing redrew or was checked again until the program itself was edited | The preview redraws from the tab's text, and the open programs that import it are checked again |
| Saving the SVG file, or changing it outside VS Code | Nothing until the program was edited | The preview redraws; the programs that import it are checked again |
| An `.svg` no program imports (an icon) changing | — | Nothing is redrawn or rechecked |
| The program list's row for a file that isn't SVG | `Error in art/plate.svg line 1` | `Error in art/plate.svg`, as the playground's row says it |
| Hover, completion inside `querySelector("…")`, the underline | From the shared engine (step 4), once it built | The same, checked in the built server |

## The `.vsix` hadn't built since step 3

`npm run build:vscode` failed: the language server no longer type-checked against the library. Nothing else showed it. Every test passed for four steps, because tests read the sources and the server is compiled against the built type declarations.

- **Why.** The library ships two bundles of declarations, one for `pathogen-lang` and one for `pathogen-lang/node`. Each declares the language's `Value` type for itself. The server takes an import graph from the second and hands it to the first, which works while the two declarations describe the same shape. Step 3 put the SVG document inside `Value`, and `SvgDocument` and its `Paint` are classes with `private` members. TypeScript treats two declarations of a class with private members as unrelated types, whatever their shape.
- **The fix.** Those two classes have no `private` members now. The members that were private are marked internal in their comments. Nothing at run time changes.
- **So it can't hide again:** `tests/language-server-typecheck.test.ts` type-checks the server against the built declarations, as the `.vsix` build does. It failed against the old build and passes against the new one. It needs `npm run build`, and is as fresh as the last build: after changing a type in `src/`, build first.

No release went out in that state: nothing has been pushed since before step 0.

## What was built

| File | What |
|---|---|
| `packages/vscode-pathogen/src/data-files.ts` | `IMPORTED_EXTENSIONS` (the data extensions and `.svg`) and `isImportedFile`, which replaces `isDataFile`: the extension asks one thing of a file, whether an import reads it. The watchers' glob takes in `.svg`. An SVG file's open tab follows a data file's rule: it stands for the file only with unsaved edits |
| `…/data-file-texts.ts` | An SVG tab's unsaved text goes to the language server, and is taken back on a save or a close |
| `…/preview.ts` | An SVG file changed in a tab or on disk redraws the preview when the program shown reads it |
| `…/program-drawing.ts` | A mistake that is the whole file's gives the row no line |
| `packages/pathogen-language-server/src/server.ts` | An SVG file changed on disk rechecks only the documents that read it |
| `src/index.ts` | Exports `importFormatOf` for the server |
| `src/svg-file/document.ts`, `paint.ts` | No `private` members |

`DATA_EXTENSIONS` in the extension is unchanged and still means data files: an SVG file is imported by a name as a data file is, but isn't one.

## Decisions I made, for you to confirm

1. **An SVG file's open tab counts only with unsaved edits,** exactly as a data file's does (note 96). A tab with nothing unsaved reads from disk, as the CLI does.
2. **The `pathogen.maxDataSize` setting covers SVG files too,** as `--max-data-size` does in the CLI. Its description now says "data file or SVG file".
3. **Typing the opening quote of `querySelector("` doesn't open the list;** `#` or `.` does, or asking for completion. The same in the playground. The quote opens a list only inside an import's path.
4. **No `private` members on `SvgDocument` and `Paint`** (above). The other way to fix it was to change how the library's declarations are bundled, which is a larger change to the build for the same result.

## Wordings

One sentence added to the docs (`docs/svg-import.md`, "In each tool"), for your approval: `In VS Code, editing or saving an SVG file redraws the preview when its program is shown, and rechecks the open files that import it, as for a data file.` It's the data-import page's own sentence with the file's kind changed. It hasn't had a content review of its own: it goes into the review of every docs change since the last one, before the CHANGELOG (step 9).

One setting's description: `The largest data file or SVG file an import reads, in megabytes, …` (was "The largest data file an import reads").

No new messages. Those checked in the built extension are the CLI's and the engine's: `art/notes.svg isn't an SVG file: its first element is <html>, not <svg>.` with `imported from main.pathogen line 1`, and `art/plate.svg has no element with the id outlne. Did you mean outline?`

## Checks

- **Against what the `.vsix` ships** (`verify/svg-import/verify-step7-vscode.ts`, after `npm run build:vscode`; results in `verify-step7-vscode-results.json`): 19 checks, all passing.
  - **The extension's code:** the watchers' glob; an SVG file is one an import reads and not a data file; the tab's rule; the preview's message carries the file as text; a file that isn't SVG stops the preview in the CLI's words.
  - **The real preview page under its content security policy,** with the bundled library: it reads the SVG text itself and draws what the CLI draws, path for path; an unsaved edit redraws; no policy violations, no page errors. Screenshot: `verify/svg-import/step7-vscode-webview.png`.
  - **The bundled language server over stdio:** hover on the import's name; completion inside `querySelector("#…")` in the file's order with what each is, and after a dot its classes; completion inside an import's quotes lists `.svg` files as `SVG file`; the underline on a selector that matches nothing; an unsaved SVG edit, its take-back, and a save on disk each recheck the program; the missing element used is the compile's error; a file that isn't SVG is an error at its import.
- **Tests:** `tests/svg-import-vscode.test.ts` (the lists pinned to the library's, the tab's rule, the shared helpers, the preview's message drawn against the CLI's reading, the server's imports, hover, completion, the underline); an SVG tab in `tests/vscode-data-file-texts.test.ts`; three cases for the preview panel (an unsaved tab; a save on disk, with an icon that changes nothing whether saved or typed in; a file that isn't SVG, then fixed); the program list's small drawing and its rows; the type-check above. The full suite passes.
- **Code review:** no blocker (`reviews/svg-import-vscode-code-review.md`). It asked whether the row with no line could change data files' rows: it can't, and a test now pins those rows.
- **Not run:** the hand check of an installed `.vsix` in VS Code, which stays with the release, as for fonts and 3b. To try it now: `npm run build:vscode:install`, then open a folder with an SVG file and a program that imports it.
