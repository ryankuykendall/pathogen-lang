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

## The third review: the changes from the real files

2026-12-04, after your answers on notes 119 and 121 ("all six as recommended"). The content-reviewer agent, read-only, on the changed passages only: lengths with units, a root with no `viewBox`, entities, `<switch>`, `<marker>`, and three corrections.

**Checked and sound:** the unit values (1in = 96, 1cm = 37.795, 1mm = 3.7795, 1pt = 1.3333, 1pc = 16; 210mm = 793.7; 0.75pt = 1); every anchor; no leftover line says only `px` is read or every entity is refused, on this page, workspace-files.md, security.md or cli.md.

| # | Finding | Done |
|---|---|---|
| 1 | **Must fix.** The units table invites a wrong reading. In the page's own `plate.svg`, 210mm wide with a `viewBox` 210 wide, one unit is a millimetre on paper; but `r="4mm"` reads as 15.1, as in a browser. "The file's size on paper doesn't scale them" didn't say that | **Taken:** "The file's `width` and `height` don't move or scale its shapes: they say how large the file shows." And under the table: "A unit is CSS's size, not the file's… `r="4mm"` reads as 15.1, not 4. A browser draws it that way too." |
| 2 | **Must fix.** The `plate.viewBox` row of the table still said only "the file's `viewBox`", against the new paragraph under it | **Taken:** the row says where the box comes from and when it's `null`; the paragraph says "Use `plate.boundingBox()`" |
| 3 | **Must fix.** The limit on what entities come to was only on the security page, and "no file can grow as it's read" overstated it: a limit of the file's own length still lets it read as twice its size | **Taken:** an Errors row for it; security.md says "can't read as much more than twice its size", and says what plain text is |
| 4 | Which call fails on `<rect width="100%">`: the shape's, or the whole group's? The six answers don't say | **Taken as written, and a question for you** (note 122): the group's and the document's `toPathBlock()` stop on it too, "so no shape goes missing without a word". A background `<rect width="100%">` is common in files made for the web |
| 5 | The `<switch>` row: "a reader that knows none of them" is unclear, since "reader" is also Pathogen's | **Taken:** rewritten around what a browser does, with what happens when no child is free of conditions |
| 6 | Say what such a length depends on, and use one phrase for it | **Taken:** "a length with no fixed size", with `50%` (of the box around it) and `2em` or `1ex` (of the font's size) |
| 7 | The two length messages name no file or line, so a `<rect>` with no id can't be found | **Taken:** `<rect id="outline"> at art/plate.svg line 4 has width="50%". …`, as the `<use>` row does |
| 8 | "Pathogen takes it as written": it takes `inkscape\:label` too | **Taken:** "either way" |
| 9 | "Entity" is never explained | **Taken:** the Errors row says what one is; workspace-files.md links to it |
| 10 | Animation: "where the file first draws it" is wrong for an animation that starts at once | **Taken:** "where its own attributes put it, as if there were no animation" |
| 11 | Smaller: "markers (arrowheads)"; `<foreignObject>` on the security page; "a close (`z`)" | **Taken** |
| 12 | A rounded `<rect>` as wide as its corners (a pill) has two sides of no length | **Taken in the code:** those sides are left out |

After the fixes: `npm run build:docs` builds the pages.

## The fourth review: two lines changed to what step 3 built

2026-12-04, with note 123. A change-scoped review (the four personas) of two lines of `docs/svg-import.md`:

| Change | Verdict |
|---|---|
| The example comment `// {x: 10, y: 10, width: 190, height: 100}` (was `{ x: 10, … }`) | Fine for all four. Across the docs, a comment showing `log` output has no inner spaces (objects.md, debug.md); `{ x, y, width, height }` in "The document" table describes a value's shape and doesn't conflict |
| The Errors row for a value a style can't hold now reads `<circle id="ring"> at art/logo.svg line … has fill: var(--brand), …` | Fine for all four: the same form, file and element as the row above it, and the table's opening sentence says each message names the file and the place |

| # | Finding | What was done |
|---|---|---|
| 1 | Both rows said `line 9`. In the page's own listing of `art/logo.svg`, `<circle id="ring">` is on line 10 (`#mark` is on line 9). The row above is older text, but it's factually wrong and a reader can count | **Taken:** both rows say `line 10` |

