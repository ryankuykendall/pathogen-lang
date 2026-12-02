# Font files, step 7: three surfaces

2026-12-02. Note 104's step 7: "one project with font files through the CLI, VS Code and the playground; Download workspace, then the CLI". Done when: "The same drawing path by path, and the same messages." Also from note 104, "Added after step 1" (your answer 1a to note 105): "Step 7 checks the PNG on all three surfaces."

You said, after step 6: "Let's fix the color-mix bug then move onto step 7." The fix is note 112 (43b81aa7).

## Plan

One script, verify/fonts/step7/verify-7-surfaces.ts, in the manner of phase 3b's step 9 (verify-3b-step9-surfaces.ts). Each surface runs through the code it ships.

**The project** (written to tmp, every font a repository font):
- `fonts/Baumans-Regular.ttf`, and `fonts/Inter.var.ttf`, Inconsolata's bytes under a dotted name (Question 2).
- `parts/labels.pathogen`, a module with its own `@font "../fonts/Baumans-Regular.ttf";`, exporting a fn that draws glyphs.
- `main.pathogen`:
  - imports the module and loads `./fonts/Inter.var.ttf`;
  - draws glyphs from `'Inter.var'` (`PathBlock.fromGlyph`);
  - logs `Font.info`'s family and the glyph count;
  - sets a text layer in `'Inter.var'` and another in `Baumans-Regular`;
  - calls the module's fn;
  - has a style that names the font by its own name (`font-family: Inconsolata`), for the `font-name` warning;
  - a weight the file doesn't have, if a message comes of it.
- A broken copy of the project, whose `@font` names a file that isn't there, for one error's words.

**The surfaces:**
1. **CLI**, the built `dist/cli.js`:
   - `--json` for path data and warnings;
   - `--print-logs`;
   - `--output-svg-file` with `--png`.
2. **VS Code:**
   - the extension host's font session and `previewModules`, with the bundled library;
   - the real webview page under its CSP: the paths, and text widths in each font against a fallback;
   - the bundled language server over stdio, for the `font-name` warning and the missing file's error.
3. **The playground**, the dev playground signed in:
   - a saved workspace with the same files, the fonts stored by hash;
   - the preview's paths;
   - the console's log lines;
   - the warning, where the playground shows warnings;
   - the text widths;
   - the error panel for the broken copy;
   - a PNG export.
4. **Download workspace,** then the CLI on the unzipped folder: the same paths and warnings as the CLI on the project.

**Compared (as planned):**
- **The drawing:** path by path within 1e-9, on every surface.
- **The messages:** the warning's and the error's words. The playground's missing-file message adds its own hint ("Add the font file with Upload files…"), by design (note 106).
- **The PNGs:** the CLI's `--png`, the playground's PNG export, and VS Code's preview (a screenshot of its page; VS Code has no PNG export). Each sets its text in the fonts: as wide as the same text in the font, not as a fallback. The CLI's and the playground's are compared pixel for pixel, with a small tolerance, if their sizes match.

**The advisor, on the plan:**
- Build first. The `.vsix` and the dev bundle were older than note 112, and 112 had a code review pending; both are rebuilt on b3b413c8.
- Reuse 6e's VS Code harness, 3f's download round trip and 4f's export call.
- Don't gate on a tuned pixel tolerance. The playground's export has its own background and branding line, so the PNG check compares only the text band's ink, calibrated against the same SVG drawn with no fonts.
- Find where each surface shows a warning before asserting it:
  - the playground: its console, as a `warn` row;
  - VS Code: the language server's Problems panel. The webview's notices bar shows only font-loading notices.
- Drop the "weight it doesn't have" item: a font file picks its nearest weight silently.
- Add a leg for a damaged font stored past the playground's door.

## Result

verify/fonts/step7/verify-7-surfaces.ts, **21 of 21** (`verify-7-surfaces-results.json`, screenshots beside it). It ran first on b3b413c8, and again on **eabf6dc9**, after the advisor's color-literal probe found and fixed one more contract gap (note 112). The `.vsix` and dev bundle were rebuilt each time; the CLI is the built `dist/cli.js`, offline. **Later, on 5f648394, 24 of 24** (note 114): the damaged font below is two checks now, the `mono` layer's font-family is a list in CSS form, and a check reads the CLI's attribute.

**The drawing:**
- The CLI, VS Code's webview and the playground's preview draw the same paths, within 1e-9. That covers glyphs from `'Inter.var'` and the module's glyphs from Baumans, loaded by the module's own `@font`.
- So does the CLI on the folder from Download workspace. The `.zip` holds each text and each font byte for byte, and its pathogen.json names the main.

**Text in its fonts:**
- Each text layer is set in its font file in VS Code's page and in the playground's preview, as wide in one as in the other. Each differs from the same text in a family that doesn't exist.
- The PNGs, by the text band's ink: the playground's export differs from the CLI's on **0.7%**. The CLI's own SVG drawn with no fonts differs on **71%**. Screenshots: `cli.png`, `playground-export.png`, `vscode-preview.png`, `playground.png`.

**The messages:**
- **The `font-name` warning,** word for word on every surface:
  - the CLI's `--json`;
  - the language server's Problems entry, at line 25, the only diagnostic;
  - the playground's console, at line 25.

  Its fix reads `Write font-family: 'Inter.var' to use the file.` (Question 2).
- **The missing font file,** `@font file "./fonts/Missing.ttf" was not found`, at line 3:
  - in the CLI;
  - in the preview's font session;
  - in the language server;
  - in the playground's error panel, which adds its upload hint.

  Full texts are in the results.
- **The log line** (`Font.info`'s family and the glyph count) in the CLI's `--print-logs` and in the playground's console, at its line.

## Found

**A damaged font stored through the API, past the playground's door,** shows the reader's own words in the error panel, with no line: `this.font._push is not a function` (screenshot `playground-damaged.png`).
- Every way into a workspace through the playground reads a font whole first (5f, 5h), so only a direct write to the API can store one.
- The CLI, VS Code and the language server report it at its `@font` line (6a).
- **The fix, if wanted:** the playground loads font files on the page (workspace-font-load.ts). A table check there would put a 0.2 s parse of a large font on the main thread, against note 104's decision 6. So it would be a font-worker request (src/font-request.ts), kept by hash, given to the page's font host as `checkFontTables`. That's small, but not done here: it's a new worker request and a change to every caller.
