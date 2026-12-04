# SVG import: the build plan

2026-12-03. After your answer on note 117: "Agreed on el.styles plus el.computedStyles; go ahead with 1". The docs are in `docs/` and registered. This note records what the docs page decided beyond your answers, splits the build into steps, sets the gates, and asks four questions. Nothing is built.

## Before and after

| | Today | When the build is done |
|---|---|---|
| `import plate from "./art/plate.svg";` | An error: `…isn't a file Pathogen can import.` | The name holds the SVG document, in the CLI, VS Code and a saved workspace |
| A shape from Inkscape | Its `d` text pasted by hand; a rect, a circle or a group's transform retyped | `plate.querySelector("#outline").toPathBlock()`, placed where the file has it |
| A shape's colours | Retyped | `el.styles` for a layer; `el.computedStyles` to read what the file says |
| An `.svg` file dropped on a workspace | Left out | Held, checked as it comes in, opened in a read-only SVG view |
| Typing inside `querySelector("…")` | Nothing | The file's ids and classes; a selector that matches nothing is underlined |
| A PathBlock under a `matrix(…)` or a skew | Can't be done: `scale`, `rotate` and `mirror` only | Done inside the importer (not a new PathBlock method in this phase) |

## What the docs page decided beyond your answers

Each is in `docs/svg-import.md` as written. Say if any is wrong: question 1.

1. **`el.computedStyles` is a plain object of strings,** with the same properties as `el.styles`. `fill`, `stroke` and `stroke-width` are always there (`"black"`, `"none"`, `"1"` when the file sets none).
2. **On a gradient's `<stop>`, `computedStyles` also holds `stop-color` and `stop-opacity`.** Illustrator and Inkscape keep a stop's colour in `style="…"`, where `getAttribute("stop-color")` finds nothing. Without this, reading a gradient by hand fails on most real files.
3. **A stroke's width in a group scaled unevenly** (2 across, 1 down) reads as the square root of the two multiplied, about 1.41. Note 117 said "the mean" (1.5). The square root keeps the stroke's area, and it's what a matrix with a turn in it gives too, so there's one rule for every transform.
4. **A group's `opacity`** multiplies into `el.styles`, since that's nearest to how the file draws the shape. The page says where it differs: shapes that overlap inside the group show through each other. `el.computedStyles.opacity` is the element's own, as written.
5. **A `<use>` is matched as itself.** A selector finds the `<use>`, and its `toPathBlock()` gives the shape it points to. A selector doesn't find a second copy of that shape "inside" the `<use>`.
6. **The file's `<style>` rules are read with the selectors `querySelector` reads.** A rule with any other selector (`:hover`, `@media`) is skipped without a message, as your answer 3 on note 116 has it. Order and weight follow CSS: an attribute, then a `<style>` rule, then `style="…"`; `!important` is honoured.
7. **Other tools' own elements** (`<sodipodi:namedview>`) are dropped; their attributes on SVG's elements are kept (your answer 3a).

From the second content review (`reviews/svg-import-docs-review.md`, 13 findings, all taken):

8. **A dash pattern scales with the stroke's width** in `el.styles`, or dashes would draw half as long as the file's. `vector-effect: non-scaling-stroke` keeps the width as written.
9. **`currentColor`** reads in `el.styles` as the file's `color` for that element, or black. `el.computedStyles` gives `"currentColor"`.
10. **A property the file doesn't set,** beyond `fill`, `stroke` and `stroke-width`, is left out of `el.styles` and reads as `null` in `el.computedStyles`.
11. **Two errors when `el.styles` is read,** with new wordings for your approval:
    - a length in a unit other than `px`: `<circle id="ring"> has stroke-width: 0.5mm. A style reads plain numbers here, in the file's own units. el.computedStyles has it as written.`
    - a value the style checks refuse: `<circle id="ring"> has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.`
12. **An SVG file is UTF-8 text,** with a data file's message when it isn't.
13. **The size message** says "an SVG file": `…more than the 50 MB an SVG file can be.`
14. **A reference inside the file** (`href="#fade2"`) is readable with `getAttribute`; a link out of the file reads as `null`.

## Decisions made before the first test

1. **What can be pushed, and when.** The docs describe what isn't built, and a push publishes them. So:
   - **5e864194 is the last commit that can go out alone** (note 115's push record, notes 116 and 117, the mockups). It has no published page in it.
   - **The docs commit and everything after it wait for the whole build,** then go as two pushes minutes apart, API first, as fonts did.
2. **An SVG file is a kind of its own, `svg`,** beside `pathogen`, `data` and `font` (`FileKind`, `src/workspace/files.ts:16`). Its limit is a data file's 5 MB, and it's stored and carried as text, as a data file is. It's a kind of its own because it's read-only, has its own view and icon, isn't offered by "New data file…", and its messages say "an SVG file".
   - As with fonts (note 104, decision 2), the API learns the kind before the playground can hold it, and the playground keeps refusing `.svg` by a rule of its own until the step that turns it on.
3. **One reader, in `src/svg-file/`,** with no DOM and no dependency: the XML reader, the tree, the selector reader and matcher, the paint cascade, the shapes and the transforms. The CLI, the compile worker, the language server and the API's bundle (if it needs the check) all use it.
4. **The reader drops as it reads.** `<script>`, `<foreignObject>`, event attributes, links out of the file and other tools' elements never reach the tree, so no later code can hand them on. A DOCTYPE that declares entities is refused, which rules out entity expansion.
5. **A file is read once per content.** The compile worker keeps a read document by the file's hash, as it keeps fonts (note 104, decision 5), so typing in a program that imports a 5 MB file doesn't read it again. The CLI reads it once per compile.
6. **The page never reads an SVG file.** The SVG view's size, shape count, ids and classes come from the worker, as a font's details do. The picture is an `<img>` of the file's bytes, which runs no script and loads nothing from outside.
7. **The editors get a summary, not the tree.** Completion, hover and the no-match underline need a file's ids, classes, `viewBox` and counts. The host hands language services that summary per imported file, as it hands a CSV's columns.
8. **Transforms are applied to commands, exactly.** Lines and curves take the matrix point by point. An arc under a matrix is still an arc of an ellipse: its new radii and turn come from the matrix, and its sweep flips when the matrix mirrors. No arc is turned into curves.
9. **Path data from a file goes through a strict reader.** `parsePathDataExpanded` (`src/evaluator/path-data.ts:395`) skips junk and doesn't count a command's numbers; its own comment says to revisit it before reading untrusted text. The strict form gives the docs' error (`…stops making sense at character 41 ("L 10"): L needs 2 numbers.`). The export passes keep today's lenient behaviour unless tests show the strict one is safe for them.
10. **No new built-in names.** The document and the element are values with members, declared as `@type` interfaces in `src/pathogen-api.ts`. The collision check runs all the same, for the record.
11. **`toPathBlock()` keeps the frame as a glyph does** (`fromCommandsKeepingFrame`, `src/evaluator/index.ts:1900`), which is what docs/path-blocks.md's new table row says.

## The steps

Each step is its own commits; each commit's tree passes the suite alone, with lint and the playground typecheck. No grammar change, so the semantics audit is expected to find 0 changed. A code review per step.

| Step | What | Done when |
|---|---|---|
| 0 | **Real files.** A set of exports from Inkscape, Illustrator and Figma (question 2), each with the tool's own picture of it, kept in `tests/fixtures/svg-import/`. A short record of what each tool writes: where paint is kept, how layers are named, which transforms appear | The set exists, and the record corrects note 116's "from what I know of the tools, not measured" |
| 1 | **Geometry:** a matrix applied to PathBlock commands (decision 8); the seven shapes as commands, `rect` with `rx` and `ry` as arcs; the strict path-data reader (decision 9) | Tests: each arc under each kind of matrix agrees with points sampled from the original, to 1e-6; the strict reader's messages; the export passes unchanged |
| 2 | **The reader** (decisions 3 and 4): XML with line and column; the tree; what's dropped; the nesting limit; the selector reader and matcher; `<use>`; the paint cascade (`styles` and `computedStyles`) | Tests for every row of the docs' Errors table and "What isn't read"; the hostile-file gate; step 0's files read without an error |
| 3 | **The language:** the document and element values and their members; the `svg` format in the import path (`DataFormat`, `load-modules.ts`, the messages' lists); fixed once loaded; the CLI; `pathogen-api.ts` and `generate:completions` | The docs page's examples run word for word in the CLI; step 0's files drawn by the CLI match the tools' pictures (the real-files gate) |
| 4 | **The editors' engine** (decision 7): completion inside `querySelector("…")` and inside the import's quotes; the hover; the no-match underline with its nearest id | Tests in language services; the CLI and the language server read the same summary |
| 5 | **The API and the carriers:** the `svg` kind and its limit; uploads and a project's import check a file with the reader; Download workspace, copies, snapshots, the review screen, View source and Open as new workspace carry it as text. The playground still refuses `.svg` (decision 2) | API tests; the carriers' round trip on the dev stack, each copy compared by hash |
| 6 | **The playground:** the compile worker reads SVG files and keeps them by hash (decision 5); the icon; the SVG view, its storybook entry first, with its details from the worker (decision 6); read-only; the upload's messages; Replace redraws. Its last commit turns `.svg` on | The screens beside mockups v1, both themes, on a gallery page; the typing and SVG-view gates |
| 7 | **VS Code:** `DATA_EXTENSIONS` and the watcher's glob (`packages/vscode-pathogen/src/data-files.ts:7, 40`); completion, hover and the underline through the server; the preview; the `.vsix` rebuilt | A check against the built extension, as fonts' step 6 |
| 8 | **Three surfaces:** one project with step 0's files through the CLI, VS Code and the playground; Download workspace, then the CLI | The same drawing path by path, and the same messages |
| 9 | **The CHANGELOG,** for your approval, **and the push:** API first, minutes apart | Your go-ahead |

## Gates

- **Real files:** every file in step 0's set, drawn by Pathogen with `plate.toPathBlock()` and with each element's `styles`, laid over the tool's own picture. A difference is a bug or a line in "What isn't read".
- **Arcs under a matrix:** agreement with sampled points to 1e-6, for translate, turn, even and uneven scale, skew, a mirror, and products of them.
- **Hostile files:** none of these hangs the reader, grows memory past a small multiple of the file, or throws anything but the reader's own error: nesting 10,000 deep; a DOCTYPE with nested entities; a 5 MB attribute; a 5 MB `d`; a `<use>` that points at itself through others; a `<style>` of 100,000 rules. Plus a run of randomly damaged copies of step 0's files.
- **Nothing passes through:** for a file with `<script>`, `onload`, `href="javascript:…"`, `<foreignObject>` and a `style` with `url(http://…)`, the compiled SVG of a program that uses every member holds none of it. The existing browser audit (`npm run security:browser-audit`) gains the case.
- **Reading a 5 MB file:** the time in the worker, recorded; and no long task over 100 ms on the page.
- **Typing** in a program that imports a 5 MB SVG file: no long task over 100 ms (decision 5).
- **Opening a 5 MB file's SVG view:** no long task over 100 ms (decision 6).
- **Three-surface parity,** as step 8.

## Questions for you

1. **The docs,** now in `docs/`: the page, the lines in six others, and the fourteen decisions listed above. Their second content review is in `reviews/svg-import-docs-review.md`.
2. **The real files for step 0.** I can't run Inkscape, Illustrator or Figma.
   - **(a) You export a few from each tool you have** into `tests/fixtures/svg-import/` (or anywhere; I'll move them): a plain drawing, one with layers and transformed groups, one with text and a gradient. With each, a PNG from the same tool. *Recommended,* for at least one tool: it's the only way the gate tests what real tools write.
   - **(b) I gather public files** made in each tool (the tool names itself in a comment or an attribute), and check their licences before keeping any. No picture from the tool; a browser's rendering stands in.
   - **(c) Both:** (b) to start, yours when you have them.
3. **A kind of its own, `svg`** (decision 2), not one more data file. *Recommended.*
4. **This plan.**

## Answered 2026-12-03

1. **The docs:** "Approved".
2. **The real files:** "Gather public files" (b).
3. **A kind of its own:** "What is the question here?" Asked again in plainer words; it isn't needed before step 5.
4. **The plan:** "The plan looks fine".

And: "Let's hold off on pushing until we get the full feature completed." So nothing is pushed, 5e864194 and earlier included, until step 9.

## Next

Step 0, then step 1, which needs no real files.
