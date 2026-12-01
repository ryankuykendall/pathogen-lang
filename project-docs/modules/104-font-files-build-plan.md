# Font files: the build plan

2026-11-30. The docs are approved and committed (79372461, note 103's answers). This note splits the build into steps, records the decisions the build needs before its first test, and asks four questions. The font pickers' change (mockups v2, from your question on note 103's answer 1) is in it, waiting for your answers below.

## Before and after

| | Today | When the build is done |
|---|---|---|
| `@font "./fonts/Raleway-Bold.ttf" 700;` in the playground | Skipped, with a warning | Loads the workspace's font file through the CLI's own loader, so the same checks and messages |
| A font in a workspace | Refused | Added by upload, drag or a project's .zip; checked; stored as its bytes; shown in a font view |
| A PNG export, a thumbnail or a card of a text layer's text | A fallback font, even for a Google family | The text in its font |
| PDF export of text in a workspace font | (No such font) | Outlined from the file |
| `font-family: Raleway` after loading `Raleway-Bold.ttf` | Silent | A `font-name` warning, in every tool |
| Renaming a font file | — | Rewrites the `@font` paths and the `font-family` names written out |
| The "Aa" pickers | Families by name | The workspace's font files first |
| Completion inside `@font "…"` | The snippet only | The font files, in all three editors |

## Decisions made before the first test

1. **What can be pushed, and when.** The approved docs (79372461) come before every build commit, and a push sends every commit before the one it names. So:
   - **537d014e is the last commit that can go out alone:** 3b's push record, the backlog entries, notes 101 to 103 and the v1 mockups. It doesn't include the docs or the v2 mockups. An earlier note said the note commits "can go out with the next push"; that holds only up to 537d014e.
   - **Nothing built here ships early, the PNG fix included.** "API first" means two pushes minutes apart once everything is built and checked, as in 3b.
2. **The playground refuses fonts until the step that holds them.** The API and the playground read one list of kinds, `ALLOWED_KINDS` (`src/workspace/files.ts:33`). The API learns fonts in step 2, the playground can hold them from step 5. In between, uploads, a project's import and the pickers keep refusing fonts by a rule of the playground's own. Step 5's last commit turns it off. Otherwise the first push's site would take a font, and `filesWithoutText` would turn that workspace's autosave off.
3. **Workspace fonts load through the shared loader.** The compile worker gets a `FontHost` whose `readFile` answers from the workspace's font bytes and whose `decodeWoff2` is the playground's decoder. File directives go through `resolveFontsInFiles` (`src/host/load-fonts.ts:173`). So the checks and messages are the CLI's exactly, and the playground adds its hint to the not-found message. Family names stay with the playground's Google loader (`services/font-loader.ts`), as now; `planFontDirectives` already sorts the two.
4. **`font-name` looks at the `@font` lines, not the loaded fonts.** The playground and the VS Code preview load a curated family named only in a style (Raleway), so it's in the registry; a check of the registry would never fire there. The rule: a style's `font-family` names a family that no `@font` line loads by name, and a loaded font file's own name is that family. A test pins exactly the curated case.
5. **A font is sent to the worker once.** Today each compile copies every font's bytes to the worker (`compiler-worker.ts:340`) and rebuilds its preview CSS (`fontBinariesToCss`). For workspace fonts:
   - the worker keeps fonts by their hash, and a compile sends only hashes it already has;
   - the preview's `@font-face` text is made once per font, with `fontFaceCss` (`src/host/font-face-css.ts`), which labels each format;
   - Google families keep today's path.
6. **A font's details are read off the page.** The font view and the pickers show family, weight, characters and license, which means parsing the font. A 20 MB font parsed on the page would stall the editor, which is what 3b's rule against reading a data file on the page prevents. The worker answers the details; the sample text uses the browser's `FontFace`.
7. **The API's font route.** `PUT /workspace/:id/file` is text only (`website/api/router.ts:949–970`). Fonts get their own:
   - the raw body, at most 20 MB, read under that cap;
   - checked on the server with the loader's own checks (`fontFileKind`, the completeness checks), without growing the Worker bundle much (measured);
   - stored and hashed as sent, with its content type kept;
   - a save refuses a font path whose blob came by the text route.
8. **Loads never send a font as text.** The empty-text trap (`website/api/workspace-store.ts:111–114`, `:157–158`): fonts are always deferred, in loads, copies, snapshot views and the approval source.
9. **Font bytes for visitors are refused by the API.** `/approval-source/:id/file/:sha256` is public, so it refuses a font's hash, and `source.json` names a font with its size only. The admin reads fonts through `/workspace/:id/file/:sha256`, as for any file.
10. **Every path that compiles an approval gets the fonts.** A missing font is now an error, so each needs the font bytes or it fails on any approval that uses one:
    - the review screen's compile for Approve;
    - the admin view's `_fetchAndCompileApproval` (Regenerate preview, Set thumbnail, the approval card);
    - `scripts/backfill-approval-svgs.ts`, in its browser harness.
11. **The pickers** (mockups v2, re-shot after their content review):
    - the names in the page's own font, so opening the list reads no font file;
    - beside `@font`: the path from the file the line is in, and the weight the font file gives itself;
    - beside a text layer: `font-family` and `font-weight` to match the file, and the `@font` line added when none loads it (question 1);
    - the `@font` picker stops offering generic families (`serif`, `monospace`…), which are errors after `@font`. Today's picker offers them; the review found it.
12. **A text layer's PNG gets its fonts by what it uses.** PNG export, thumbnails, a snapshot's card and the approval card embed only the faces the drawing's `<text>` elements name, with `fontFaceCss`, before they rasterize. That's Google families and workspace fonts alike (note 103, found along the way).

## The steps

Each step is its own commits; each commit's tree passes the suite alone in a fresh folder, with lint and the playground typecheck. No grammar changes, so the semantics audit is expected to find 0 changed. A code review per step.

| Step | What | Done when |
|---|---|---|
| 0 | **PNG export, thumbnails and cards embed their text's fonts** (decision 12), for Google families first | A text layer in Raleway and one in a CJK family export to PNG in their fonts, and so do their thumbnails; the export's time is measured (below) |
| 1 | **The engine:** `checkFontFile` (the loader's checks, its messages); a hash of bytes; the `font-name` warning (decision 4); completion of font paths inside `@font "…"`; the move and rename edits for `@font` paths (one held in a top-level `const` too) and for the `font-family` names written out (note 103, answer 2); the not-found message's workspace form | Tests for each; the CLI and VS Code read `font-name` and the completion; the semantics audit, 0 changed |
| 2 | **The API** (decisions 7 to 9): the font route, fonts deferred everywhere, content types, the approval source's refusal, copies and snapshots; `deploy-api.yml` already watches `src/workspace/**` | API tests, a 20 MB font in the memory R2 included; the Worker bundles (its size recorded) |
| 3 | **The playground's store and carriers:** fonts in the store (path, hash, size; bytes fetched when used); autosave names them by hash; uploads and a project's import read bytes and check them; Download workspace, snapshots, Copy Debug Info, the review screen, View source's note, Open as new workspace's message. Fonts still refused at the door (decision 2) | Unit tests; the carriers' round trip on the dev stack, each copy compared by hash, as 3b's step 8 |
| 4 | **The compile, preview and exports with workspace fonts** (decisions 3, 5 and 10): the worker's font host; the preview's CSS; the PDF outliner from the file; step 0's embedding with workspace fonts; the approval paths | A program with a workspace font draws in its font in the preview, PNG, PDF and thumbnail; the typing gate (below) |
| 5 | **The editor's UI:** the font icon in the tree and tabs; the font view (a storybook entry first), its details from the worker (decision 6); the rename hint; the pickers (decision 11, questions 1 and 2); the upload picker's accept list. Its last commit turns fonts on in the playground (decision 2) | The screens beside their mockups, both themes, on a gallery page; the font-view gate (below) |
| 6 | **VS Code:** completion of font paths and the `font-name` warning through the language server; the preview's parity; the `.vsix` rebuilt | A check against the built extension, as 3b's steps 4 and 5 |
| 7 | **Three surfaces:** one project with font files through the CLI, VS Code and the playground; Download workspace, then the CLI | The same drawing path by path, and the same messages |
| 8 | **The CHANGELOG** (it names the `font-name` warning code), for your approval, **and the push:** API first, minutes apart | Your go-ahead |

## Gates

- **Typing with a 20 MB font loaded:** no long task over 100 ms while typing in the program that uses it (3b's typing gate). Today's per-compile copy would fail it; decision 5 is the fix.
- **Opening a 20 MB font's view:** no long task over 100 ms (decision 6).
- **Uploading a 20 MB font:** the Worker reads, checks and stores it within its 128 MB. Tested with the memory R2 in a unit test; what the dev stack takes is recorded separately, since wrangler's local proxy has failed on large bodies before (note 84) and that's not the Worker's.
- **PNG export and thumbnails with embedded fonts:** the time for a CJK family (101 slices) and for a 20 MB font, before and after step 0.

## Questions for you

1. **Choosing a font file in a text layer's picker when the file has no `@font` line for it** (mockup 4b, `Inconsolata-Regular`).
   - **(a)** The picker adds the line, after any imports. *Recommended:* without it nothing loads the file, and the text quietly shows in another font.
   - **(b)** It writes the name only.
2. **The pickers' headings,** "In this workspace" and "By family name". The list starts with generic families (`sans-serif`, `serif`), so not "Google Fonts". *Recommended: as shown.*
3. **Fonts nothing names any more.** A font replaced or deleted leaves up to 20 MB in R2, and the sweep that would remove it isn't built ("The sweep: file blobs nothing names", on the backlog; four comments in the API wrongly say it exists, and step 2 corrects them).
   - **(a)** Build the sweep in this phase: a script, run by hand, dry run first, that removes blobs no workspace, snapshot or approval names.
   - **(b)** Not yet. Step 2 adds a count of the bytes nothing names, to run now and then, and the sweep stays on the backlog until the count says it's needed. *Recommended:* 206 workspaces today, so the cost is small, and a sweep that deletes is worth its own careful round.
4. **This plan,** and the pickers' docs line, drafted in docs/workspace-files.md "Font files" (not committed; content-reviewed, `reviews/fonts-docs-review.md`, "The pickers' line"): "The font pickers, opened by the Aa beside an `@font` line or a text layer, list the workspace's font files first…"

## Next

On your approval: step 0.

## Your answers, 2026-11-30

- **Note 103's question 4, confirmed:** "Yes the publicly visible files in Explore and Featured should remain SVGs. The expectation is that they can be public because they are using freely available fonts." The committed docs already say the drawing stays an SVG. Publishing a workspace with a restricted font stays on the backlog.
- **1:** (a), "agreed". The text layer's picker adds the `@font` line, after any imports, when none loads the font.
- **2:** "Approved". The headings stay "In this workspace" and "By family name".
- **3:** (b), "Agreed with this." Step 2 adds a count of the bytes nothing names; the sweep stays on the backlog.
- **4:** "Approved." The plan, and the pickers' docs line, committed with this note.

So the build starts at step 0.

## Added after step 0 (note 105)

Step 0 added three things the plan didn't name, so later steps must carry them:

- **Step 4, Done when, also:** Export from a saved snapshot (the snapshots page) sets a workspace font's text in its font, from the snapshot's own font file, and never asks Google Fonts for a workspace font's name. Today `fetchTextFonts` looks every family up on Google by name.
- **Gates, also:** with a 20 MB workspace font, no long task over 100 ms in `buildRenderSnapshots` (synchronous by design: the thumbnail's capture on the way out of a workspace builds the embedded CSS for two copies) or in the crop dialog's size previews (redrawn as the crop moves). Measured with Google fonts in note 105: 8 to 11 ms and 1 to 5 ms.
- **Step 8's CHANGELOG** covers step 0 under Fixed: PNG export, thumbnails and cards set a text layer's text in its font; the export and crop dialogs show it; Export on the snapshots page fetches the Google families its text names.

## Added after step 1 (note 106)

- **Step 4, Done when, also:** the blog's examples that load a font file by path (post27's glyph samples, post30) behave as today when opened with **Open in Playground**, which carries the code alone into a scratch program that can't hold a font file: a missing font file is an error in a workspace, not there. (The blog page itself shows each sample's pre-compiled SVG and compiles nothing.)
- **Step 8's CHANGELOG** also names the fix to positions inside a fn's return value (an error in a style value there read "Line 1").
- **Step 6 also** (note 105, your answer 1a): the CLI's `--png` embeds the fonts the CLI loaded (`fontFaceCss`), so its PNG matches the playground's; docs/cli.md's `--png` line says so (content review, your approval). **Step 7** checks the PNG on all three surfaces.
