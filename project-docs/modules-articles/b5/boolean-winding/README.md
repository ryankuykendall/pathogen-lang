# Boolean operations and the direction a shape is drawn

2026-12-18. Found while drawing the cable slot of the laser-cut box (post B5), and fixed
the same day.

## What was wrong

`union`, `difference`, `intersection` and `xor` gave a wrong outline when their two
shapes were drawn in opposite directions: one clockwise, one anticlockwise.

| The two shapes | Before | After |
|---|---|---|
| A plate drawn clockwise, a slot through its top edge drawn anticlockwise, `plate.difference(slot)` | `… l 55 0 l 10 0 l 0 18 l -10 0 l 0 -18 z`: a line across the slot's mouth, then the slot traced backwards | `… l 55 0 l 0 18 l 10 0 l 0 -18 z`, as the slot drawn clockwise always gave |
| The same, then `.offset(1)` | the slot 12 wide: grown, where the material should have grown into it | the slot 8 wide |
| The same two shapes, `union` and `intersection` | the outline doubled back along the shared stretch | the same outline as for two shapes drawn the same way |
| A cutter wholly inside the plate, drawn against it | a hole wound the same way as the plate: it fills under the nonzero rule, and `offset` grows it | a hole wound against the plate |

Two shapes drawn the same way round were always right, which is why it went unseen:
`rect()` and `circle()` both draw clockwise, and so do most shapes written by hand from
their top left corner.

## Why

The pipeline in `src/evaluator/boolean-ops.ts` reads both operands as wound the same way:
the walk that sorts each stretch into inside and outside, the reversal of the second
shape's kept stretches for a difference, and the reversed hole of the case where the two
don't cross. Nothing made that true.

## The fix

`booleanOp` now works on the second shape wound like the first (`woundLike`: every ring
of it reversed when the sign of its largest ring's area differs from the first shape's;
the largest ring is an outline, never a counter, so a glyph's counters stay counters). A
hole is made with `woundAgainst`, which reverses the inner shape only when it agrees with
the outer.

Kept on purpose: a result that hands one operand back whole (a `union` of two shapes that
don't touch, an `intersection` of one shape inside another) returns it as the program
drew it. Only results that were wrong have changed.

## Measured

| Check | Result |
|---|---|
| `tests/boolean-ops.test.ts`, "operands drawn in opposite directions" | 70 tests: each of the four operations, the plate drawn both ways, the cutter drawn both ways, crossing an edge and inside (fill at sample points; the outline's rings and total length against the same-way pair); a hole's winding; `offset` after a difference; a round-footed and a curved-footed slot; a cutter with a counter; a label on the cutter |
| Published samples that use a boolean operation (`compare-samples.ts`, before and after) | 16 samples in nine posts, all compile to the same bytes |
| Full suite | 359 files; see note 31 for the count |
| Code review (code-reviewer agent) | No fault found. Three gaps in the tests named (a cutter with a counter, a label on an opposite-wound cutter, a curve other than an arc); all three added. One dead branch noted and left: the `xor` case of `handleNoIntersections`, which `pathXor` never reaches |

## Left open (on the backlog, under Bugs)

1. **`difference` leaves a line across the opening when the cutter starts exactly on the
   edge.** Right as a filled region, wrong as an outline. The box post starts its slot
   above the edge and says why.
2. **A boolean result follows the first shape's direction.** `docs/path-blocks.md` said
   in two places (under `offset` and under `normal(t)`) that such a result is always
   wound with the material on the left. A plate drawn anticlockwise shrinks under
   `offset(1)` after a `difference`. The two sentences were corrected the same day to say
   what happens. Winding every result one way would change what existing programs draw,
   and is the question left.

## The docs

Three changes to `docs/path-blocks.md`, reviewed by the content-reviewer agent
(2026-12-18; four findings, all taken), waiting for the user's approval:

- "Boolean Operations", "Requirements and behavior": a line saying that which way round
  either shape is drawn doesn't change what the result covers, and which way the result
  then runs. The first wording ("The direction each path was drawn in doesn't matter…
  the two shapes give the same result") overclaimed: the review pointed out that a
  result's own direction still depends on the first shape, and that direction is what
  `offset` and `normal(t)` go by.
- The same list: a line telling the reader to start a cutter outside the edge it opens,
  naming the fault in 1 above.
- The two older sentences under `offset` and `normal(t)`, corrected.

## Files

- `compare-samples.ts`: compiles every published sample that uses a boolean operation and
  compares two runs. `samples-before.json` was written before the fix and
  `samples-after.json` after it. (Both hold `post68/04-box/main.pathogen` too, the sample
  that found the fault; it is the one entry that differs, and it was still being written.)
- Probes, not kept: `tmp/b5/probe3.pathogen` to `probe6.ts`.
