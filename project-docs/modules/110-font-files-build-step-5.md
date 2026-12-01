# Font files, build step 5: the editor's UI, and the door opens

2026-12-01. Note 104's step 5 (decisions 2, 6 and 11; the font-view gate), with what notes 108 and 109 left for it, and your answer to note 109's Q1, (b): Open in Playground carries a blog sample's font file into the new workspace. Local, not pushed. The door (`HOLDS_FONT_FILES`) opens in this step's last playground commit.

## What the map found (today)

- **The tree lists texts only** (`_refreshTree`, workspace-view.ts:1795): fonts never show, though the tree knows the kind (`TreeFileKind` has `font`, `fileIcon('font')` is the "Aa", the plans for Rename…, Move to…, Duplicate and Delete… already carry fonts, and Set as main refuses one). A row's menu is chosen by its CSS class: a font gets the module's and data file's menu, which is right. The drag chip's kinds (`['library', 'data']`, file-tree.ts:1471) would show a font's chip as a program's.
- **Opening a font fails with a wrong message:** `show()` (open-files.ts:137) takes only texts, so the toast says the file "isn't in the workspace now".
- **Three places assume the open file has text:** leaving an open font's tab would write `''` at its path (open-files.ts:142 and :169 guard only pathogen.json); after a delete whose surviving tab is a font, `showFile(font, undefined)` runs (workspace-apply.ts:204); and while a font is open, every applied change sets `code` to undefined (workspace-apply.ts:209–215). The zero-state counts texts only, so a workspace of fonts reads as empty (workspace-view.ts:1771).
- **Tabs:** a path not ending in `.pathogen` is a data file (`tabItems`, open-files.ts:110), so a font's tab would get the braces; `_refreshTabs` doesn't hear `workspaceFonts`.
- **The pickers** (cm-textlayer-editor.ts: `FontDirectivePopup`, `TextLayerPopup`) list the curated and system families; they have no access to the workspace. An `@font "./fonts/X.ttf"` line gets an "Aa" too, whose popup takes the path for a family name and, on a pick, overwrites the path. The `@font` popup offers generic families, which are errors after `@font` (decision 11).
- **Completion inside `@font "…"`:** the engine's `fontPathCompletions` reads `projectFiles`, which the playground builds from texts only (workspace-modules.ts:93); the graph's cache key ignores fonts; the bridge's guard and auto-trigger know only an import's quotes.
- **Uploads:** the picker's `accept` has no font extensions (file-tree.ts:206); `HOLDS_FONT_FILES` is read by `canHold`, `sortUpload`, project-import and one test; `kindLeftOut` always says "can't load font files yet".
- **The import card** lists programs, modules and data files, not `plan.fontFiles` (new-workspace-view.ts:870), though creating already stores them.
- **The worker** (src/worker.ts) answers compiles and `checkData`; nothing in it decodes WOFF2. It's a classic script (tsup IIFE, `/dist/worker.worker.js`); the WOFF2 decoder is an ES module (`/vendor/woff2-decompress.js`), which `importScripts` can't load, and a classic worker's dynamic `import()` isn't safe in every browser.
- **The engine already reads a font's details:** `getFontIdentity` (font-provider.ts:575, what `Font.info` gives: family, style, weight, version, license URL), and the Unicode script table (`Font.characters`).
- **Open in Playground** (mini-workspace.ts:701) puts the sample's code in localStorage and opens `/workspace/new?import=key`; the page makes a workspace of one program. The blog build reads each sample's file (`processMiniWorkspaceTags`, build-blog.ts:129), and the website build copies the whole samples folder, so a font beside a sample is served with it. Four samples load `@font "../../../../fonts/Baumans/Baumans-Regular.ttf"`.

## The design

- **A font's details are read in a worker** (decision 6): the engine's new `fontFileDetails(bytes, decodeWoff2)`: the loader's check, then the file's kind, family, style and weight, how many characters and in which scripts, its version and its license's link. The worker answers a `fontDetails` message; the page keeps the answers by hash. The worker decodes WOFF2 itself, with an IIFE build of the same decoder loaded by `importScripts` (`/vendor/woff2-decompress.iife.js`, made by build-vendor.ts), and answers a `decodeWoff2` message too.
- **No WOFF2 is decoded on the page** (note 109): the compile's `decodeWoff2` and an upload's check of a WOFF2 file over 2 MB (note 108, 3f) go to that worker; smaller ones may stay on the page, as now. With no worker, both run on the page, as the fallback does today.
- **The tree, tabs and opening a font:** fonts in the tree's rows; a font's tab keeps its extension and shows the "Aa"; opening one shows the font view where the editor is; the editor's text is never written at a font's path.
- **The font view** (mockup 1a): read-only, in the editor's place. The line `TrueType font · 135 KB · can't be edited`; a sample set in the font (from its bytes, with the page's `FontFace`); **Load it** with the `@font` line, path from the workspace's top and the weight the file gives itself, and a copy button; **Use it in a style** with `font-family` and `font-weight`, and a copy button; the file-name rule; the details (Family, Style, Characters with their scripts, Version, License). A storybook entry first.
- **Completion** inside `@font "…"`: the workspace's font files, each with its size (mockup 1b).
- **The pickers** (mockups 4a and 4b, decision 11): "In this workspace" first, then "By family name" without the generic families after `@font`. Beside `@font`, a file writes its path from the file the line is in, and its own weight; beside a text layer, it writes `font-family` and `font-weight`, and adds the `@font` line after the imports when nothing loads the file.
- **Uploads and the import card:** the picker offers font files; the card lists each font file after the data files.
- **The door:** `HOLDS_FONT_FILES` goes, with the refusal it gave. A program with no saved workspace (a `?state=` link) still can't load a file: its notice gets new words (below).
- **Open in Playground with a sample's font** (your Q1 b): the four samples load `./fonts/Baumans-Regular.ttf`, a copy beside them with its OFL text; the blog build writes each sample's font files on its `<mini-workspace>` (path and address); Open in Playground passes them on; the New Workspace page reads each, checks it as an upload is checked, and makes the workspace with it.

## Traps (the advisor's, before 5a)

1. **5a, the page's bytes:** the decode worker gets a copy (`slice(0)`), never the array `fontFileBytes` keeps (`keptDecoder`'s WeakMap is keyed on it); only the decoded result is transferred back. A test that the page's array is whole after a decode, as 4c's.
2. **5a, the decoder in a real worker first:** an Emscripten ES module bundled to IIFE can fail quietly (`import.meta` emptied; the worker's CSP is its own response's). Done when: it decodes Raleway-Regular.woff in `/dist/worker.worker.js` on the dev stack.
3. **5f, uploads:** checked in the worker, which answers the verdict and the details, never 20 MB of decoded bytes the upload throws away; the details go in the page's cache by hash, so the font view and the pickers open warm.
4. **5c, the sample's face:** a private family name (`pv-<sha8>`): `document.fonts` is the whole document's, shadow roots don't scope it, so a file named `Inter.ttf` would take over the page's Inter. Step 0's `showTextFontsOnPage` adds faces under their real names while the export and crop dialogs are open: checked in 5g (Baumans stored as `fonts/Inter.ttf`, the export dialog open: does the page's own text change?), and renamed there too if so.
5. **5e, a path's "Aa":** its popup calls `loadGoogleFont(path)` today, a request to Google carrying a workspace path. It opens on the workspace's files with this one chosen, and never fetches a path.
6. **5h, your uncommitted blog outputs:** before `build:blog`, their working-tree diff (`playground/utils/blog-content.js`, `website/blog-static/`) is saved to tmp/; after, only post27 and post30 may differ from it, else stop and ask; only my hunks are committed (a patch, `git apply --cached`).
7. **5h, what else reads the samples:** whether their SVGs carry their source (`script#pathogen-metadata`), so they and their BBWPs are made again; that the dev Pages worker serves `/blog/samples/post27/fonts/*.ttf` as bytes, not the app's page (restart the dev stack after the website build).
8. **5h, no new UI:** the font arrives; a font that can't be fetched reuses the left-out toast, its words in the table below. The import card's font rows (5f) have no mockup: a gallery screenshot for your approval, as 3e's.

Also, not blocking:
- The text layer's picker looks for an `@font` line loading the file in the file edited only (a second line for the same file is harmless: the loader's clash test compares font ids), and adds it after `module;` and the imports.
- 5b also covers: open tabs restored on reload with a font; Format Document and the copy icon off for a font; opening a font leaves `shownProgram` alone and starts no compile or data check; no EditorState or undo history for a font.
- 5g's gallery names note 108's 3b wordings (Move to…'s hint, the drag label, the toast, a refused Undo), reachable only now.

## The commits

| | What |
|---|---|
| 5a | The engine's `fontFileDetails`; the worker's `fontDetails` and `decodeWoff2`, with the decoder's IIFE build; the page's font worker client, its answers kept by hash; the compile's WOFF2 decode moved to it |
| 5b | The font view: its storybook entry, then the component (swapped with 5c at the build: the playground's rule is the storybook entry first) |
| 5c | Fonts in the tree; a font's tab; opening a font shows the font view; the guards: no text at a font's path, the delete and apply paths, the zero-state, the tabs' subscription, the drag chip; the font-view gate with a 20 MB font |
| 5d | Completion inside `@font "…"` |
| 5e | The pickers: the workspace's files first; the text layer's added `@font` line; the `@font` picker without generic families; a path's "Aa" |
| 5f | Uploads and the import card: font extensions in the picker; the card's font rows; a WOFF2 file over 2 MB checked in the worker |
| 5g | The door: `HOLDS_FONT_FILES` and its refusal go; the no-workspace notice's new words; the dev-stack check (3f's import and upload legs open; every screen beside its mockup, both themes, on a gallery page; the font-view gate) |
| 5h | Open in Playground with a sample's font (Q1 b) |

Then the code review.

## Done

| | Commit | What |
|---|---|---|
| 5b | (this commit) | `<font-file-view>` (components/font-file-view.ts), a view only, set by `view` (path, size, hash, details, readError, bytes): mockup 1a's kind line, sample, **Load it** and **Use it in a style** with icon copy buttons (the shared copy-button swaps its text on copy, which would wipe an icon), the file-name rule, and the details (Family; Style `Bold, weight 700`; Characters `936: Latin, Cyrillic, Greek`, more than three scripts `…, and 4 more`; Version; License as its link without scheme). Before its details: the kind its extension says and `Reading the font…`. A failed read and a refused file say why (note 110's table). The sample's face is named `pathogen-font-view-<hash12>` (trap 4), added to the page's fonts while shown, hidden until loaded, in another font if the browser can't use it, and removed with the view. New, for your approval: when the font's own name isn't a family Google serves, the rule ends `would show another font instead` (mockup 1a has only the Google case). Storybook entry "Font File View" (six stories) in both themes: tmp shots beside the mockup, matching but for the copy buttons now icons as mocked. Tests: tests/playground-font-file-view.test.ts (8) |
| 5a | d0a381c0 | Engine: `fontFileDetails(bytes, decodeWoff2)` (src/host/font-details.ts): the loader's check, then the file's kind and the font's own family, style, weight (usWeightClass), characters and their scripts (Common, Inherited and Unknown left out), version (`Version 4.026; …` → `4.026`) and license link, from `getFontIdentity` and `getFontCoverage` on a one-font registry. `answerFontRequest` (src/font-request.ts) answers `fontDetails` and `decodeWoff2`; the worker (src/worker.ts) loads its decoder with `importScripts` from the address the page gives (`importScriptsDecoder`, loaded once) and transfers a decoded font back. The decoder's IIFE build: `/vendor/woff2-decompress.iife.js` (build-vendor.ts, `format`/`globalName` on a vendor entry; 289 KB, as the ES module). Page: `fontWorker`, a client of its own (never cancelled by a compile); `fontDetails` and `decodeWoff2` post a copy (trap 1) and unpack the response; with no worker, the page answers itself with its decoder. `fontDetailsFor(sha256, read)` keeps answers by hash (a failed read or worker is tried again; `keepFontDetails` for uploads). The compile's WOFF2 decode goes to `fontWorker` (note 109's step 5 item). Trap 2 on the dev stack: verify/fonts/step5a/verify-5a-worker.ts, 4 of 4: the real worker decodes Raleway-Regular.woff (the page's array whole), and reads Raleway Bold as mockup 1a shows it (Raleway, Bold, 700, 936: Latin, Cyrillic, Greek, 4.026, scripts.sil.org/OFL). Found: this repository's `Raleway-Regular.woff` holds Raleway's Thin cut (its own name `Raleway Thin`, weight 100). Tests: tests/font-details.test.ts (7, Node's decoder), tests/playground-font-worker.test.ts (6: copies and transfers, the fallback, the kept answers, a workspace WOFF2 decoded in the worker; under jsdom the decoder is a stand-in, since Emscripten's refuses jsdom's arrays) |

## Wordings for your approval

| Where | Wording |
|---|---|
| A program with no saved workspace (a `?state=` link) loading a font file; today "the playground can't load font files yet" | `@font "./fonts/Raleway-Bold.ttf": a program outside a workspace can't load font files, so this font was skipped. Use the Google Fonts family instead: @font "Raleway" 700;` |
| The font view's first line (mockup 1a) | `TrueType font · 135 KB · can't be edited` (`OpenType font`, `WOFF font`, `WOFF2 font`) |
| The font view, Characters (mockup 1a) | `936: Latin, Cyrillic, Greek` (the scripts with the most characters, at most three, then `and 4 more`) |
| A font that can't be read for its view | `Couldn’t read Raleway-Bold.ttf: File not found. Try opening it again.` |
| A font a picker offers, while its weight is being read | the path alone, its weight added when read |
| Open in Playground, a sample's font that can't be fetched (the left-out toast) | `Baumans-Regular.ttf couldn’t be fetched, so it wasn’t added (HTTP 404). Programs that load it stop at their @font line.` |
