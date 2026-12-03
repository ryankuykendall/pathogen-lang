# SVG import's docs draft: content review

2026-12-03. The content-reviewer agent (four personas), read-only, on `svg-import-drafts/svg-import.md`, against note 116, docs/data-import.md, docs/path-blocks.md and docs/layers.md.

**Checked and sound:**
- `define PathLayer('mark') mark.style;` is a documented form (layers.md, "Layer Definitions with Style Expressions").
- `drawTo(0, 0)` on a block that starts with a move puts the block's own (0, 0) at (0, 0) (path-blocks.md, "drawTo anchor contract"). All four rows of the placement table hold.
- `translateCenterPointTo` measures the shape without its leading move.
- An unstyled layer draws `fill: none; stroke: #000; stroke-width: 2`, so the opening example shows its lines.

| # | Finding | Done |
|---|---|---|
| 1 | **Must fix.** The draft reads and selects `inkscape:label` and `data-name`, which note 116 said are skipped. And `[inkscape:label=…]` isn't valid CSS, though the page says selectors are "as in CSS" | **Taken as drafted, pending your answer** (note 117, question 3): the `getAttribute` row says what's kept and what reads as `null`, and a line says a colon is taken as written where a browser needs `inkscape\:label` |
| 2 | **Must fix.** Paint contradicted itself: "`fill` and `stroke` are always there", then a gradient "is left out". Left out, a gradient *stroke* would become the layer's black. And `stroke-width` wasn't filled in: a stroked shape would draw at the layer's 2, not SVG's 1 | **Taken:** a gradient or pattern reads as `none`; `fill`, `stroke` and `stroke-width` are always there, with SVG's defaults. Note 117's question 2 now offers `none` against an error. **New question 5:** a stroke's width inside a scaled group |
| 3 | **Must fix.** "As a glyph's does" explains with something the reader doesn't know; "the pen" isn't explained; and the trap is wider than `boundingBox()`: `centerPoint()` reaches back too, and `scale` and `rotate` turn about the file's (0, 0) | **Taken:** "The PathBlock remembers where the shape sat in the file…"; the table's last row is `translateStartPointTo(20, 20)`; a paragraph on measuring and turning, with how to turn a shape about itself. docs/path-blocks.md's "Where the path came from" table gains a row for an imported shape (added to note 117's list) |
| 4 | Shapes inside `<defs>`, `<clipPath>`, `<mask>`, `<pattern>`, `<symbol>` and hidden layers weren't covered: a clip path's rectangle would be drawn as a shape. "Exports write plain numbers" isn't checked, and Illustrator writes `stroke-width:2px` | **Taken:** they're found by a selector, and left out of a group's or the document's `toPathBlock()`. `px` reads as a plain number, in geometry and in paint |
| 5 | Rules from note 116 the draft left out: `<use>` of a `<symbol>` with a `viewBox`; nesting over 100; the import name's rule | **Taken:** each has its line and its Errors row |
| 6 | `el.style` means the inline style in a browser; `offset(-3)` is inside only for a clockwise shape; the `<path>` row said "as written" though `S`/`T` change | **Taken:** all three |

Verdict: "not ready to move to docs/. Findings 1 and 2 need your decisions". Both are questions in note 117.

## The second review: the page in `docs/`, with `el.styles` and `el.computedStyles`

2026-12-03, after your answer "Agreed on el.styles plus el.computedStyles; go ahead with 1". The content-reviewer agent, read-only, on what changed: the Paint section of `docs/svg-import.md`, the "SVG files" section of docs/workspace-files.md, and the lines added to data-import.md, modules.md, security.md, cli.md and path-blocks.md.

**Checked and sound:** every anchor resolves; the two "can't import" messages match; the workspace page's tabs, uploads, limits and what-travels lines agree; `${paint['stroke-width']}` inside a style value fits layers.md; a Pathogen gradient's units default to the shape's box, as SVG's do.

| # | Finding | Done |
|---|---|---|
| 1 | **Must fix.** Both Paint examples read `#mark`, and the second shows its fill is a gradient, so the first draws it unfilled while saying "as the file shows it". `logo.svg` was never shown | **Taken:** the section shows `art/logo.svg`, with a solid `#mark` and a gradient-filled `#ring`; each example reads the right one |
| 2 | **Must fix.** Is a value checked? Three places said three things. security.md's opening still said the only files read are fonts | **Taken:** one sentence in each place: `el.styles` is checked as it's read; text from `getAttribute` or `el.computedStyles` is checked when it's put into a style. security.md's opening names imports |
| 3 | **Must fix.** "On a group around it" suggests a group's `opacity` is handed down, which SVG doesn't do | **Taken:** the list of what a group hands down leaves `opacity` out; `el.styles` multiplies a group's opacity in, and says overlapping shapes then show through each other; `computedStyles` gives the element's own |
| 4 | **Must fix.** Only the width was scaled: dashes would draw half as long. "The other stroke- properties" weren't listed. `vector-effect: non-scaling-stroke` | **Taken:** dash lengths scale with the width; the properties are listed; `non-scaling-stroke` keeps the width as written; `px` covers dash lengths |
| 5 | Rules both members need: an unset property; `paint.strokeWidth`; `currentColor`; which source wins; which `<style>` selectors are read | **Taken:** each has its line |
| 6 | A unit other than `px`: which member errors. Errors rows for it and for a value the checks refuse | **Taken:** two rows, with new wordings (note 118, question 1) |
| 7 | Compare with a browser's `getComputedStyle()`, not its `el.style` | **Taken** |
| 8 | Inkscape keeps a gradient's stops on a second gradient named by `href`; offsets can be `"50%"` | **Taken:** one line after the gradient example. `getAttribute` says a reference inside the file is kept |
| 9 | A group's `toPathBlock()` is one PathBlock in one style; a logo in several colours needs a layer per shape | **Taken,** with an example |
| 10 | workspace-files.md places not yet updated (Rename, Delete, Errors in other files, Copy Debug Info, the limits' last paragraph), cli.md's playground limits, "one an import couldn't read", and no encoding rule for the CLI | **Taken:** each place; the page says an SVG file is UTF-8 text, with the data file's message |
| 11 | The 50 MB row called an SVG file "a data file" | **Taken:** "the 50 MB an SVG file can be" |
| 12 | security.md doesn't say how the SVG view's picture is drawn | **Taken:** as an image, which runs no scripts and loads nothing from outside |
| 13 | Six nits | **Taken** |

After the fixes: `npm run build:docs` builds the page (its headings and anchors), and `tests/docs-examples.test.ts` parses its examples.
