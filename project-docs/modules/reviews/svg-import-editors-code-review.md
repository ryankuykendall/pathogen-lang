# Code review: SVG import in the editors' engine (step 4)

2026-12-04. The code-reviewer agent read the uncommitted work (`src/language-services/svg-files.ts`, `src/svg-file/summary.ts`, the changes to type inference, member resolution, hover, completion and diagnostics) and ran the new tests. Its verdict: no input found that puts a warning on correct code; three things to fix, all misses or cost. Each was then run or measured (`verify/svg-import/measure-editors.ts`, `tmp/svg/probe-query-cost.ts`).

## Findings and what was done

| # | Finding | Checked | Done |
|---|---|---|---|
| 1 | A chain broken across lines (`plate` / `  .querySelector("#outlne")`) had no receiver, so nothing was underlined or offered | Real | The receiver is read back through the space before each dot. Tests: "a chain broken across lines" |
| 2 | Skipping quoted text backwards used a search with no limit: an apostrophe in a comment could send each query's read to the top of the file. `\"` was read as a closing quote | Real | The search stops at the receiver's 2,000-character limit and steps over an escaped quote. Test: 60,000 comment lines with apostrophes above a query, under 2 s for the pass (it takes milliseconds) |
| 3 | Completion has no cap: a file with tens of thousands of ids builds an item for each | Measured: 60,001 items in 21 ms | **Not capped.** An editor that takes the first list and narrows it itself as you type (VS Code does, unless a list says it's incomplete, which the engine's lists can't say) would never show the ids past a cap. To revisit with VS Code and the playground (steps 6, 7) if a real file needs it |

## What measuring found, beyond the review

`measure-editors.ts`: a 4.5 MB file of 60,000 shapes, and a program of 2,000 queries, half misspelled.

| | Before | After |
|---|---|---|
| The underlines, one pass | 45 s | 0.25 s |
| A run of the program (in the editor's diagnostics, and any compile) | 43 s | 3.3 s |
| Hover; completion inside `"#"` | 15–30 ms; 21 ms | same |

- **The underlines:** each misspelled name was compared with every id in the file, and the file's ids were put in a new set for every query. Now a file's names are kept as sets by summary; a near name, once found, is kept; and one pass compares at most 400,000 names. Past that a warning comes without its "Did you mean", and the next pass goes on from what this one found. Test: "a program with very many misspelled selectors".
- **The run (a step 3 cost):** a `querySelector` that found nothing made its "matched nothing … Did you mean" message at once, comparing the selector with every id, though most misses are tested for and never misused. The evaluator now keeps how to make the message and makes it only when the null is used. One query on that file is 1–3 ms.

## Lesser findings

| Finding | Done |
|---|---|
| The underline's place was the first `#name` in the selector's text, even inside an attribute's value (`[href="#a"] #a`) | Fixed: `[…]` is blanked before the place is looked for. Test added, with `#a` beside `#ab` |
| A receiver that begins with a bracket (`shapes [0]`, `pick (plate)`) was read as `[0]` or `(plate)` alone | Found while testing 1. Such a receiver isn't read now: read alone it's another expression. Tests added |
| Completion is also offered inside a `//` comment or a string that holds `plate.querySelector("` | Left: harmless, and telling a comment from code needs the tree at a point where the text often doesn't parse |
| A query inside an element is checked against the whole file's names, so a name elsewhere in the file isn't flagged | By design: the summary holds names, not where they are. It can miss, never accuse |
| `sort {|a, b|}`: only the first parameter is traced to the file | A miss only; `a` and `b` are typed by the existing inference all the same |
| Does the XML reader build its id map in the file's order? | Yes: an id is added when its element opens, and the first wins. The summary tests pin the order |

## Checked and found sound

- **The tree's shapes:** `.` then a name then the arguments, a string then `)`, as the grammar has them. A second argument or a trailing block is skipped.
- **The cursor's context:** the pattern can't backtrack badly; after the closing quote, after a backslash, inside `[…]` and on an element's name it offers nothing.
- **No warning on correct code:** selectors with an escape or the quote character, a file that didn't load, a user object's `querySelector`, a shadowed name, a selector Pathogen doesn't read (the compile's message stands alone), ids with characters a pattern would misread.
- **The two general changes:** a filtered, sliced, sorted or reversed list keeps its items' type only when it's already known to be a list; `obj.prop.` offers the members of the property's type only where it offered nothing before, after the `ctx` cases.
- **Hover:** an `.svg` path imported with braces is an error the loader names; it doesn't reach the new branch.
