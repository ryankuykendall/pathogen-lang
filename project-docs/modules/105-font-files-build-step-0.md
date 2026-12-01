# Font files, build step 0: the raster outputs carry their text's fonts

2026-11-30. Note 104's step 0 (decision 12), built after your approval of the plan. Local, not pushed: nothing from the build goes out before the whole feature (note 104, decision 1).

## Before and after

| | Before | After |
|---|---|---|
| PNG export of a text layer in Raleway and one in Noto Sans JP | Both in a fallback serif | Both in their fonts |
| The export dialog's own preview | A fallback serif, so it matched the PNG only by accident | The fonts the PNG will have, while the dialog is open |
| A workspace's thumbnail and its hero (auto and Set thumbnail), and the crop dialog's size previews | A fallback serif | Their fonts |
| A snapshot's card | A fallback serif | Its fonts |
| The review screen's Regenerate (the approval's hero and card) and Set thumbnail | A fallback serif | Their fonts, from the compile the review screen runs |
| Export from a saved snapshot (snapshots page) to PNG | A fallback serif | Their fonts, fetched by name, as a compile fetches them |
| SVG export, Copy SVG, a snapshot's SVG, the approval's drawing | Name the font | Unchanged: they name the font and don't carry it (docs/workspace-files.md, "An SVG doesn't carry the font") |

Pictures: `verify/fonts/step0/`, `before-*` and `after-*` (PNG export, thumbnail, hero, snapshot card, the snapshots page's PNG, the review screen's hero, and the export dialog), from `verify/fonts/step0/verify-step0.ts` on the dev playground.

## How it works

- **The preview pane keeps the fonts it drew with** (`renderedFontBinaries`, set in the render itself, cleared with the drawing). Every capture reads it in the same breath as the element, so a drawing and its fonts always come from one render, even on the workspace-switch path, where the preview is emptied right after. A caller that clones the live preview later than it's handed the fonts (the export dialog's rebuild after a setting changes, the crop dialog's thumbnail on Save) gets a getter, read when it clones (`TextFontSource`).
- **`playground/utils/text-fonts.ts` picks the faces the text uses:** a `<text>`, `<tspan>` or `<textPath>` names a family, its own or one it inherits (a group layer's styles sit on its `<g>`); every weight of a named family is kept, since the browser picks the nearest; a slice of a family is kept only when it covers a character that text holds; the export's legend and watermark are skipped; a family computed by `var()` keeps every face.
- **Only copies drawn through an `<img>` change.** The faces go into the copy's `<defs>` as one `<style>`. A snapshot's stored SVG and the approval's drawing are left as they were.
- **The two dialogs that show the drawing on the page** (export, and the thumbnail's crop) add the same faces to the page's fonts while open and take them off when they close. Measured: 25 faces on the page, 27 or 32 while a dialog is open, 25 after.
- **A saved snapshot has no compile behind it,** so its Export fetches the Google families its text names (`fetchTextFonts`), with the slices its characters need. A family Google doesn't serve is left out, and its text shows in another font, as the snapshot's SVG does. Export waits at most 4 seconds for them, then opens without them; a slice that can't be fetched leaves only its own characters in another font.
- **Each font is base64-encoded once** while its buffer lives (`fontBinaryToCss`, font-loader.ts), so a thumbnail, its hero and a card of one drawing share it. The preview's own font CSS now reuses that too; its output is unchanged.
- **Decision 12 said `fontFaceCss`** (`src/host/font-face-css.ts`). It has no `unicode-range`, which a family in slices needs (without it, the last slice declared wins), so step 0 uses the playground's own rule. Step 4, which adds workspace fonts (`.otf`, `.woff`, `.woff2`), brings the format labels `fontFaceCss` has.

## Measured (the gate in note 104)

Median of three, PNG at 2×, on the dev playground. "Whole family" loads every slice of Noto Sans JP (a `Font.info` call), 125 faces and 8 MB of font CSS in the preview.

| | Before | After |
|---|---|---|
| PNG export, Raleway + Noto Sans JP | 17 ms | 17 ms |
| PNG export, whole family | 16 ms | 17 ms |
| Thumbnail (build and rasterize), Raleway + Noto Sans JP | 7 ms | 8 ms |
| Thumbnail, whole family | 9 ms | 11 ms |
| The thumbnail's SVG, whole family | 1 KB | 327 KB (only the slices its characters need) |
| The snapshots page's font fetch | — | 36 ms the first time, 1 ms after |
| The crop dialog's size previews, each redraw (the page's part) | — | 1 to 3 ms; whole family 2 to 5 ms; no long task |

The 20 MB font's half of this gate comes with step 4, when a workspace can hold one; note 104 now names the thumbnail's capture and the crop previews in that gate too.

## Beyond the plan

Step 0 made three calls of its own. Each is easy to take back before the push:

1. **The export and crop dialogs show the text's fonts while open,** so their preview matches the PNG (docs/exporting.md says the dialog shows the file). They add the faces to the page's fonts, and take them off on close.
2. **The crop dialog's size previews carry the fonts,** as the thumbnail they preview does.
3. **Export on the snapshots page fetches the Google families a snapshot's text names,** waiting up to 4 seconds. Without it, a PNG exported there would show another font, unlike the same export from the workspace. Workspace fonts there come with step 4 (note 104, "Added after step 0").

## Checks

- `tests/playground-text-fonts.test.ts` (23 tests): the matching rules (inherited family, style over attribute, quoted lists in any case, tspans, slices by character, legend and watermark skipped, `var()`, `inherit`); embedding into a copy and a string; that the capture paths change their copies only; the dialogs' faces added and taken off again; the getter; `fetchTextFonts`, with a slice that fails.
- The full suite; this commit's tree alone.
- Lint on the changed lines: 0 findings. The playground typecheck: the three known errors only.
- `verify-step0.ts`, before and after, on both samples, again after the review's fixes.

## The code review

| # | Finding | Done |
|---|---|---|
| W1 | Does a raster-mode PDF draw `<text>` through an `<img>` without its fonts? | Not a bug: the PDF turns text into outlines first (export-modal.ts, `outlineSvgText`) and refuses if any `<text>` remains, before either raster (the cover preview, the artwork) |
| W2 | The export and crop dialogs took the fonts at open, but clone the live preview later (a rebuild after a setting changes, Save after waiting for another thumbnail) | Fixed: they take a getter, read when they clone. Found while fixing it: the crop dialog's 1024/512/256 previews are drawn through an `<img>` too, and now carry the fonts |
| W3 | Export on the snapshots page waits on the font fetch with no limit, and could open over another page | Fixed: 4 seconds at most, then it opens without them; it doesn't open once you've left |
| W4 | One failed slice threw away every font `fetchTextFonts` had | Fixed: each slice's failure is its own; tested |
| nit | `renderedFontBinaries` is set before the layers are built | Kept: the layers are emptied and refilled with the new drawing before any build error, so the new fonts are its pair |
| M2 | A family set by a `<style>` rule or a class isn't read | Doesn't arise: text layers write attributes, and an imported SVG fragment can't hold a `<style>` element or a style attribute (the sanitizer refuses both) |
| M1, M3 | `text-transform` changes the characters drawn (a slice could be missed); text inside a `<symbol>` drawn by `<use>` inherits its family from the `<use>`, not where the matcher looks | Recorded, not handled: both are rare, and the text then shows in another font, as before this step |
| — | While a dialog is open, a program's own Inter (or Inconsolata, Baumans) is added beside the page's | Recorded: the same typeface from Google, for as long as the dialog is open |
| — | A test that SVG export stays without the text's fonts | Not added: `_downloadSvg` didn't change, and the embedding is in `_downloadPng` only. The unit tests check that a snapshot's SVG stays without them |
| A | (the advisor) The export dialog took its faces off the page and added them again on every rebuild (a grid toggle), and a FontFace loads asynchronously, so its text could flash | Fixed in the commit after step 0: the faces change only when the fonts do. `verify-step0.ts` checks a rebuild keeps the same faces (`rebuildKeptFaces`) |
| A | (the advisor) The crop dialog's size previews embed the fonts on every redraw | Measured above; the 20 MB gate is in note 104 |
| A | (the advisor) Snapshots-page Export would ask Google for a workspace font's name | Step 4's Done when (note 104) |

## Found along the way

- **The CLI's `--png` draws text in a fallback font.** It rasterizes the compiled SVG in a headless browser, which sees only installed fonts (`verify/fonts/step0/cli-png-two-fonts.png`). docs/cli.md doesn't promise the text's fonts, but the playground's PNG and the CLI's now differ for the same program. The CLI has the fonts it loaded, and `fontFaceCss` is the shared way to embed them, as the VS Code preview does. A question for you (below).
- **The admin thumbnails page's backfill draws only `result.path`** (`admin-thumbnails-view.ts`, `_buildSvgString`): no text layers at all, so fonts don't arise there. Older than this work; recorded, not changed.

## Question

1. **The CLI's `--png`:** embed the fonts the CLI loaded, so it matches the playground's PNG?
   - (a) **Recommended:** yes, in step 6 (VS Code and the CLI), with a three-surface check of the PNG in step 7. The CLI has the fonts, and the docs line for `--png` gains "with the fonts your text uses".
   - (b) Leave it: `--png` is a debugging tool. Add it to the backlog beside "Fonts in SVG outputs".

## Your answer, 2026-11-30

"1. a": the CLI's `--png` embeds the fonts it loaded, in step 6, with the PNG in step 7's three-surface check (note 104, "Added after step 1"). The docs line for `--png` changes then, with its content review and your approval.
