# SVG import in the language (step 3)

2026-12-04. Step 3 of note 118's plan: `import plate from "./art/plate.svg";` now gives a program the file. It works in the library and the CLI. The editors, the playground and VS Code are steps 4 to 7; the playground still refuses an `.svg` file.

## Before and after

| | Before | Now |
|---|---|---|
| `import plate from "./art/plate.svg";` | "isn't a file Pathogen can import" | `plate` is the file |
| What step 2 read (shapes, paint, selectors) | Reachable from tests only | Reachable from a program: every member the docs list |
| The docs' examples | Text | All 8 compile, word for word, to the output the page says |
| The docs' Errors table | Text | Each row raised through the language, with the table's words |
| The CLI | — | Compiles a project that imports SVG files; `--max-data-size` covers them |
| An imported circle moved by its group | `a 3.9999999999999964 …` | `a 4 4 …`: the file's own numbers |

## What a program can do

Everything in `docs/svg-import.md` "The document" and "An element":

- **The file:** `querySelector`, `querySelectorAll`, `toPathBlock()`, `boundingBox()`, `viewBox`, `width`, `height`.
- **An element:** `tagName`, `id`, `classes`, `getAttribute`, `toPathBlock()`, `boundingBox()`, `styles`, `computedStyles`, and queries inside it.

A list of elements is an ordinary array (`for`, `filter`, `map`, spread). A module can import an SVG file and export the file, an element, a style or a list; the importer can't change them.

## How it's built

| File | What |
|---|---|
| `src/data/data-extensions.ts` | `ImportFormat`: a data format or `svg`. SVG is **not** added to the data formats |
| `src/host/load-modules.ts` | An SVG file is read once, before the compile, the way a data file is; an error in it stops at the import, with the file and the place |
| `src/svg-file/value.ts` | The two values: the file and an element. One value per element |
| `src/evaluator/svg-values.ts` | Every member and method; what a `null` says about itself; how the values print |
| `src/evaluator/index.ts` | Where members and methods are looked up; equality; printing; "can't change" |
| `src/evaluator/path-transforms.ts` | Arcs under a move, turn, even scale or mirror keep exact radii |
| `src/pathogen-api.ts` | The two types, for completion and hover (generated data regenerated) |

## Decisions I made, for you to confirm

1. **An SVG file is its own kind of import, not a data file.** It travels the same road (read before the compile, cached by its text, sent to a worker as text) but nothing that handles data files sees it: no CSV reading, no data keys, no "data file" in a message. This follows your answer 6 on note 119 (its own workspace file kind).
2. **An element is one value.** `plate.querySelector("#outline") == plate.querySelector("rect")` is `true` when they're the same element. An element against a number or text doesn't compare, as for other values.
3. **An element isn't an object.** It can't be spread, destructured or looped over; what its members give back (`viewBox`, `classes`, `computedStyles`) can. The messages for those are the language's existing ones (item 3 under "Worth your eye").
4. **`el.styles` checks every value before it gives a style.** A value a style can't hold (`fill: var(--brand)`) is an error naming the element, the file and the line, and pointing to `el.computedStyles`. The docs row now carries the file and line, like its neighbours.
5. **`boundingBox()` of something that draws nothing is `{x: 0, y: 0, width: 0, height: 0}`.** The docs don't say. The other choice is `null`, which would make `el.boundingBox().width` an error on an empty group.
6. **`plate.querySelector("svg")` finds the file's own `<svg>`.** A query inside an element never matches that element, as in a browser.
7. **The size limit is the data limit.** 50 MB by default in the CLI, `--max-data-size` changes it, and the message says "an SVG file". The workspace's own limit (5 MB, note 118) is step 5.
8. **A missing element says which selector missed.** `querySelector` gives `null` for no match (the docs). Using that `null` says `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?`, both for `plate.querySelector(…).toPathBlock()` and for a variable that holds the miss. A `null` from anywhere else gets the ordinary message.
9. **Arcs keep the file's numbers.** A circle of radius 4 inside a moved group is written with radius 4. Under a skew or uneven scale the radii are worked out, as before.

## New wordings, for your approval

Not in the docs' Errors table, because they aren't errors:

| Where | Words |
|---|---|
| `log(plate)` | `SVG file art/plate.svg` |
| `log(el)` | `<rect id="outline">`; with no id, `<circle>` |

Every error wording is the docs' own. One docs row changed to match what's built:

| | |
|---|---|
| Before | `<circle id="ring"> has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.` |
| Now | `<circle id="ring"> at art/logo.svg line 10 has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.` |

The row above it said `line 9` too; `#ring` is on line 10 of the page's own listing of `art/logo.svg`, so both rows now say `line 10`. One comment in an example changed to what `log` prints: `// {x: 10, y: 10, width: 190, height: 100}`.

A content review of these lines found them consistent with the page and the other docs, and found the line number (`reviews/svg-import-docs-review.md`, the fourth review).

## Worth your eye

1. **There's no member for "the shapes this file draws", one by one.** `plate.toPathBlock()` gives them joined. `plate.querySelectorAll("path, rect, circle, …")` gives elements one by one, but also the ones the file doesn't draw: shapes in `<defs>`, in a marker, in a hidden layer. Drawing a real file in its own colours needs the first list. The reading already has it (`SvgDocument.drawnShapes`). In terms of what exists: `plate.querySelectorAll(…)` filtered to what `plate.toPathBlock()` includes. A member for it would be a docs change; say if you want a proposal.
2. **A gradient reading as `none`** is very visible in real files (note 122). Unchanged here.
3. **Three existing messages read oddly on an element:** `el == "rect"` says `Binary operator == requires numeric operands`; `let { tagName } = el;` says `Cannot destructure non-object value with object pattern`; `for (x in el)` says `for-each requires an array or object`. They're the language's own, for any value of the wrong kind. SVG-aware words would be new wordings; not written.
4. **`%` on a shape's length** is still an error (note 122's open question).

## Checks

- **Tests:** `tests/svg-import-runtime.test.ts` (76) and `tests/svg-import-cli.test.ts` (8), with 29 added to `tests/svg-file-geometry.test.ts`. Full suite: 331 files, 11,369 tests pass.
- **The docs' examples:** each compiles from the page's own text to the exact output.
- **Real files:** all 15 compile through a program. Five compile through the CLI to pictures (`verify/svg-import/step3-cli-*.png`, from `cli-real-files.ts`): Inkscape's turned layers, opacity and dashes, and Illustrator's class-rule colours are right.
- **Existing programs:** the semantics audit compared every program in the repository before and after (`verify/svg-import/semantics-audit-step3.md`).
- **Code review:** three findings, all fixed, each with tests (`reviews/svg-import-language-code-review.md`).
- **Lint and types:** nothing new. The evaluator's imports sit where that file keeps its imports, which the lint rule dislikes for every import in it.

## What's next

Step 4, the editors: an SVG import typed as the file, so `plate.` offers its members and hover says what it is; completion inside `querySelector("…")` from the file's ids and classes; an underline for a selector that matches nothing. Until then hover on an SVG import reads `plate — imported data`, and `plate.` offers nothing.

Nothing is pushed.
