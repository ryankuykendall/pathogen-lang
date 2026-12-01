# Font files, build step 4: the compile, preview and exports with workspace fonts

2026-12-01. Note 104's step 4 (decisions 3, 5, 10 and 12; the gates; "Added after step 0" and "after step 1"). Local, not pushed. The door stays shut (step 5 opens it), so workspaces with fonts are made through the API in the checks, as 3f's were.

## What the map found (today)

- **All font loading happens on the page.** `compileAs` (compiler-worker.ts) plans each file's `@font` lines with the engine's `planFontDirectives`, skips file paths with `fileFontNotice` ("the playground can't load font files yet"), and loads family names from Google (`resolveFontBinaries`).
- **The worker keeps nothing.** Each request copies every font's bytes (`fontBuffers`, `buffer.slice(0)`, transferred), and the worker parses them all into a new registry (`registryOf`, src/compile-request.ts). A 20 MB font would be copied and parsed on every keystroke's compile.
- **The preview rebuilds its whole `@font-face` style on every compile** (`_updateIframeFonts`, `fontBinariesToCss`), and every `@font-face` it and step 0's embedding write says `font/ttf`, `format("truetype")`.
- **The PDF outliner** asks Google for every family (`defaultLoadFont`), falling back to Inter: a workspace font's text would come out in Inter.
- **The approval paths** (Approve's compile, the admin's Regenerate and Set thumbnail, the admin thumbnails page, the backfill script) compile with the texts only. **The snapshots page's Export** asks Google for every family its text names.
- **Open in Playground** (the blog) doesn't make a scratch program: it saves a new workspace from the sample's code (`?import=`). Note 104's "Added after step 1" assumed a scratch program. See the question below.
- **VS Code already does decision 5:** each font's bytes go to the webview once, by id, and the webview adds one `@font-face` per font (`fontFaceCss`).

## The design

- **Workspace font files load through the shared loader, family names stay with the page's Google loader** (decision 3). The engine's `resolveFontsInFiles` gains a "files only" mode: it loads every `@font` file path across the program and its imports, with the CLI's checks, clash rule and messages, and says which families the files provide, so the page doesn't ask Google for those. A host over the workspace: a font path reads its bytes by hash (`fontFileBytes`); a text at that path reads as its text (so "is not a font file" is the CLI's message); a path in another letter case is the CLI's case message; a missing one is "not found" with the workspace's hint (`WORKSPACE_FONT_FILE_HINT`). The decoder is the playground's.
- **A load is kept while the `@font` lines don't change.** Typing elsewhere never reads, decodes or hashes a font again: the result is kept by the files' `@font` plans and the fonts' hashes.
- **Each font goes to the worker once** (decision 5). Every font gets an id (a workspace font its loader id; a Google one an id kept with its bytes); a compile sends the bytes of the ones the worker hasn't got, the rest by id; the worker keeps fonts it parsed, by id. A new worker (after a cancel) starts afresh, and so does the page's list.
- **The preview adds one `@font-face` per font, once,** and removes the ones no longer used, written with `fontFaceCss`, which names each font's format. Step 0's embedding (PNG, thumbnails, cards, the export and crop dialogs) writes its faces the same way.
- **The PDF outliner reads the fonts the drawing loaded** before asking Google, so a workspace font's text is outlined from its own file.
- **The approval paths get the fonts:** `reviewCompileInput` hands the font files on, and each compile reads them by hash (the admin's own reader; the backfill script's, with its token).
- **The snapshots page's Export** reads a workspace font from the snapshot's own font file (a new `snapshotApi.fileBytes`), never asking Google for its name.
- **A scratch program** (a `?state=` link) holds no files: its file paths are skipped with today's notice.

## Traps (the advisor's, before 4a)

1. **Plan errors twice:** `resolveFontsInFiles` reports each file's plan errors, and `resolveFontsForSource` formats the same ones. Files-only mode leaves plan errors to the page; a test that an invalid `@font` errors once.
2. **The kept load:** keep only loads with no messages (a message's line would go stale as you type). Key: each file's project path, its file directives (path, weight), and the hash of every font they reach. Several entries (the program list compiles every program). Under it, the WOFF2 decoder kept by its input's identity (`fontFileBytes` returns the same array), so a reload never decodes 20 MB twice.
3. **The reader belongs to the compile, not the store:** `readFont(sha256)` beside `fonts` on `WorkspaceCompileInput` (Make public on the landing page compiles another workspace; the admin views and the backfill script read their own way).
4. **A read that fails** (network, HTTP) is `unreadable` with its detail, not `not-found`. The upload hint is the owner's editor's only: not a reviewer's or the backfill script's.
5. **Scratch or workspace:** by whether the compile has `fonts` (a workspace is held), never by its texts being empty (a workspace of only fonts is loaded).
6. **Once-only is a protocol:** each client keeps what its own worker holds; reset where the worker is made again (a cancel, a crash, `onerror`); a request still out then doesn't count as delivered. Each request names every id it uses, and the worker drops ids no request named. Send and transfer a copy: the page keeps its bytes for the preview, PNG and outliner. Other callers of `answerCompileRequest` (the sync fallback) keep sending bytes.
7. **Glyph coverage leaves workspace fonts alone:** never `partial`, no Google lookup or refetch for a file's stem. A Google family is skipped only when a file loaded that family *at that weight*.
8. **Errors' routes:** an imported file's message (`file`) takes the plan errors' route (its section, the dots, no mark on the open file). The not-found text equals the CLI's plus the hint, and stops the compile. The `font-name` warning now fires in the playground: a parity test with the CLI.
9. **The gates:** the made-up font under 20 MB; if the dev proxy fails on it (note 84), record that and measure with the bytes put in the page's cache; long tasks measured as 3b's typing gate did; `cachedBase64` keeps the second capture from encoding 20 MB again.

## The commits

| | What |
|---|---|
| 4a | The engine: `resolveFontsInFiles`'s files-only mode, and the worker keeping fonts by id (src/compile-request.ts) |
| 4b | The compile: the workspace's font host, the kept load, workspace fonts in every compile the editor makes (the preview, the program list's drawings, Make public's check) |
| 4c | Each font to the worker once; the preview's faces, one per font, with their formats; the typing gate |
| 4d | The exports: step 0's embedding with formats, the PDF outliner, the snapshots page's Export, the admin thumbnails page |
| 4e | The approval paths: Approve, Regenerate, Set thumbnail, the backfill script |
| 4f | The check on the dev stack: a workspace font in the preview, PNG, PDF, thumbnail, a snapshot's Export and an approval; the gates with a 20 MB font |

## Done

| | Commit | What |
|---|---|---|
| 4a | (this commit) | `resolveFontsInFiles`'s `families: false`: the font files only, with every check, clash and message, and neither family names nor the plan's own errors (trap 1). The worker (src/compile-request.ts) keeps fonts by id (`FontBuffer.id`, `buffer` optional): one FontData object per id, so its parse is kept; at most 160 MB, the longest unused let go; a request naming an id it doesn't hold compiles nothing and answers `missingFontIds`. A font without an id is used for its request only, as before (the no-worker fallback) |

## The gates

- **Typing with a 20 MB font loaded:** no long task over 100 ms while typing in the program that uses it.
- **The thumbnail's capture and the crop dialog** with a 20 MB workspace font: no long task over 100 ms (note 105).
- The test fonts: Raleway from the repository, and a 20 MB TrueType file made for the test (Raleway with a 20 MB table of its own that no tool reads, so it parses as Raleway), and its WOFF2 form.

## A question for you

**Open in Playground on a blog sample that loads a font file by path.** Four samples do: post27's 07, 08 and 09, and post30's, each with `@font "../../../../fonts/Baumans/Baumans-Regular.ttf";` (the repository's copy) and `PathBlock.fromGlyph`. Open in Playground saves a new workspace from the sample's code. **Today all four already stop there** (tmp/fonts/probe-4-blog-samples.ts): the playground skips the font, so `fromGlyph` says "requires font data, but no fonts were loaded". Once workspaces load font files (this step), they stop one line earlier, at the `@font` line, whose path leaves the workspace: the CLI's "leaves the project folder" message.

- **(a)** As the docs say for any workspace: the `@font` line's error. Nothing that works today stops working. No special case.
- **(b)** Open in Playground carries the sample's font into the new workspace (the blog would serve each sample's font files, and the samples' `@font` paths would change to `./fonts/…`), so these four draw in the playground for the first time. More work, for four samples.
- **(c)** A workspace made by Open in Playground keeps skipping file fonts. A second rule for one kind of workspace, and the samples still stop at `fromGlyph`.

*Recommended: (a)*, and (b) on the backlog if you want these samples to open and draw. Until you answer, the build follows (a), which needs no extra code. Note 104's "Added after step 1" assumed a scratch program; this replaces that line.
