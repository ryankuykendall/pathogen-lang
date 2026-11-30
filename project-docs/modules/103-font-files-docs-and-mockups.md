# Font files: the docs and the mockups, for your review

2026-11-30. Note 102's answers ("1. c; 2. a; 3. a; 4. b; 5. a;"), drafted into the docs, put through a content review, and drawn as mockups.

## Before and after

| | Today | With font files |
|---|---|---|
| `@font "./fonts/Raleway-Bold.ttf" 700;` in the playground | Skipped, with a warning that suggests a Google Fonts family | Loads the workspace's font file, as the CLI does |
| Adding a font | Refused: "the playground can't load font files yet" | Upload, drag, or a project's .zip; checked as the CLI checks it |
| Opening one | — | A read-only font view: a sample, the lines to copy, the font's own details |
| A PNG export of text in a font | The text in a fallback font, even for a Google family | The text in its font |
| A public page's View source | — | Font files listed by name and size, their contents kept back |

## What to look at

- **The docs** (drafts, not committed until you approve them, as 3b's were):
  - `docs/workspace-files.md`: a new "Font files" section, and lines in the tree, Uploading files, Renaming, Copy Debug Info, Snapshots, Downloading, A workspace from a project and Limits;
  - `docs/path-blocks.md` (`@font`), `docs/projects.md`, `docs/security.md`, `docs/exporting.md`, `docs/publishing.md`, `docs/fonts.md` and `docs/debug.md`: a line or a paragraph each.
- **The mockups:** in the gallery, http://localhost:3001/website/bbwp/2026-11-30-14:08:54--modules--font-files-mockups-v1.bbwp.html (7 states, light and dark; `npm run serve:bbwp`). The PNGs and `shoot.ts` are in `mockups-fonts-v1/`.
- **The content review:** `reviews/fonts-docs-review.md`, 12 findings, 5 must-fix. All were taken; two became questions 2 and 4 below.

## Question 2's count: nothing breaks

A missing font file becomes an error, as in the CLI (note 102, answer 2). Today the playground skips that line with a warning, so a saved program with one would stop drawing. A read-only export of production, taken 2026-11-30 on your "2. a" (`scripts/export-workspace-sources.ts --env prod --confirm`), holds 232 sources: 206 workspaces, 20 approvals and 6 review-queue entries.
- **No source has an `@font` file path.** The count used the engine's own sort (`planFontDirectives`), so a path held in a `const` counts too: `tmp/fonts/count-font-paths.ts`.
- **The probe works:** it finds the 124 sources that load a font by family name.
- **9 sources don't parse,** so the engine couldn't sort them. A text search of every exported file for a font path found none either.
- **In the repository,** 9 examples use a font path: 3 in the docs, 1 blog post and 5 blog samples. None opens in the playground, so none changes.

So the docs need no "What changed" box. The export is in `tmp/kv-sources/prod` (gitignored) and is deleted when this phase ships, as 3b's was.

## What the review changed

- **The file-name rule's trap is spelled out.** After loading `Raleway-Bold.ttf`, writing `font-family: Raleway` sets the text in Raleway from Google Fonts: it can look right in the preview and isn't the file. The docs and the font view say so (question 3).
- **A rename changes the name styles use,** so it can't just rewrite paths (question 2).
- **The SVG limitation leads,** in one neutral sentence on both pages, with what to use instead: a PNG, a PDF, or text drawn as paths. exporting.md's older "self-contained" and "exactly what downloads" lines were false for a text layer's text and are rewritten.
- **A visitor's copy without its fonts** stops at each `@font` line until the font is added at the same path. Both pages say so.
- **The example draws:** a text layer sets a title in the font (compiled with the CLI).

## Questions for you

1. **The font view and the icon** (mockup 1a), as shown:
   - a sample set in the font;
   - the `@font` line and the style to copy;
   - the file-name rule, with what writing the font's own name does;
   - the font's own details, read from the file: family, style and weight, characters, version, license.

   The `@font` line's path is written from the program the preview shows (`./fonts/…` from `main.pathogen`). The "Aa" icon matches the "Aa" chip the editor already shows beside `@font`. *Recommended: as shown.*
2. **Renaming a font file** (mockup 2b). A rename changes the font's name in styles: `Raleway-Bold.ttf` renamed `Raleway-Heavy.ttf` is `font-family: Raleway-Heavy`.
   - **(a)** The rename also rewrites the `font-family` names that say the old name, where a style writes it out (`font-family: Raleway-Bold;`). A name built another way, such as `${family}`, is left, and the docs say so. A project import that changes a font's name to fit the name rules does the same, so the project still draws. The hint reads `Updates the @font lines and font-family names in 2 files`. *Recommended.*
   - **(b)** The rename rewrites the `@font` paths only, and the hint warns that styles naming the old name need changing.
3. **Writing the font's own name** (`font-family: Raleway` after loading `Raleway-Bold.ttf`).
   - **(a)** The docs and the font view say what it does, as drafted.
   - **(b)** Also a warning, in all three tools, when a style names a family that no `@font` loads but a loaded font file calls itself. Its code is `font-name`, so `--strict=font-name` makes it an error, as with `font-weight` and `font-load`. The message: `font-family: Raleway names the font inside ./fonts/Raleway-Bold.ttf, which styles call Raleway-Bold. Write font-family: Raleway-Bold to use the file.` *Recommended:* the mistake looks right in the preview, so only a warning catches it.
   - **(c)** A font file answers to its own name too. That changes the CLI's rule, and two files with one own name (Regular and Bold, both "Raleway") would collide.
4. **The public page's drawing** when it has text from a text layer. The drawing is the approved SVG in an `<object>`, so the text shows in another font, while the card on Explore (a PNG) shows the right one. That's already true for a Google Fonts family, which isn't in the SVG either.
   - **(a)** The SVG, as today.
   - **(b)** The image captured at approval (the PNG the page already falls back to), for a drawing whose text uses a font file.
   - **(c)** The image for any drawing with text from a text layer, Google families included. *Recommended:* the wrong font on the page people share is worse than an image, and (b) would leave today's Google-font pages as they are.

   With (b) or (c), the drawing can't be zoomed into as the live viewer allows, and on a large screen it can look soft. Approval would record whether the drawing has such text; for pages approved before, the approved SVG says (a `<text>` element).
5. **The copy's message** (mockup 3b), a toast: `Opened as your own workspace`, `Font files stay with their owner, so this one wasn't copied:`, then the files. *Recommended: as shown.*

And your approval of the docs drafts.

**The drafts follow every recommended answer,** so "all recommended" approves them as they stand. Another answer changes these lines:
- **Question 2 (b):** workspace-files.md's "Renaming or moving a font file" bullet, the Renaming section's hint and its paragraph on font files, and A workspace from a project's name-fixing line.
- **Question 3 (a) or (c):** the paragraph "Naming a font file by the font's own name" in path-blocks.md, `font-name` in debug.md's list, and the end of workspace-files.md's file-name bullet.
- **Question 4 (a) or (b):** publishing.md's "The drawing" line, and two lines in workspace-files.md: with (a) the public page goes back among the SVGs; with (b) the image is for font files only.

## Your answers, 2026-11-30

1. **The font view and its icon:** "I think that this is fine, but were going to update the font-picker (opened with 'Aa') to be augmented with the list of fonts that are already included in the project?" The picker wasn't in the drafts. It's proposed in note 104 with a mockup: the picker lists the workspace's font files above the Google families.
2. **(a)** "Agreed": a rename rewrites the `font-family` names written out.
3. **(b)** "Agreed that a warning would be useful here": the `font-name` warning.
4. **(d), yours:** "based on the font license, we might have to disable the ability to publish certain workspaces if they contain a restricted font. We can add this requirement to the backlog for the time being, and perhaps integrate the restriction on our work to move publishing over to discrete snapshots." Read as replacing (a)–(c): the public page's drawing stays the SVG, as today, and the docs say so. The restriction is on the backlog ("Publishing a workspace with a restricted font"), beside "Publish from a snapshot".
5. "agreed": the copy's message and the new wordings.
6. **The docs drafts:** "approved". Committed with answer 4's lines back to today's behaviour (the "Question 4 (a)" lines above).
7. **The PNG export bug:** "If it is a small fix, then let's address it as part of this work." It's an early step of the build plan (note 104).

## New wordings, for your approval

Each is in the docs drafts or the mockups:
- **A missing font file, in the playground:** `@font file "./fonts/Raleway-Bold.ttf" was not found (looked for fonts/Raleway-Bold.ttf). Add the font file with Upload files…, or drag it onto the tree.` The CLI's words, with the workspace path in place of the computer's, then where to add it.
- **Upload refusals**, the CLI's words with the file's name in front:
  - `Raleway-Heavy.ttf is damaged or incomplete: its tables run past the end of the file.`
  - `Menlo.ttc is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.`
  - `notes.ttf is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.`
  - `NotoSansSC-Regular.otf: 23.4 MB, more than the 20 MB a font file can be in a workspace.`
- **Another kind of file:** `profile.txt: a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv) and font files (.ttf, .otf, .woff and .woff2).`
- **The rename hint:** `Updates the @font lines and font-family names in 2 files` (question 2).
- **The `font-name` warning** (question 3), above.
- **The font view's words** (mockup 1a).
- **View source's note:** `Font files stay with the workspace's owner: many fonts' licenses allow using them, but not handing them out. Open as new workspace leaves this file out, and its programs stop at their @font line until you add your own copy at the same path.`
- **The copy's message** (question 5).

## New rules inside the drafts (each can go the other way)

Approving the docs approves these too:
- **PNG export embeds every font the preview uses,** Google families included. A PNG of a text layer in a Google font used to show a fallback font; it shows the right one now. The same goes for thumbnails and cards, the next time each is made.
- **A `.ttc` file is refused with the CLI's collection message,** not the generic list of what a workspace holds.
- **Completion inside `@font "…"` offers only font files,** in all three editors.
- **The font view's `@font` line** is written from the program the preview shows.

## Found along the way

- **Today, a PNG export or a thumbnail shows a text layer's text in a fallback font, even in a Google font,** and docs/exporting.md says PNG export "rasterizes exactly what the preview shows". Checked in a browser: `verify/fonts/svg-img-font-probe.ts`, picture `verify/fonts/svg-img-font-probe.png`.
  - The page's own fonts don't reach an SVG drawn through an `<img>`: the text falls back to a serif.
  - The same SVG with the font embedded as `@font-face` data shows Raleway.

  PNG export, thumbnails and cards all draw through an `<img>` (`export-modal.ts` `_rasterizeSvg`, `thumbnail-service.ts:286–302`), and PNG export embeds only the legend's fonts (`utils/export-fonts.ts:6–7`). Answer 1(c) fixes it for every font. It could also be fixed on its own, before this phase, for Google families.
- **"Fonts stay with their owner" must be enforced by the API, not only the page.** `/approval-source/:id/file/:sha256` is public and serves any file the approval names. So that route must refuse a font's hash, and `source.json` must name a font without a way to fetch it. That's build-plan work, and the docs line is worded as what the API will do.
- **docs/security.md says the static blog renders compiled SVG "inside a sandboxed iframe",** but the static blog pages have no iframe or CSP. The claim predates this work; not changed here.

## Next

After your answers and approval:
1. The docs drafts are committed, with any changes your answers make.
2. A build plan (note 104), with these gates:
   - the per-compile cost of a 20 MB font;
   - uploading one through a 128 MB Worker;
   - the API first, with the empty-text trap and the font route.
