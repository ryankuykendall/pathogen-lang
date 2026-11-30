# Content review: font files in a workspace, docs draft v1

2026-11-30. The four-persona review (`website/guidelines/agentic-review.md`) of the docs drafted from note 102's answers: docs/workspace-files.md ("Font files" and lines across the page), docs/path-blocks.md (`@font`), docs/projects.md, docs/security.md, docs/exporting.md, docs/publishing.md and docs/fonts.md. The diff reviewed is `tmp/fonts/docs-draft-v1.diff` (not kept). Change scope: new writing.

## Findings and what was done

| # | Finding | Severity | Done |
|---|---|---|---|
| 1 | Writing the font's own name (`font-family: Raleway`) fails silently: the playground and VS Code previews load a curated family named only in a style, so the text looks right but isn't the file | must-fix | The bullet says what that mistake does, and fonts.md says to name the file. The font view says it too (mockup 1a). Whether to warn about it is note 103's question 3 |
| 2 | A rename changes the family, so `font-family: Raleway-Bold` stops matching. The same goes for a project import's name fixing. Does the rewrite reach a path held in a `const`? | must-fix (design) | Drafted as note 103's recommended answer to question 2: a rename rewrites the `font-family` names written out, and the import's name fixing does the same. A path held in a top-level `const` is rewritten in the `const` (build plan) |
| 3 | exporting.md's older lines 5 ("a self-contained vector file") and 9 ("exactly what downloads") are now false | must-fix | Both rewritten |
| 4 | "on nobody's computer" is false; the two pages word the SVG limitation differently | must-fix | One neutral sentence on both pages, leading with what to use instead (PNG, PDF, or text as paths) |
| 5 | Thumbnails and cards stated as fact while answer 1(c) said "to check" | must-fix unless the build plan commits | Checked: thumbnails, snapshot cards and the approval card rasterize through an `<img>` (`playground/services/thumbnail-service.ts:286–302`), which takes embedded fonts, as PNG export's legend does. The build plan commits to it |
| 6 | Open as new workspace understates the cost | should-fix | Both pages say the copy's programs stop at their `@font` line until the font is added at the same path |
| 7 | publishing.md's "The drawing is the main's" needs the font caveat; consider the PNG for such drawings | should-fix | Caveat added. The PNG is note 103's question 4 |
| 8 | The Font files example draws nothing | should-fix | It now sets a title with a text layer, compiled with the CLI |
| 9 | The SVG limitation is buried; Copy SVG missing | should-fix | Moved up beside the file-name bullet; Copy SVG added |
| 10 | "complete" over-states: a `.woff2` saved from a web page may be a slice | should-fix | "read whole, as you added it" |
| 11 | Nits: Rename's extension line; the rename message mentions imports only; "the playground loads slices"; the family-name table's Playground row; Upload folder…; "can't be made…"; "there" | nit | All taken |
| 12 | Terms: one phrase for a workspace font file and for the font's own name; "licences" | nit | "a font file in the workspace" and "the font's own name" throughout; "licenses", as the docs spell it |

## The follow-up review

After the first review, the drafts took on the recommended answers to note 103's questions 3 and 4 (the `font-name` warning; the public page's image). The same reviewer read only those lines, and re-checked findings 1–12 ("fixed as read").

| # | Finding | Severity | Done |
|---|---|---|---|
| 1 | The warning can fire on a deliberate choice: a program that also loads `@font "Raleway";` means `font-family: Raleway` | should-fix | No warning when an `@font` loads that family by name |
| 2 | Several weights from files: someone expects `font-weight` to pick the file | should-fix | Each font file is its own family, and `font-weight` doesn't switch between them; the warning names the file nearest the style's weight |
| 3 | "Raleway from Google Fonts instead" is too specific (only curated families, only the previews) | should-fix | "can show a font of that name from Google Fonts" |
| 4 | "Naming a font file" links to a heading that doesn't exist | should-fix | The links say "Font Loading by Environment", the heading they reach |
| 5 | The image rule leaves Google fonts out, whose text also falls back in the public page's SVG | should-fix (open question) | Question 4 gains (c), the image for any text-layer text, now recommended and drafted |
| 6 | Say what the image gives up | should-fix | publishing.md: it can't be zoomed into, and can look soft on a large screen |
| 7 | Two subjects in one sentence (the Make public line) | nit | Split |
| 8 | Which line gets the warning | nit | "at the style's line" |

## The pickers' line

The bullet "The font pickers, …" (note 104, from the user's question on note 103's answer 1), with mockups v2.

| # | Finding | Severity | Done |
|---|---|---|---|
| 1 | "each name set in its own font" means reading every font file, up to 20 MB, to open the list | should-fix | Dropped: the names are in the page's font, in the bullet and the mockups |
| 2 | "adds the file's `@font` line to the file when it has none" is ambiguous; say where it goes, and write `font-weight` to match | should-fix | "When no line loads the font yet, it also adds `@font "./fonts/Raleway-Bold.ttf" 700;` to the program, after its imports"; the picker writes `font-weight` too |
| 3 | Which weight, and which form of path | should-fix | "the weight the font file gives itself"; the path "from the file the line is in (`../fonts/…` from a folder)" |
| 4 | The `@font` picker offers generic families, which are errors after `@font` | should-fix (older) | Note 104, decision 11: that picker stops offering them; the mockup shows it |
| 5 | The paths written two ways | nit | `./fonts/…` in both mockups |
| 6 | The text layer's popup has a large grey area and a stray box | nit | Today's popup, unchanged; said in the gallery's caption |

## Found, not changed

- **docs/security.md says the static blog renders compiled SVG "inside a sandboxed iframe"**, but `website/blog-static/` pages have no iframe or CSP. The claim predates this draft. Recorded in note 103.

## Checked and fine (the reviewer's)

- The new anchors resolve: `#workspace-files-font-files`, `#exporting-exporting-your-work`, `#path-blocks-font-loading-by-environment`.
- security.md's CSP quote matches `playground/utils/preview-iframe.ts:17–23`.
- The wording of answers 3a, 4b and 5a matches note 102.
