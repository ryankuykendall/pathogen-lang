# Review: the docs for `anchor` on an `offset` result

2026-12-15. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the passages of `docs/path-blocks.md` and
`docs/variable-offset.md` that changed when `offset()` on a PathBlock began to answer
`anchor` (note 19, decision 2). Eleven findings, all taken. The commented values in the
examples were checked against the tests and found right.

## Must fix

| # | Finding | What changed |
|---|---|---|
| 1 | **The Placement paragraph of `offset` was the first place a reader met "re-based", and it read as jargon:** the gotcha sounded as if nothing was wrong, and nothing said what to do. | Rewritten in plain steps: `offset` moves its result to start at `(0, 0)`; which paths stay put; the three kinds that move, as a list; what `anchor` is; and the one line to write, `r.drawTo(x + r.anchor.x, y + r.anchor.y)`. |
| 2 | **The table's rule for a path that begins by drawing was wrong for a closed path:** the square answers `Point(-5, -5)`, the corner the join makes, not the first point "stepped out". A cut or dash piece also takes this case though its `.d` begins with `m`. | The row says so. |
| 3 | **"Re-based to its own first point" and "the first point of the result"** are false for an offset after a leading move: `@{ m 10 10 h 40 }.offset(5)` answers `Point(0, 0)`, and its first point is `(10, 5)`. | "Moved so that it starts at its own `(0, 0)`", and "where the result's first command started". |
| 4 | **`variable-offset.md` said `.reverse()` and `.offset()` answer an `anchor` of their own,** right after "a ProjectedPath result alike", where they have none. | Split: on a PathBlock ribbon they do, and you add it to the ribbon's; on a projected ribbon they keep page coordinates. |
| 5 | **The box table's `offset` row was garbled,** and false for a contour after the first. | "To the result's own `(0, 0)` … the block's origin only when the block begins with a move from there; otherwise add `anchor`." |

## Also taken

| # | Finding | What changed |
|---|---|---|
| 6 | **"Operations that leave the geometry where it was do not answer `anchor`"** left out the ones that re-base and still record nothing (`rotateAtVertexIndex`, `toPathBlock()`) and a ProjectedPath's `offset`, `reverse` and `segment`. | Both files now say "a result that records no shift", and list all three groups. |
| 7 | **"Translation", "shift", "the original", "the receiver"** for the same things. | "Shift" throughout; "receiver" is glossed once as "the path you called the method on". |
| 8 | **"A contour after the first keeps its place in the glyph"** implied the first doesn't. | "Every contour keeps its place. One after the first begins with a move from where the contour before it ended…" |
| 9 | **The parallel-curve example's "3 units to the left"** read as a shift on the page, and its bare `anchor.x` hid the rule. | `curve.drawTo(0, 50); parallel.drawTo(0 + parallel.anchor.x, 50 + parallel.anchor.y);` with the anchor's value in the comment. |
| 10 | **The square example's comment "it starts where the square starts"** sounded correct. | "Drawn where the square is, it starts on the square's corner, not 5 outside." |
| 11 | **The cut section's "offsetting each one produces an exploded view"** now reads as `.offset()`, and the cut case wasn't named where a reader would look. | "Moving each one apart", and a sentence: to draw a piece's offset in place, add the offset's `anchor`. |

## One thing in the code, noted by the reviewer

The error for reading `anchor` on a ProjectedPath result that has none
(`src/evaluator/index.ts`, near line 8016) leaves `subPath` out of the operations it
lists as answering. **Not changed:** the message is pinned by a test
(`tests/path-blocks.test.ts`), and it was left as it is; it is one sentence to correct
the next time that code is open.
