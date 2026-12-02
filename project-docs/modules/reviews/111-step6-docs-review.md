# Content review: step 6's docs (note 111)

2026-12-02. A content-reviewer agent (website/guidelines/agentic-review.md, four personas) in two rounds, on:
- docs/cli.md "Output as PNG": the new paragraph on fonts (6b);
- docs/security.md "Quoted strings": what the check takes (your answer (b) to note 110's question);
- docs/projects.md: the `@font` messages table's new row (6a), second round only.

## Round 1

| # | Finding | Done |
|---|---|---|
| 1 | **Blocking (security.md):** "refused anywhere in it" was false for `var()`. With a CSSVar's bare name inside a CSS function, the compiler lists its own `var()`. A value taken whole as one quoted string never reaches the per-token check, so a hand-typed `var()` rode beside it. The reviewer traced it in the code without running anything | **Confirmed by probe** (tmp/fonts/probe-6d-var.ts): `font-family: 'a' drop-shadow(2px 2px 4px v) var(--host) 'b';` compiled with `var(--host)` in the SVG, against the page's own lines on `var()`. **Fixed in the code:** with the compiler's own `var()` strings listed, any other `var()` anywhere in the value is refused (sanitize.ts `rejectForbiddenTokens`). tests/layers.test.ts pins both properties and the compiler's own `var()` still passing |
| 2 | **security.md:** readers will confuse Pathogen's quotes with CSS quotes (the example `"Inter, sans-serif"` is checked as a list); "angle brackets" isn't among the forms the page lists; "its quotes escaped" is loose | **Taken as proposed** |
| 3 | **cli.md:** the fallback sentence leaves out the next name in the list; `fonts/` and `PATHOGEN_FONT_DIRS` aren't seen by Chrome; "as the playground's PNG export sets it" promises too much | **Taken as proposed,** with a link to PNG export |
| 4 | **cli.md:** the SVG written beside the PNG doesn't carry the fonts | **Taken:** "Only the PNG carries the fonts: the SVG from `--output-svg-file` only names them." (The SVG generator embeds nothing; checked.) |

## Round 2

| # | Finding | Done |
|---|---|---|
| 1 | **projects.md row:** "damaged" overlaps the row above, and a table of a version the reader doesn't know can be a sound, newer font | **Taken:** the Situation reads "A table in the font can't be read (CLI and VS Code)". The message becomes `@font file "./fonts/a.ttf" can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.` (`FONT_TABLES_UNREADABLE`, for your approval) |
| 2 | **security.md:** the example appeared twice in a row | **Taken:** the "Example:" sentence is dropped |
| 3 | **cli.md:** "is looked up as Chrome looks it up" says the same thing twice, and "still only names them" points to an older behaviour the reader never saw. Optionally, move the paragraph after the `--render-gpu` one | **All taken** |
