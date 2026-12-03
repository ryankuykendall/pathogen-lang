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
