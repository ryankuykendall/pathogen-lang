# Where code asks what kind a workspace file is

2026-12-04, before step 5 added the kind `svg`. From a search of `src/`, `website/api`, `api/src`, `playground/`, `scripts/`, the VS Code packages and `tests/` for every place that calls `fileKind`, compares a kind, or tests an extension to decide what a file is. Line numbers are as of commit `924a621b`.

**Done in step 5** (note 125): `src/workspace/files.ts` (the kind, its limit, `ALLOWED_KINDS`, the sentence), `website/api/workspace-store.ts` (the three places that sent an SVG file as an empty text), `website/api/router.ts:961`, `playground/services/workspace-create.ts:100`.

**For step 6**, when the playground holds an SVG file. Today `canHold` refuses one, so none of this can be reached.

## What the compiler won't catch

- Local engine types return a plain string: `workspaceFileKind?: (p) => string | null` in save-limits, workspace-create, snapshot-viewer-files, review-entry. No exhaustiveness check fires.
- Three `KIND_NAMES` maps are `Record<string, string>` and fall back quietly: `playground/services/uploads.ts:162`, `save-limits.ts:28`, `components/font-file-view.ts`.
- The browser bundle doesn't export `isSvgPath` or `importFormatOf`: playground code tests `workspaceFileKind(p) === 'svg'`.

## Would break

| Where | What happens to `logo.svg` |
|---|---|
| `playground/services/workspace-edits.ts:216` `isProgram`, `:1223` `entryPointsAfterEdit` | Taken for a program and added to the entry points: `planUpload` (1094, 1103) refuses every upload that holds one, with the server's "isn't a .pathogen file"; `planDuplicate` (1004) and `planSetMain` (1201) too |
| `playground/services/project-import.ts:524-529`, `544-558` | A project with an SVG file fails at create, for the same reason |
| `workspace-edits.ts:195-196` `extensionFor`, `936-941` `renamedPath`; `components/file-tree.ts:263`, `293-297` `stemOf` | Rename gives `badge.pathogen`, or `logo.svg.pathogen`: the file's kind changes silently |
| `playground/services/uploads.ts:132` `canHold`, `components/file-tree.ts:206` `pickAccept` | Refuse it. **Turn these on last:** before the two rows above are fixed, every upload with an SVG file fails whole |

## Shown and compiled as a program

- `playground/services/workspace-files.ts:74-83` (`isDataFile`, `isFontFile`: an SVG file is neither), `:195-202` `fileToOpen` (can open first), `:261-269` `programToShow` (can be the program shown).
- `playground/components/workspace-view.ts:1873-1881` (tree row is a program: its icon, Set as main), `:2341`, `:2387-2390`, `:2421-2423`, `:2472-2475`, `:2496-2498` `_isProgram` (in the program chip, drawn small, counted, compiled), `:925` (offers the old `${` migration), `:1805`, `:3121` ("Copy error details" calls it a program).
- `playground/components/file-tree.ts:1003-1006` (Set as main offered), `:1471-1472` (drags as a program).
- `playground/services/program-list.ts:57-66`, `163-181`.
- `playground/services/open-files.ts:19` (`TabKind` has no svg), `:127` (anything not `.pathogen` is `data`: braces icon).
- `playground/services/workspace-modules.ts:104-109` (`.svg` never offered in import-path completion; its text parsed with `isModuleSource`), `:150` (an open SVG file builds an import graph read as Pathogen).

## The editor

- `playground/components/code-editor-pane.ts:282-284` (not read-only), `:291-293`, `:601-607` (gets the full Pathogen editor on up to 5 MB), `:1050`, `:1066` (Format Document runs on it), `:1097-1128` (compile marks).
- `playground/components/app-breadcrumb.ts:427` (Format Document enabled).
- **Don't route it through the data editor:** `src/data-check.ts:64` reads anything that isn't a data file as JSON (`dataFormatOf(path) ?? 'json'`), via `code-editor-pane.ts:625-675` and `playground/services/data-check.ts:83-93`.

## Smaller

- `playground/services/error-place.ts:55`, `63-76`: patterns come from `['.pathogen', ...DATA_EXTENSIONS]`, so `logo.svg line 3, col 5: …` isn't placed in its file.
- `playground/services/save-limits.ts:24-61`: the message says "a file".
- `playground/services/uploads.ts:169-181`, `353-357`: "a file"; a non-UTF-8 SVG file "can't be a .pathogen file".
- `playground/utils/debug-capture.ts:61`, `190-234`, `388-392`: fenced as Pathogen, full line limit, "program, N lines".
- `playground/utils/deferred-files.ts:97`: "its larger data files couldn't be read yet".
- `website/api/snapshots.ts:169-177` `programProblem` doesn't check that a snapshot's program is a `.pathogen` file (true for a data file today too).

## Icons, kinds and views to add

- `playground/utils/file-icons.ts:15-97` (`FILE_ICONS`, `fileIcon`), `playground/utils/file-tree-rows.ts:12` (`TreeFileKind`), `:18` (`FieldKind`), `components/file-tree.ts:240-246` (`FIELD_LABELS`).
- Viewers (snapshots page, review screen, View source): `playground/components/shared/source-files.ts:54`, `143-148`, `176-183`, `566-571`, `633-638`, `1008-1019`, `1044-1046`; `playground/utils/snapshot-viewer-files.ts:38-105` (parses up to 1M characters of SVG with `isModuleSource`); `playground/utils/detail-source-files.ts:96-103`; `playground/utils/cm-json-language.ts:32-38` (`viewerLanguage`: anything else is `'pathogen'`).
- The import card: `playground/components/views/new-workspace-view.ts:905-928` has no row for SVG files.

## VS Code (step 7): separate from the kind

- `packages/vscode-pathogen/src/data-files.ts:7` (its copy of the extensions), `13-17`, `30-37`, `40` (`IMPORTABLE_FILES_GLOB`): `.svg` left out of all four.
- `extension.ts:65`, `preview.ts:212-227`: an SVG file changed on disk never triggers a recheck or a redraw. `data-file-texts.ts:32`, `preview.ts:153-158`, `616-619`, `637-643`: an unsaved SVG tab isn't sent.
- `packages/pathogen-language-server/src/modules.ts:46-47` already lists `.svg` (through `importFormatOf`).

## Tests that name kinds or the sentence

- Updated in step 5: `tests/api/workspace-files.test.ts`, `tests/api/workspace-data-files.test.ts:106`, `tests/project-import.test.ts:38`, `tests/playground-uploads.test.ts:108,174`, `tests/playground-new-workspace-import.test.ts:153`.
- For step 6: `tests/project-import.test.ts:279-304` (`out/main.svg` left out: the canary for the entry-points bug), `tests/playground-font-import-card.test.ts:90-91` (the picker's list), `tests/playground-uploads.test.ts:118`, `tests/playground-open-files.test.ts:64`, `tests/playground-error-place.test.ts:114`, `tests/playground-snapshot-viewer-files.test.ts`, `tests/playground-detail-source-files.test.ts`, and the whole of `playground-save-limits`, `playground-workspace-edits`, `playground-workspace-files`, `playground-cm-json`.
- Keep as they are: `tests/playground-new-data-file-dialog.test.ts:69` and `tests/data-import-vscode.test.ts:66` (SVG is not a data extension).
