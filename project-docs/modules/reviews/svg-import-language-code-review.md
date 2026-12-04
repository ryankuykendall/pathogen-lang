# Code review: SVG import in the language (step 3)

2026-12-04. The code-reviewer agent read the uncommitted wiring: the loader, the two new values, the evaluator's branches, the arc change in `matrixCommands`. It read code only; each finding below was then checked by running it (`tmp/svg/probe-generic.ts`, `tmp/svg/probe-editors.ts`, `tmp/svg/probe-half.ts`).

## Findings and what was done

| # | Finding | Checked | Done |
|---|---|---|---|
| 1 | Hover on an SVG import described the document as a data value. `describeData` knows no such value and ends at "true or false", so hover would read `art/plate.svg · false` | Real | `dataOfDeclaration` returns nothing for an SVG file (`src/language-services/data-shapes.ts`). Hover now reads `plate — imported data` until the editors' step gives it its own words. Test: "the editors, before their own step of the build" |
| 2 | "matched nothing" blamed on the wrong selector. A miss was remembered by variable **name** for the whole compile, so a parameter or loop variable of the same name, holding a `null` from somewhere else, got an earlier selector's message | Real: a parameter and a loop variable both got it. Another fn's `let` of the same name did not, because `let` cleared it | A miss is now remembered by the variable itself: the name in the scope that holds it (`missedVariables`, a WeakMap by scope). Nothing to reset between compiles or files. Seven tests: four that must not blame, three that must |
| 3 | The new branch in `matrixCommands` skipped the half-ellipse guard, so a turned half-circle's centre could drift by about 1e-8 of its radius | Real in principle. The existing tests couldn't see it: their own reading of an arc allows for it | The guard runs in the new branch too, only when the turned ends left the radii long for the chord. A moved half-circle is exact and keeps the file's radii (`a 4 4`). 28 tests read the centre the way the spec says to, with no allowance, under seven matrices; one test pins `[4, 4, 0]` |

**A trap found on the way (3):** "are the radii long?" has to be asked of the number SVG's rule compares with 1, not of its square root. The square root of a number a hair under 1 rounds to exactly 1, and the guard then does nothing.

## Lesser findings

| Finding | Done |
|---|---|
| `.svg` files aren't offered when completing an import path; the editors' file listing leaves them out (`completion.ts`, `src/node/index.ts` use the data extensions) | Left for step 4 (the editors) and step 7 (VS Code), where the plan has them |
| `src/data-check.ts` and `import-hints-completion.ts` read a path's format with the data rule, so an `.svg` sent there would be read as JSON | Nothing sends one there today: both are reached only for data files. Step 4 checks it again when the editors learn the kind |
| No tests for: an element spread, destructured, looped over, tested in an `if`, put in text; a module exporting SVG values; a graph posted to a worker | Added: "the language's general operations on a file and its elements", "a graph posted to another thread" |

## Checked and found sound

- **Across threads:** `graphForMessage` strips the value, so a document never crosses `postMessage`; the worker reads the text again, once per text. Logs hold strings, never the value.
- **Modules:** `fixFile` and `markData` don't walk a document. What a member gives back (`viewBox`, `classes`, `computedStyles`) is marked as the file's when it's made, so a module's exported `el.classes` can't be changed by the importer. (Run: `names.push("x")` gives the fixed-value error naming `art/plate.svg`.)
- **Equality:** an SVG value against anything else doesn't compare (`==` is an error, a `case` doesn't match); against `null` it is `false`.
- **The arc branch:** the turn's sign under a mirror, the sweep flip, a circle's turn of 0, the tolerances.
- **Messages:** the four new ones match the docs' Errors table character for character.
