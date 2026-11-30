# Font files in a workspace: design round

2026-11-30. Note 101's order puts font files first: "Let's do YAML before we do .txt. And let's dig into #1 next."

The CLI and VS Code already read `@font "./fonts/Raleway-Bold.ttf";` from a project folder. This phase lets a playground workspace hold that file, so the same program draws the same on all three surfaces. A font is the first file in a workspace that isn't text.

This note lists what's decided, proposes the rules the docs will state, records what the code does today, and asks only what's still open. Docs and mockups come after your answers, as 3b went from note 87 to note 88.

## Before and after

| | Today | With font files |
|---|---|---|
| `@font "./fonts/Raleway-Bold.ttf";` in the CLI and VS Code | Reads the file from the project folder | The same |
| The same line in the playground | Skipped, with a warning: `the playground can't load font files yet, so this font was skipped. Use the Google Fonts family instead: @font "Raleway" 700;` | Reads the file from the workspace |
| Upload files…, or a project's .zip with a `fonts/` folder | Fonts left out: `the playground can't load font files yet. Use the Google Fonts family instead: …` | Fonts come in, checked as the CLI checks them |
| Download workspace, then the CLI | The project without its fonts | The same project with its fonts, drawing the same |
| PDF export of text in that font | (No such font) | Outlined in that font. Today the outliner would fall back to Inter |

## Already decided (not asked again)

| What | Decision | From |
|---|---|---|
| Not images | Raster images aren't read. Fonts are the first binary file | note 101 |
| Where bytes live | In R2 at `files/{workspaceId}/{sha256}`; the KV record is a manifest. "Other file types, when they come, are fetched on demand by hash and cached for good" | note 50, lines 18–19 |
| Limits | Fonts 20 MB each, within 50 MB and 20 files a workspace | note 50, line 24; `LIMITS.fileBytes.font` (`src/workspace/files.ts:51`) |
| Extensions | `.ttf`, `.otf`, `.woff` and `.woff2` are the font kind | `src/workspace/files.ts:26–29` |
| Paths | `./` and `../` start from the folder of the file the line is in; `/` is the project root; no `..` above it; letter case must match | `src/host/paths.ts`; docs/path-blocks.md `@font` |
| The name a file font registers under | Its file name without the extension (`Raleway-Bold`), at the written weight, normal style | `src/host/load-fonts.ts:360–361` |
| Checks | By the bytes, not the name. A collection (`.ttc`) is refused, as is a file whose tables run past its end. WOFF2 is decoded by the host | `src/host/google-fonts.ts:230–280`; `load-fonts.ts:303–356` |
| Modules | `@font` is allowed in a module, its paths starting from the module's folder. Two files loading different fonts as one family and weight is an error | docs/modules.md; `src/module-messages.ts:270` |

## Proposed rules (my defaults: say if any is wrong)

**What a workspace holds**
- `.ttf`, `.otf`, `.woff` and `.woff2` files, up to 20 MB each. They count toward the 50 MB and the 20 files.
- **Checked when added** (Upload files…, Upload folder…, a project's .zip) by the CLI's own checks, so a file the CLI would refuse is never stored. For example `Raleway-Bold.ttf is damaged or incomplete: its tables run past the end of the file.` (the CLI's words with the file's name in front: new wording, for approval in the docs draft).
- A font can't be made in the workspace, only added. "New data file…" doesn't offer one.

**Using one**
- `@font "./fonts/Raleway-Bold.ttf";` loads it by the CLI's rules, so a program reads the same on all three surfaces. The style names it by its file name: `font-family: Raleway-Bold`.
- **A font is read only when a program names it,** or a module it imports does. A workspace's load never carries one. It's fetched by its hash, and the browser keeps it for good (content-addressed bytes never change).

**In the editor**
- A font can't be edited. Opening one: question 3.
- **Renaming keeps its extension.** Moving or renaming a font rewrites the `@font` lines that name it. Moving a program or a module rewrites its own relative `@font` paths, as moving a file rewrites its imports. This is the backlog entry "`@font` file paths follow a moved file", which waited for fonts to arrive.
- Deleting a font that a program names: question 2 decides what the program shows.

**Carriers.** Each carries a font as bytes, never as text:
- Download workspace and a project's .zip;
- Upload files… and Upload folder…;
- Copy Workspace;
- snapshots, and Start new workspace from one;
- the review screen: a changed font shows as replaced, by its hash, never as a text diff;
- Copy Debug Info: the font's name, size and hash, never its bytes.

Public pages: question 4.

**Output**
- **The live preview** (playground and VS Code) draws text in the font, as it does a Google font today.
- **PDF export** outlines text in a workspace font with that font. Today the outliner fetches fonts by family from Google (`playground/utils/svg-text-outliner.ts:77`), so a workspace font would silently become Inter. Fixed in this phase.
- Everything else: question 1.

## Found in the code (facts for the build plan)

**The API**
- **The empty-text trap.** A load defers only data files. Any other kind is sent as `text: text ?? ''` (`website/api/workspace-store.ts:111–114`, and `filesToShow` at 157–158). Allowing fonts as they are would send each one as an empty text file to loads, copies, snapshot views and `/approval-source`. Fonts must be deferred like large data files, everywhere.
- **The byte route is text-only.** `PUT /workspace/:id/file` (`website/api/router.ts:949–970`):
  - caps every file at the data limit, 5 MB;
  - refuses anything that isn't UTF-8 (`The file isn't UTF-8 text.`);
  - re-encodes the text to store it, so a dropped byte-order mark changes the bytes and the hash.

  Fonts need a route that stores the bytes as sent, capped at 20 MB, checked as a font, and hashed as sent.
- **`sha256Hex` takes only a string** (`src/workspace/files.ts:281–294`).
- **A save's JSON can't carry a font.** 20 MB in base64 is about 26.7 MB, over the 24 MB save-body cap (`LIMITS.saveBodyBytes`). So a font is always stored first by the byte route, and named in a save by `{ sha256 }`, as a large data file is.
- **Every file GET answers `text/plain`** (`router.ts:1000`, and the snapshot and approval-source routes), and R2 puts stamp `text/plain` too. A font should be served as `font/ttf`, `font/otf`, `font/woff` or `font/woff2`, by its path's extension.
- **The sweep isn't built** (`router.ts:948`: "not written yet"). Four comments say it is: `router.ts:525` and `856`, `workspace-store.ts:221` and `snapshots.ts:551`. A font replaced or deleted leaves up to 20 MB in R2 that nothing names. It's on the backlog ("The sweep: file blobs nothing names").

**The playground**
- **An old tab can't save over a font.** `filesWithoutText` (`playground/services/workspace-files.ts:117–129`) already turns autosave off for a workspace holding a file it can't read as text. So a tab from before this phase is safe.
- **The store holds text only:** `workspaceFiles: Record<string, string>`. `workspaceFromAnswer` drops a file without text (`workspace-files.ts:103`). Fonts need a place of their own (path, hash and size).
- **Every carrier assumes text:**
  - `workspace-download.ts`;
  - `autosave.ts` (`_filesBody`, the hash);
  - `snapshot-controller.ts`, `snapshot-viewer-files.ts`;
  - `detail-source-files.ts`, `new-workspace-view.ts` (`forkFilesOf`), `workspace-create.ts`;
  - `review-entry.ts`, `debug-capture.ts`, `save-limits.ts`;
  - `uploads.ts`, `project-import.ts`.

  Each gets fonts as bytes in the build.
- **Fonts reach the compile only as `FontBuffer`s.** On every compile, roughly once a keystroke, `sendRequest` copies each font's buffer (`slice(0)`) and transfers the copy to the worker (`compiler-worker.ts:340`). A 20 MB font would be copied 20 MB at a time.
- **The preview rebuilds its font CSS on every compile.** `fontBinariesToCss` (`playground/services/font-loader.ts:1020–1044`) makes a base64 data URL per font: about 27 MB of CSS for a 20 MB font. It also labels every font `font/ttf` `"truetype"`. VS Code's `fontFaceCss` (`src/host/font-face-css.ts:25–39`) labels each format correctly.
- **The preview's iframe allows fonts only as `data:`** (`playground/utils/preview-iframe.ts:21`), so a `blob:` URL wouldn't load. docs/security.md line 86 quotes that policy without `font-src data:`: drift to fix.
- **The upload picker** accepts `.pathogen` and data files only (`file-tree.ts:206–209`).
- **The engine's host type already allows bytes** (`HostReadResult` carries `bytes: Uint8Array`, `src/host/types.ts:15`). The playground's memory host holds text only.

**The engine and the editors**
- **Compiled SVG carries no font.** A TextLayer's text is `<text font-family="Raleway-Bold">`: the style's properties are copied onto the element as they are (`src/render/build-layers.ts:103–108`). Only the previews inject `@font-face`. Glyph outlines (`fromGlyph`, `toPathBlock`) are paths and need no font.
- **No editor completes a path inside `@font "…"` or hovers on one.** The only completion is the `@font` snippet (`completion-data-static.ts:262–267`). Path completion is for imports only.
- **Docs that say fonts can't be added:**
  - docs/workspace-files.md: "Uploading files", "Limits" (no font row), and the header comment;
  - docs/projects.md, lines 3 and 90;
  - docs/path-blocks.md's `@font` section.
- **No workspace in the dev export has an `@font` file path** (`tmp/kv-sources/dev-step7-export`). Production's would need a fresh read-only export (question 2).

## Questions for you

1. **Text outside the live preview.** A TextLayer keeps its font only in the live preview. Elsewhere it names the family, carries no font, and shows a fallback unless the viewer has that font installed:
   - SVG and PNG export (they embed only the legend's fonts, `playground/utils/export-fonts.ts:6–7`);
   - thumbnails and snapshot images;
   - the public page's drawing, an SVG in an `<object>`, or a PNG;
   - the CLI's SVG.

   This is true of Google fonts today. A workspace font makes it plainer, since it's on nobody's machine. And by the three-surface rule, once the preview shows Raleway-Bold, an output that doesn't is a gap.
   - **(a) Embed** the fonts a drawing uses, as `@font-face` with the font as data. Every output then carries it.
     - A 20 MB font in each export; the approval SVG is capped at 12 MB. Keeping only the characters drawn would cut that, but it's its own work.
     - docs/security.md forbids `url()` and `<style>` in compiled output, so the fonts the tools embed would need an exception there.
     - Some font licences allow embedding, some don't.
   - **(b) Outline** the text: an export, or the CLI with a flag, turns each `<text>` into paths in its font. It's exact everywhere and ships no font. But the text can't be selected or edited. PDF export already does this.
   - **(c) Split.** In this phase, PNG export embeds the fonts before it rasterizes, as it already does for the legend; nothing leaves as a font file. Thumbnails and snapshot images do too, if their rasterizer can take an embedded font (to check). SVG outputs (SVG export, the CLI, the public page's drawing) stay as today, with a backlog entry to choose between (a) and (b).

   *Recommended: (c).* It fixes the outputs people look at most, with no licence question. It leaves the SVG choice for when it can be made on its own.
2. **A path to a font the workspace doesn't hold.** Today, in the playground, any `@font` file path warns and is skipped, and the program draws with a fallback.
   - **(a) An error,** as in the CLI and VS Code: `@font file "./fonts/X.ttf" was not found…`. In the playground it adds where to add the file. The three surfaces then agree. But a saved or public program with such a line, which draws today, would stop drawing. I'd count those programs first: in the repository, and in a fresh read-only export of production, which needs your go-ahead (today's was deleted). The dev export has none.
   - **(b) A warning in the playground,** now saying to add the file. The program keeps drawing, but the playground differs from the CLI.

   *Recommended: (a), after the count.* If the count finds programs, I'll bring them to you before choosing.
3. **Opening a font file.**
   - **(a) A font view** in the editor's place, read-only:
     - the name to write, `font-family: Raleway-Bold`. That's the file name, which is what registers, not the font's own name, "Raleway";
     - the `@font` line, to copy;
     - the font's own family and weight, its size, and how many characters it has;
     - a sample line set in the font.
   - **(b) A notice** that a font file can't be opened, with the `@font` line to copy.

   *Recommended: (a).* It's where a person checks they added the right weight, and it shows the file-name rule, the part most likely to surprise. Mockups of both.
4. **Font files on public pages.** A visitor can read every file in View source and copy the workspace with Open as new workspace. Download isn't offered to visitors yet (backlog). Many font licences let you use a font in your own work but not hand the file to others. The fonts in Google Fonts can be shared.
   - **(a) Fonts travel like any file:** View source lists them, Open as new workspace copies them, and a copy draws the same. Making a workspace public says its fonts will be shared.
   - **(b) Fonts stay with their owner:** View source names each font and its size, without its bytes. Open as new workspace copies the rest and says which fonts it left out and how to add your own copy. Until then, the copy's text follows question 2: an error or a warning.
   - **(c) The owner chooses,** font by font, when making it public.

   *Recommended: (b).* A public page shouldn't make Pathogen Studio a place to download fonts people paid for. The cost is that a copy needs its fonts added, and the message says which.

   Either way, the owner's own copies and snapshots carry the fonts, and an admin's review screen reads them to draw.
5. **Completing a font's path.** No editor completes a path inside `@font "…"` on any surface.
   - **(a) In this phase, all three editors:** completion lists the font files in the workspace or the project folder. The engine computes completions once for all three, and the list needs no font bytes.
   - **(b) The backlog.**

   *Recommended: (a).* Hover on the path, with the font view's details, goes on the backlog: it needs the font's bytes in the editors, which the playground's language services don't have.

## Answered 2026-11-30

"1. c; 2. a; 3. a; 4. b; 5. a;" Each is the recommended option.

1. **(c) Split.** PNG export embeds the fonts a drawing uses before it rasterizes, and so do thumbnails and snapshot images if their rasterizer can take an embedded font (to check in the build plan). SVG outputs (SVG export, the CLI's SVG, the public page's drawing) stay as today. The choice between embedding and outlining them is on the backlog ("Fonts in SVG outputs").
2. **(a) An error,** as in the CLI and VS Code, after counting the saved programs it would break.
3. **(a) A font view,** read-only, in the editor's place.
4. **(b) Fonts stay with their owner** on public pages: View source names them without their bytes, and Open as new workspace leaves them out and says so.
5. **(a) Completion of font paths** inside `@font "…"` in all three editors. Hover on the path is on the backlog ("Hover on a font's path").

## After your answers

1. **Docs drafts:**
   - docs/workspace-files.md: font files in a workspace, the limits row, opening one, public pages;
   - docs/path-blocks.md's `@font` section: the playground reads a workspace's font files;
   - docs/projects.md;
   - docs/security.md: font reads in the playground, and the policy's `font-src`.

   Then a content review and your approval.
2. **Mockups,** with a page in the BBWP gallery:
   - a font icon in the tree and the tabs;
   - the font view, or the notice (question 3);
   - the upload messages for a damaged font and a collection;
   - per question 4, View source with a font left out, and the copy's message;
   - completion inside `@font "…"`.
3. **A build plan,** with these gates:
   - **the per-compile cost of a 20 MB font:** today each compile copies it to the worker and rebuilds its CSS. Measure it, then send a font once, not on every compile;
   - **uploading a 20 MB font** through a 128 MB Worker;
   - **the push:** the API first (the byte route, the empty-text trap). Old tabs are safe (`filesWithoutText`);
   - **question 2's count,** if you choose (a).
