# Font files, build step 3: the playground's store and carriers

2026-11-30. Note 104's step 3. Local, not pushed. The playground still refuses fonts at the door (decision 2) until step 5, so nothing here is reachable from the UI yet: each piece is tested by unit tests, and at the end on the dev stack with workspaces made through the API (a font stored with `PUT /workspace/:id/font`, then saved by its hash), as 3b's step 8 carried its files.

## What the map found

- **Every reader of a deferred file decodes it as text.** `isDeferred` (`utils/deferred-files.ts:22`) checks only `deferred`; `fetchReader` and `workspaceApi.fileText` return `response.text()`. A workspace holding a font would load through `withDeferredTexts` with the font as garbled text; `filesWithoutText` would then pass, autosave would arm, and the next save would send that "text", which the API refuses. The same misread is in Make public (`landing-view.ts:254`), the snapshots page, the review screen and the admin thumbnails page. So a font is never a deferred text: the readers skip fonts by kind.
- **The store and every edit are texts only:** `workspaceFiles: Record<string, string>`, `WorkspaceState.files`, `RenderedFiles.texts`, the rename/move/delete/upload planners, autosave's hash, body, saved hashes and save limits.

## The design

- **Fonts are held apart, by hash:** `workspaceFonts: Record<path, { sha256, size }>` beside the texts, in the store and in `WorkspaceState` (`fonts`). Their bytes are fetched by hash when a program uses one (step 4) or a carrier needs them (a download), through `GET /workspace/:id/file/:sha256`, which the browser keeps (`immutable`), and a session cache by hash.
- **Autosave names fonts by hash, always:** `{ sha256 }` in every body; the workspace's hash counts them (it must match the server's); its saved hashes are the texts' only, since a font always goes by hash; the save limits count their sizes (20 files, 50 MB).
- **Edits carry fonts:** delete, move and rename take the fonts map along; a font's rename or move uses step 1's `fontEditsForMoves`, and a program's move its own `@font` paths.
- **Adding a font** (reachable from step 5): read its bytes, check them with `checkFontFile` and the playground's WOFF2 decoder, so a file the CLI refuses is never added (`Raleway-Bold.ttf is damaged or incomplete: …`); store it with `PUT /workspace/:id/font`; name it by hash. A project's import does the same for its font files; `createWorkspace` stores them, then names them in its one update. A scratch program holds no files, so no fonts.
- **Carriers:**
  - Download workspace: the font's bytes, fetched by hash, into the `.zip`.
  - A snapshot: the font by hash, as the workspace saves it.
  - The snapshot viewer, View source and the review viewer: a font file is shown by name and size (View source's note, mockup v1 3a), never as "couldn't be read".
  - Copy Debug Info: each font file by name and size.
  - The review screen: a font is neither unreadable nor a reason to keep Approve off; compiling with it is step 4 (decision 10).
  - Open as new workspace: the copy leaves font files out and says which (mockup v1 3b); its programs stop at their `@font` line until you add your own copy.

## Traps (the advisor's, before 3a)

The server accepts a manifest that leaves a font out (that's a delete), so any playground code that builds a body or manifest from the texts alone deletes fonts silently.

1. **3a is one commit:** the readers' skip, the fonts map, and autosave's body, hash, saved hashes and limits change together. First test: load a workspace with a font, edit a text, the saved body still names the font by hash.
2. **`justMain` counts fonts:** main.pathogen plus a font isn't just-main; otherwise autosave sends one `code` string and the server answers 409 on every save. Check every `isJustMain`/`justMain`.
3. **A coverage-matrix test**, a row per place that builds files: autosave; snapshot capture; `createWorkspace`; every planner (rename and move of a file and a folder, delete of a file and a folder, upload with a clash, New file with a clash, Duplicate); undo and redo; Download; Copy Debug Info. One helper combines texts and fonts for the 20-file and 50 MB counts, name clashes, and the folders paths imply (a folder holding only a font isn't empty).
4. **`RenderedFiles` carries fonts:** a snapshot is built from what the preview drew; texts only would drop its fonts, and a workspace started from it would have none.
5. **Undo of a font's rename or move:** compute the reverse with `fontEditsForMoves` on the current text (stale offsets are refused); test rename, type elsewhere, undo. Pass `fontPaths` every time.
6. **Upload wordings the docs fix:** `.ttc` gets the CLI's collection message (docs line 260), not what a workspace holds; `KIND_NAMES` gains font ("…20 MB a font file can be…"); `${name} ${problem}` (docs line 165).
7. **The WOFF2 check decodes the whole font:** measure a 20 MB WOFF2 on the page; over 100 ms, check in a worker.
8. **The playground's workspace hash with a font equals `workspaceContentHash`** of the same manifest: a unit test.
9. **3c's UI** (View source's note, Open as new workspace's message) against mockups v1 3a and 3b, both themes, a gallery page; note 103's wordings.
10. **3d:** a real font (Raleway, about 140 KB); what wrangler's proxy takes for a large body recorded separately.

## The commits

| | What |
|---|---|
| 3a | The store and edits: the fonts map; loads put fonts there, never through the text readers (the readers skip fonts by kind); `filesWithoutText` doesn't count them; autosave's body, hash, saved hashes and limits; delete, move and rename carry fonts |
| 3b | Adding a font: the API client (`storeFont`, `fileBytes`), a font's bytes cache, the bytes path with `checkFontFile` for uploads and a project's import, `createWorkspace` naming fonts by hash. Still refused at the door (`canHold`) |
| 3c | The carriers above |
| 3d | The round trip on the dev stack, each copy compared by hash (as `verify/verify-3b-step8.ts`) |

**Renumbered after 3a** (the `@font` rewriting needed a commit of its own: a "find it again" form like the imports', so an Undo lands after typing):

| | What |
|---|---|
| 3a | The store, loads, autosave and the edits carry fonts (done, below) |
| 3b | Rename and Move to… rewrite the `@font` paths and `font-family` names (trap 5), with the hint's wording from the docs ("Updates the @font lines and font-family names in 2 files") |
| 3c | Adding a font (was 3b) |
| 3d | The carriers (was 3c) |
| 3e | The round trip on the dev stack (was 3d) |

## Done

| | Commit | What |
|---|---|---|
| 3a | e457f4cd | `FontEntry`, `isFontFile`; `WorkspaceTexts.fonts` and `WorkspaceState.fonts` required, so the type check lists every place that builds one; store `workspaceFonts`; `RenderedFiles.fonts`. Loads: `withDeferredTexts` never reads a font (`readDeferredFiles`'s `leave`), `workspaceFromAnswer` puts fonts by hash and size, `filesWithoutText` counts only what's neither. `isJustMainWorkspace` (fonts make it more: trap 2), used by the load and autosave. Autosave: fonts by hash in every body (normal, teardown, a snapshot's); the hash counts them by their entries (trap 8). Save limits: font sizes toward 50 MB, 20 MB each, "a font file". Edits: add, remove and move carry a font (`FileContent`); counts, clashes and implied folders see fonts (trap 3's helper: `allPaths`, `holdsFile`); Duplicate copies a font's entry; Set as main refuses; the server-rules check gets the fonts' sizes. The store change lands with `workspaceFonts`. The thumbnail's "changed since" hash counts fonts. Tests: tests/playground-workspace-fonts.test.ts (24); fixtures given `fonts` in five test files |
| 3f | 85d56458 | The round trip on the dev stack (`verify/fonts/step3f/verify-3f.ts`, results in `verify-3f-results.json`): 33 checks pass. A TTF and a WOFF2 font stored by themselves and saved by hash; the playground loads them by hash, autosave arms, and an edit's save still names both; Download workspace's `.zip` holds them byte for byte and the CLI compiles it, loading both; Copy Debug Info lists them with sizes; Copy Workspace, a snapshot (from the preview's files) and Start new workspace keep them by hash; the snapshot page shows them with the short note; the review card draws with Approve on, and the backfill script regenerates it; `source.json` withholds them (size only, no hash), the public file route answers a font's hash with the plain 404; View source shows them with the kept note; Open as new workspace copies the texts and names the fonts. With the door shut, the `.zip` import leaves the fonts out with today's message (step 5 runs it open). Two things on the way: the dev Pages worker kept step 2c's predecessor until the dev stack was restarted (a rebuild alone didn't reload it), and Open as new workspace once didn't open within 2 minutes on the first run after the restart, then passed |
| 3e | 69a98b25 | The carriers' UI. `<source-files>` knows a `font` kind ("Aa", `FILE_ICONS.font`): its place shows its name and size over its `note` (mockup v1 3a), its copy icon is off, and it's never the file opened first. `snapshotViewerFiles` (the snapshots page, View source, the review viewer) makes a withheld font a font with note 103's approved note, a font sent by hash a font with a short note, and only a lost one "couldn't be read". View source shows a font's "Aa" before source.json comes. Open as new workspace leaves withheld fonts out (`forkFilesOf` → `fontsLeftOut`) and, once the copy opens, shows the mocked toast (`fontsLeftOutToast`). The tree's field and row kinds take `font` (step 5 shows fonts in the tree). Screenshots beside mockups 3a and 3b, both themes: `verify/fonts/step3e/`, gallery page "font-files-3e-built-vs-mockups" |
| 3d | dbf14fe1 | The carriers with no new UI (3d is split: the UI ones, View source's font row and note, the snapshot and review viewers' font rows, and Open as new workspace's message, are 3e, with a gallery page against mockups v1 3a and 3b; the dev-stack round trip is 3f). Download workspace: each font's bytes, read by hash (`fontBytesFor`; kept ones aren't read again), go in the `.zip`; one that can't be read stops the download, naming it. Copy Debug Info lists each font file with its size. The review screen (`withFilesRead`, `unreadableFiles`, `reviewCompileInput`) leaves a font as it came, doesn't count it as unread (Approve stays on), and doesn't compile it as text; the rule is the page's library, or the engine's for the backfill script. The snapshots page no longer reads a font as text. Tested: a font in the `.zip` byte for byte, back through the import, and unzipped, the CLI compiles it with the font and refuses without it |
| 3c | 70e49c9b | Behind the door (`HOLDS_FONT_FILES = false` in uploads.ts, the one rule decision 2 asks for; tests pass `fonts: true`). `readFontFile` (uploads.ts): the engine's `checkFontFile` with the playground's WOFF2 decoder (`decodeWoff2`, font-loader.ts), then the hash and size by the server's rule. Upload: a font is read as bytes, planned with its local hash, stored (`storeFontFiles`, PUT /workspace/:id/font) only once the plan passes, the server's hash checked against the page's, then the change lands; a refused or skipped font stores nothing. `planUpload` takes a font's entry (add, Keep both, Replace, its Undo). Clashes and folders see fonts. A project's import reads and checks fonts, a font renamed to fit takes its `@font` lines and `font-family` names along (`applyFontEdits`: no Undo there), lists them after the data files (`fontFiles`, `fonts`); `createWorkspace` stores fonts after the create and names every file by hash in its one save. Messages: `.ttc` gets the CLI's (`FONT_COLLECTION_PROBLEM`, now exported), "a font file" in the size message, a font's problem in one sentence (`LeftOut.sentence`). The bytes kept by hash this session (`keepFontBytes`, `fontFileBytes`, 100 MB at most) |
| 3b | 54bb87d3 | Engine: `fontRefsIn(source)` lists every place `fontEditsForMoves` may edit (sharing its code), tested to hold each edit exactly once. Playground: a `fontRefs` step keeps each `@font` path or `font-family` name change as its place among the alike (kind, text, nth, of), found again when applied, so an Undo lands after typing; its inverse is built as the imports' is (the advisor withdrew trap 5's "recompute" recipe: it would turn a name written `raleway-bold` back into `Raleway-Bold`). `walk()` hands the font rewrites to the editor as it does imports. One phrase builder (`rewritten`) for the Rename… hint, Move to…'s hint, the drag label and the toast; text-only wordings unchanged (the edits tests pass as they were) |

### 3b: the wordings, for your approval

Only the rename hint was approved (note 103, question 2). The others follow the imports' words:

| Where | Wording |
|---|---|
| Rename… hint, a font file | `Updates the @font lines and font-family names in 2 files` (approved) |
| Rename… hint, when another font file has the same name (names kept) | `Updates the @font lines in 1 file` |
| Rename… hint, a folder holding modules and fonts | `Moves its 3 files, and updates the imports and @font lines in 1 file` |
| Move to… hint, a font file | `Moving it to parts/ updates the @font lines in main.pathogen.` |
| Move to… hint, a font file no program loads | `Moving it to parts/ changes no @font lines.` |
| Move to… hint, a program with imports and `@font` lines of its own | `Moving it to parts/ updates main.pathogen’s own imports and @font lines.` |
| Drag label | `Move to parts/ · updates the @font lines in 1 file`; `Move to parts/ · no @font lines change` |
| Toast | `Renamed fonts/Raleway-Bold.ttf to Raleway-Heavy.ttf, and updated the @font lines and font-family names in main.pathogen and parts/badge.pathogen.` |
| All three kinds | `the imports, @font lines and font-family names` |
| Undo refused, an `@font` line retyped | `main.pathogen no longer loads "./fonts/Raleway-Heavy.ttf" where it did, so its @font lines were left as they are.` |
| Undo refused, a name retyped or typed again | `parts/badge.pathogen no longer names the font Raleway-Heavy where it did, so its font-family names were left as they are.` |

These aren't reachable until step 5 shows font files in the tree. Screenshots of them go in step 5's gallery page.

### 3b: decided

- **The count of alike (`of`) refuses an Undo** when the new name was typed again since the rename, as for imports: without it, the nth would be a name you typed and the Undo would change that one. Tested.
- **The cost, per keystroke in Rename…** (tmp/fonts/probe-3b-cost.ts, a 900 KB program with 15,000 `font-family` names): the first version took 25 s to plan a font's rename. The engine worked out each edit's line by reading all the text before it, and the playground copied the whole text once per edit and searched the whole list once per change. Now the engine finds lines from line starts read once, edits are joined in one pass, and the places are indexed once per text (kept for 48 texts since the code review: 16 was too few for a full workspace's rename, which reads every program before and after). Font rename: 0.34 s. A module's rename: 58 ms (only files writing `@font` that move or name what moves are read). A folder's rename: 536 ms, against 400 ms for its imports alone.

### 3c and 3e: more wordings, for your approval

| Where | Wording |
|---|---|
| A font left out of an upload or an import, in one sentence (docs line 165's form) | `Raleway-Bold.ttf is damaged or incomplete: its tables run past the end of the file.` (the engine's own problems: `is not a font file: …`, `is a damaged WOFF2 file: …`) |
| A font that couldn't be read for a download | `Couldn’t make the .zip: fonts/Raleway-Bold.ttf couldn’t be read (File not found).`; bytes without their hash: `… couldn’t be read (it came back damaged; try again).` |
| The hash check after storing a font (shouldn't happen) | `The server stored a font file with another hash than its bytes have, so nothing was added.` |
| Copy Debug Info | `- fonts/Raleway-Bold.ttf: font file, 139 KB` |
| A font's place on your snapshots page and the review screen | `A font file: it has no text to show here.` |
| Its copy icon, off | `Nothing to copy: a font file has no text` |
| Open as new workspace's toast, several fonts (one font is the mockup's) | `Font files stay with their owner, so these weren’t copied:` |

### 3c: the WOFF2 check's cost (trap 7)

In Node with the CLI's decoder (tmp/fonts/probe-3c-woff2.ts): Raleway-Bold, a 98 KB WOFF2 file, decodes and checks in about 3 ms; hashing takes 0.7 ms. About 30 ms a MB, so a 20 MB WOFF2 file would be about 0.6 s on the page, past the 100 ms budget, though most fonts are well under 5 MB. Google Fonts' WOFF2 files are already decoded on the page today. To decide in 3e from the browser's numbers on the dev stack: if a large WOFF2 upload is a long task, check it in a worker.

**The browser's numbers (3f):** the same 98 KB file: 25–32 ms the first time (the decoder loads), then 2.5–3 ms; a TrueType file's check rounds to 0 ms. So about 28 ms a MB, as in Node: a 20 MB WOFF2 file would be about half a second on the page. **Decided:** step 5, which opens the door, checks a WOFF2 file over 2 MB in a worker (the compiler's worker already loads fonts), so an upload never holds the page that long; smaller ones stay on the page.

## The code review (after 3f)

No silent-deletion bug: every body that saves, snapshots, copies or creates carries the fonts. Approve with changes; done in the commit after 3f:

| # | Finding | Done |
|---|---|---|
| 1 | A font whose source hasn't come (View source's wait) drew both its place and the wait | Fixed: the font's place shows only once its source is there. Tested |
| 2 | The `fontRefs` Undo assumes the file's references keep their shape after the rewrite (a `,` or `$` in a name would break it) | The name rules allow only letters, digits, `-`, `_`, `.`: tested that such a rename is refused. And a guard: if the shape ever changes, the plan is refused (`finish` turns it into a refusal), never an Undo naming other places |
| 3 | The 16-text cache misses on a font rename in a workspace of more than 16 programs | 48 texts: a full workspace before and after |
| 4 | A withheld font in a load would say "can't edit… Reload" | Unreachable: `GET /workspace/:id` answers only the owner and an admin, who get fonts by hash. The test says so |
| 5 | A font stored before a later step fails stays stored, unnamed | Harmless (its next upload names the same hash), and the count of unnamed bytes sees it; the code says so |
| 6 | Open as new workspace of a workspace holding only fonts says "could not be loaded" | Unreachable in practice: an approval needs a main program. Left as it is |
| — | `fontFileBytes` didn't check the bytes it read | Bytes without the asked-for hash are refused, never kept ("it came back damaged; try again", for approval). Tested |
| — | The autosave move from main.pathogen and a font to main.pathogen alone | Tested: it saves as files (deleting the font), never as `code` |

## Left for later steps

- **Step 4/5, the font view:** a font file's tab. `workspace-apply.ts` picks the tab that shows after a delete and reads `next.files[shownFile]` as its text; an open font has none. `open-file` of a font path (workspace-view ~1056) checks `texts`. The tree lists texts only, so a folder holding only fonts doesn't show until step 5's tree.
- **Step 5:** `open-files.ts` ~142 and ~169 write the editor's `code` to the open file's path whenever it's a workspace file; once a font can be open, that would make a text entry at a font's path.
- **Step 5, the import page:** it lists programs, modules and data files; the docs add "then each font file" (`plan.fontFiles`), with step 5's UI.
- **Step 5, the WOFF2 check:** a WOFF2 file over 2 MB is checked in a worker (3f's numbers).
- **Step 5, opening the door:** `HOLDS_FONT_FILES` turns on; 3f's import and upload legs run again, open.
