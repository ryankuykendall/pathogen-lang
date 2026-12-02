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

**Compared:**
- **The drawing:** path by path within 1e-9, on every surface.
- **The messages:** the warning's and the error's words. The playground's missing-file message adds its own hint ("Add the font file with Upload files…"), by design (note 106).
- **The PNGs:** the CLI's `--png`, the playground's PNG export, and VS Code's preview (a screenshot of its page; VS Code has no PNG export). Each sets its text in the fonts: as wide as the same text in the font, not as a fallback. The CLI's and the playground's are compared pixel for pixel, with a small tolerance, if their sizes match.
