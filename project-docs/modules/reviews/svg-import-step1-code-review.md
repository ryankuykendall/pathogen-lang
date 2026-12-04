# SVG import, step 1 (geometry): code review

2026-12-04. The code-reviewer agent, read-only, on `src/svg-file/path-data.ts`, `matrix.ts`, `shapes.ts`, `matrixCommands` in `src/evaluator/path-transforms.ts`, the split of `parsePathDataExpanded`, and `tests/svg-file-geometry.test.ts`. It ran its own probes.

**Confirmed bugs:** none.

**Tested by the reviewer and found sound:**

- **The strict reader reads** `M10-20`, `M1.5.5`, `a5 5 0 1110 0`, `M 0,0 ` with a space after it, `zm5 5`, exponents, a comma between an arc's flag and the next number, and a command after `z` with no new move.
- **It refuses** `z5`, `1e`, `1,,2`, a comma at the end, a flag of 2, and data that starts with `z` or `L`.
- **Its time grows with the input's length:** 5 MB of spaces in 15 ms, a million short commands in 0.2 s, a number of 5 million digits in 47 ms. Nothing loops or reads past the end.
- **`readPoints`** doesn't backtrack: 5 MB of digits, dots or spaces finish in 1 to 160 ms.
- **The arc maths,** over 3,000 random matrices (mirrors among them) and random arcs, a fifth of them exact half-ellipses: the original's points, moved, against the new arc by nearest point. Worst distance 3e-6, which is the sampler's own error on half-ellipses (note 119). A matrix scaled by 1e-14 keeps an arc an arc.
- **`S` and `T`** never reach `matrixCommands` as `s` or `t`; a move in the middle of a path, and reflections after `Q`, `T` and `S`, are right.
- **The shapes** start where SVG 2's paths start and run the same way round.
- **The split of `parsePathDataExpanded`** changes nothing for its callers.

| # | Finding | Done |
|---|---|---|
| 1 | **Decide before step 2.** `matrixCommands` moves the first move's start with everything else: under `translate(100, 200)`, `M 10 10` comes out with numbers `[10, 10]` and a start of (100, 200). A PathBlock built from that would land where it began. No test asserted the first move's numbers | **Taken.** `src/svg-file/place.ts`: `transformShape` puts the first move back to start at the file's (0, 0), and `joinShapes` rewrites the first move of each later shape in a group. Tests for both, and one that pins what `matrixCommands` does alone |
| 2 | A `<rect>` with a negative `rx` got square corners. SVG 2 reads an invalid radius as not set, so `rx="-1" ry="5"` takes 5 for both | **Taken,** with a test |
| 3 | `readPoints` took a comma first, a comma last and two commas together, which the path-data reader refuses | **Taken:** the same rule as path data, with tests |
| 4 | "…is too large a number" quoted the whole number, so a number of 5 million digits made a message of 5 MB | **Taken:** the number is shortened as the command is, and the text looked at for a message is capped. A test |
| 5 | A mistake's character is the command's letter, not the exact character | **Kept.** It's what the docs' message shows (`at character 41 ("L 10")`); the quoted text shows how far the reader got |
| 6 | Tests: the half-ellipse cases use a sampler with the same rule as the code; no arc in the middle of a longer path; no flattening matrix over lines and curves; a pointless tuple | **Taken:** a second, independent check on all 104 cases (every moved point lies on the ellipse the new command names), and tests for the other two. The tuple is gone |
| 7 | The real-files test checks that path data reads, not what it draws | **Kept for now.** What a file draws is step 3's gate, against a browser's picture; step 2's reader replaces this test's text matching |
