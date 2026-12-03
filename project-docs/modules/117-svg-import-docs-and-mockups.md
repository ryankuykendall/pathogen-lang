# SVG import: the docs draft and mockups v1

2026-12-03. After your answers on note 116. For your review: a docs page, the lines other pages gain, five mockups, and four questions.

## What's here

| What | Where |
|---|---|
| The docs page, drafted | `svg-import-drafts/svg-import.md`. It moves to `docs/svg-import.md`, registered in `DOC_FILES`, once approved. Its five examples parse today |
| The mockups | `mockups-svg-v1/` (`shoot.ts` and ten screenshots, light and dark). Gallery page: `svg-import-mockups-v1` in the BBWP gallery (`website/bbwp/`) |
| Its content review | `reviews/svg-import-docs-review.md`, with what was taken |

Nothing is built, and no published page has changed.

## What your answers changed in the draft

- **Answer 3 (c), nothing at the import:** the page has no log line. "What isn't read" is a table of what you get for each thing, and a group's `toPathBlock()` skips what has no outline without a message.
- **Answer 4, read-only:** the SVG view shows the file's text below the picture, and it can't be edited. An `.svg` file comes into a workspace by an upload or with a project; "New data file…" doesn't offer one.
- **Answer 1 (b):** a "Paint" section. `el.style` always has `fill` and `stroke`: a shape that sets neither is filled black with no stroke in SVG, and a layer given the style should look as the file does.

## The lines other pages gain

Drafted here, to go into the pages with the docs page's approval.

**docs/workspace-files.md, a new section "SVG files":**

> A workspace holds SVG files (`.svg`) made in another tool, for a program to [import](#svg-import-svg-import).
>
> - **Add one** with Upload files…, Upload folder…, a drop on the tree, or a project made into a workspace. It's checked as it comes in: a file that isn't SVG is left out, and the message says why: `notes.svg isn't an SVG file: its first element is <html>, not <svg>.`
> - **Opening one shows the file,** read-only: a picture of it, its size and its shapes, the import line to copy, and each id and class as a selector to copy. Below that is the file's text. To change the file, change it in the tool that made it and upload it again: Replace keeps its imports working.
> - **It can't be made or edited in the workspace.** New data file… doesn't offer one.
> - **Renaming or moving one** updates the imports that name it, as for a data file.
> - **It travels with the workspace** everywhere a data file does: Download workspace, Copy Workspace, snapshots, and a public page's View source and Open as new workspace.
> - **Limits:** 5 MB each, within the workspace's 50 MB and 20 files.

Also in that page: `.svg` in the tree's kinds, the upload refusal's list, Limits, and the header comment.

**docs/data-import.md:** "File types" gains a line pointing to SVG Import, and the "can't import" message gains `SVG files (.svg)`.

**docs/modules.md:** the same message.

**docs/security.md, "Compile-side inputs":** an imported SVG file is read by Pathogen's own reader. Scripts, event attributes and links out are dropped as it's read. Only numbers (a shape's outline) and text (an attribute, a style value) come out, and each style value passes the allow-list. Nothing from the file is written into the output as markup.

**docs/cli.md, "Data files":** the 50 MB limit covers SVG files.

## Decided in the draft (say if any is wrong)

- **`el.classes`** is an array of strings, and `el.id` is `null` without one.
- **`plate.width` and `plate.height`** are the strings as written (`"210mm"`), `null` without one. Nothing converts them.
- **An `<svg>` nested inside the `<svg>`** isn't read in this phase. Exports don't nest them.
- **The picture in the SVG view** sits on a light checked ground in both themes.
- **The upload's size message** says "an SVG file": `map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.`

## Questions for you

1. **The SVG view (mockup 1a) and the curve icon,** as shown. *Recommended.*
2. **A fill or stroke that's a gradient or a pattern,** in `el.style`. The gradient itself isn't read.
   - **(a) It reads as `none`.** A shape filled only by a gradient then draws nothing until the program gives it a fill, and the docs say so. (My first draft left the property out. The review caught that a left-out stroke would become the layer's black.)
   - **(b) An error** when the style is read, naming the element.

   *Recommended: (a).* It follows your answer 3: nothing is said until a program touches what isn't read, and the rest of the style is still wanted.
3. **Other tools' own attributes.** Note 116 proposed skipping them. But Inkscape keeps a layer's name only in `inkscape:label`, and Illustrator keeps names with spaces in `data-name`.
   - **(a) Readable and selectable:** `g[inkscape:label="Cuts"]`, `getAttribute("inkscape:label")`. They're text, checked like any other. Other tools' own elements stay skipped.
   - **(b) Dropped.** An Inkscape layer is then found only by giving it an id in the tool.

   *Recommended: (a).*
4. **The new wordings,** as shown in mockups 2b, 2c and 3a, and in the draft's Errors table. *Recommended.*
5. **A stroke's width inside a scaled group** (from the content review). The file draws a `stroke-width` of 1 inside a group scaled by 2 as 2 wide.
   - **(a) `el.style` gives 2,** the width as drawn, since `toPathBlock()` gives the shape as drawn.
   - **(b) It gives 1,** as written.

   *Recommended: (a).* Inkscape scales groups often, and (b) would draw thin lines on large shapes. A group scaled unevenly (2 by 1) has no single width; it would take the mean, and the docs would say so.

## Answered 2026-12-03

1. **The SVG view and the icon:** "Agreed".
2. **A gradient in `el.style`: a question back.** "Do we want this to be .style or .computedStyleBlock? Or perhaps some other intermediary structured style object that can be inspected by the user in order to understand the incompatibility of the SVG's gradient definition with pathogen-lang...It's also not out of the realm of possibility that we could regenerate the native SVG gradient into a pathogen-lang compatible interface/bridge. But we would put that on the backlog."
3. **Other tools' attributes: (a),** readable and selectable. "Let's go with a."
4. **The wordings:** "Agreed."
5. **A stroke's width inside a scaled group: (a), with a question.** "A. Hmmm...is this a place where we might have to provide an opportunity to include transform options where the user can choose between the two to produce the preferred styling?"

**Found while answering 2:** every layer already has `.styles`, plural, a style value (`pathogen-api.ts:1237` and after). So the Element's member should be `styles`, not `style`. Proposed for 2 and 5 together, awaiting your answer:
- **`el.styles`:** the style ready to give a layer, as drawn. A gradient reads as `none`; a stroke's width is scaled with its group.
- **`el.computedStyles`:** an object of the same properties as the file resolves them, as text, nothing converted: `{ fill: "url(#fade)", stroke: "none", "stroke-width": "1" }`. It shows what `styles` couldn't carry (the gradient's reference, which `querySelector("#fade")` then finds, stops and all) and the width as written.
- **The backlog:** turning a file's `<linearGradient>` or `<radialGradient>` into a Pathogen gradient.

**Your answer, 2026-12-03:** "Agreed on el.styles plus el.computedStyles; go ahead with 1". So:
- The docs page is `docs/svg-import.md`, registered in `DOC_FILES`, with a "Paint" section in two parts: "As a style" (`el.styles`) and "What the file says" (`el.computedStyles`). The draft in `svg-import-drafts/` stays as the first review read it, with `el.style`.
- The lines above are in workspace-files.md, data-import.md, modules.md, security.md, cli.md and path-blocks.md.
- Two backlog entries: "An SVG file's gradient as a Pathogen gradient", and "An option for how an SVG shape's stroke width is read" (held until someone needs more than the two members).
- The build plan is note 118, which also lists what the docs page decided beyond your answers.

## The content review

`reviews/svg-import-docs-review.md`: six findings, three of them must-fixes, all taken.
- **Attributes:** the draft used `inkscape:label` and `data-name`, which note 116 said are skipped. That is question 3.
- **Paint contradicted itself:** now `fill`, `stroke` and `stroke-width` are always there with SVG's defaults, and a gradient reads as `none`.
- **The placement trap is wider than `boundingBox()`:** `centerPoint()`, `scale` and `rotate` all work from the file's (0, 0). The page now says so, and how to turn a shape about itself. docs/path-blocks.md's "Where the path came from" table gains a row for an imported shape.
- **Shapes the file doesn't draw** (inside `<defs>`, a clip path, a hidden layer) are found by a selector but left out of a group's `toPathBlock()`.

The review confirmed the draft's uses of `drawTo`, `translateCenterPointTo` and `define PathLayer('mark') mark.style;` against the published pages.

## After your answers

1. The docs page and the lines above go into `docs/`, committed ahead of the build, as the font docs were.
2. **A build plan,** note 118, with its steps and gates:
   - real exports from Inkscape, Illustrator and Figma, each compared with the tool's own picture;
   - the matrix transform of arcs;
   - our own XML reader, and the hardened path-data reader;
   - the SVG view (its storybook entry first);
   - three-surface parity.
