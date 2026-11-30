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

## Found, not changed

- **docs/security.md says the static blog renders compiled SVG "inside a sandboxed iframe"**, but `website/blog-static/` pages have no iframe or CSP. The claim predates this draft. Recorded in note 103.

## Checked and fine (the reviewer's)

- The new anchors resolve: `#workspace-files-font-files`, `#exporting-exporting-your-work`, `#path-blocks-font-loading-by-environment`.
- security.md's CSP quote matches `playground/utils/preview-iframe.ts:17–23`.
- The wording of answers 3a, 4b and 5a matches note 102.
