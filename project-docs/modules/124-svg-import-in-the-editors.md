# SVG import in the editors' engine (step 4)

2026-12-04. Step 4 of note 118's plan: the four things `docs/svg-import.md` "In the editor" promises, built in the engine both editors share (`src/language-services/`). VS Code and the playground get them when they're wired up (steps 6 and 7): nothing a person can see changed yet.

## Before and after

For `import plate from "./art/plate.svg";`, with the docs page's plate:

| | Before | Now |
|---|---|---|
| Hover on `plate` | `plate — imported data` | `plate — imported SVG file`, then `art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline` |
| `plate.` | The general list: keywords, functions | The file's seven members |
| `el.` where `el` is `plate.querySelector(…)`, a loop variable over `querySelectorAll(…)`, a block's parameter | The general list | An element's ten members |
| Inside `plate.querySelector("…")` | The general list | `#cuts`, `#outline`, `.hole` |
| `plate.querySelector("#outlne")` | Nothing until the null is used | Underlined: `art/plate.svg has no element with the id outlne. Did you mean outline?` |
| Inside the quotes of `import plate from "…"` | Data files | Data files and SVG files |

## How it's built

| File | What |
|---|---|
| `src/svg-file/summary.ts` | A file's summary: its ids, classes, `viewBox` and shape count. Plain data, worked out once per file |
| `src/language-services/svg-files.ts` | Which SVG file an expression's elements come from; hover's line; completion inside a selector; the underline |
| `src/language-services/type-inference-ast.ts` | An import of an `.svg` path is the type `SvgDocument`. Everything after a dot follows from the types step 3 declared |
| `hover.ts`, `completion.ts`, `diagnostics.ts` | A few lines each, calling the above |
| `src/node/index.ts` | The project's `.svg` files are listed with its data files, for completing an import's path |

**The editors read the summary, never the tree** (note 118, decision 7). Where the file's document is at hand (VS Code's server, the CLI), the summary is worked out from it. A host that has no document hands the summary in (`DataFile.svg`): that's how the playground's page will get it from its worker in step 6, and a test does exactly that.

## Decisions I made, for you to confirm

1. **"Shapes" in hover counts the shape elements the file holds:** every `path`, `rect`, `circle`, `ellipse`, `line`, `polyline` and `polygon`, wherever it is, shapes in `<defs>` included. The other reading, the shapes `plate.toPathBlock()` draws, needs every shape's geometry worked out and fails when one shape has a mistake; a count shouldn't. For the docs' plate both give 3.
2. **Hover's header is `imported SVG file`,** beside a data file's `imported data`.
3. **Hover leaves out what the file doesn't have:** no `viewBox` part for a file with neither a `viewBox` nor sizes, no `ids:` part for a file with none. A `viewBox` made from sizes shows to two decimals (`viewBox 0 0 793.7 453.54`).
4. **Hover lists the first 12 ids, then counts:** `ids: a, b, …, l, … (1,500 ids)`, as a data file's keys do.
5. **Completion offers ids after `#`, classes after `.`, and both when nothing is typed.** Nothing while an element's name is being typed (`rec`) or inside `[…]`.
6. **An id that can't follow `#` is offered as an attribute.** Figma writes `id="Frame 1"`; the item is `[id='Frame 1']`, in the quote the string isn't using. An id with a quote or a backslash in it, and a class that can't follow a dot, aren't offered: there's no plain way to write them.
7. **The underline is a warning, for ids and classes only,** as the docs say. An element's name or an attribute is never underlined: the summary doesn't hold them. A query inside an element is checked against the whole file's names.
8. **Only a plain string is checked.** A selector built with `${…}`, passed in a variable, or holding an escape is left alone. A selector Pathogen doesn't read (`rect:hover`) gets the compile's message alone.
9. **The file is found through names, queries and loops:** `plate`, `plate.querySelector("g")`, a name holding either, a loop variable over a list of elements, an item of a list, a block's parameter, a list filtered, sliced, sorted or reversed. A chain can be broken across lines before its dots. A chain with a block in the middle isn't followed: nothing is said.
10. **Completion isn't capped** on a file with tens of thousands of ids (the review's finding 3, and why not).

## Two general improvements this needed

Both are in the shared engine and help every type, not only SVG's:

- **A filtered, sliced, sorted or reversed list keeps its items' type.** `plate.querySelectorAll("circle").filter {…}` is still a list of elements, so a loop over it completes. Before, any list lost its items' type at `.filter`.
- **`a.b.` offers the members of `b`'s type.** `plate.viewBox.` offers `x, y, width, height`. Before, this worked only for `ctx.position` and a few others written out by hand; `grid.origin.` gains it too.

## New wordings, for your approval

| Where | Words |
|---|---|
| Hover's header | `plate — imported SVG file` |
| A class the file doesn't have | `art/plate.svg has no element with the class hol. Did you mean hole?` (the docs give the id's; this is the same sentence) |
| A completion item's detail | `id in art/plate.svg`, `class in art/plate.svg` |
| An import path's detail | `SVG file` (beside `data file`, `module`) |

## What measuring found

`verify/svg-import/measure-editors.ts`: a 4.5 MB file of 60,000 shapes, and a program of 2,000 queries, half of them misspelled. This is far past any real drawing; it's there to find what grows.

| | First measured | Now |
|---|---|---|
| Reading the file (once per text) | 106 ms | same |
| Summarizing it (once per file) | 11 ms | same |
| Hover | 15–30 ms | same |
| Completion inside `"#"`: 60,001 items | 21 ms | same |
| The underlines, one pass | **45 s** | 0.25 s |
| A run of that program | **43 s** | 3.3 s |

- **The underlines** compared each misspelled name with every id. Now a near name is found once and kept, and one pass compares at most 400,000 names: past that, a warning comes without its "Did you mean" until the next pass.
- **The run was step 3's cost, in every tool:** a query that found nothing made its "matched nothing … Did you mean" message at once. It now makes it only when the null is misused. One query on that file takes 1–3 ms.

## Checks

- **Tests:** `tests/svg-import-editors.test.ts`, 93 tests; the full suite passes (332 files, 11,460 tests). They cover: the docs' hover line and underline word for word against the page's own file; every completion case; the receiver read back from a dot; a summary handed in with no document; the 15 real files (hover reads, every offered selector finds an element when used, none is underlined); every cursor position and every cut of a program's text answers without throwing.
- **The same summary in the CLI and the language server:** a project folder read through the server's own host gives the summary the reader gives.
- **Code review:** three findings, two fixed and one answered; measuring found two more, both fixed (`reviews/svg-import-editors-code-review.md`).

## Left for later steps

- **VS Code (step 7):** the server passes the graph it already builds; the file watcher's glob needs `.svg`.
- **The playground (step 6):** the page has no document, so its worker sends each file's summary. The engine's diagnostics also run the program, which needs the document: step 6 decides where that run happens for a program that imports an SVG file.
- **Completion inside a `//` comment** that holds `plate.querySelector("` offers ids. Harmless; left.

Nothing is pushed.
