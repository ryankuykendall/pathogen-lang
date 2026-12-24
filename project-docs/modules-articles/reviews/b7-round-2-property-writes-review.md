# Reviews of the second round: `obj.key = value`, and the post's passages that use it (2026-12-22)

Two reviews, both of the change alone: the code (code-reviewer), and the new and reworded text in the docs and the post (content-reviewer, four personas, synthesis only).

## Code review

Verdict: no defect in the dot write, the enum check or the order of the checks. It looked for an `enumName` carried onto a copy (none: spread, `<<`, a rest and `Object.*` all build new objects), a way to change an enum the check misses (none), a key a dot can write and not read back (only `length`, which is refused), and anything in the language services that objects to the statement (nothing).

| # | Finding | What was done |
|---|---|---|
| 1 | A path function that also gives a result (`arcFromPolarOffset`, `tangentArc`), written to a key or to an item of a list, stored its wrapper and drew nothing: `o.kept = arcFromPolarOffset(…)` logged `[object Object]`. A bracket write always did this; the dot write made it easier to reach. `let` and `=` draw the path and keep the result. | **Fixed** for both writes (`keptValue` in `src/evaluator/index.ts`), with a test of the four forms against `let`. |
| 2 | No CHANGELOG entry. | **Written** with this round. |
| 3 | A write two steps deep through a variable named with a path command's letter is misread (`c.m.z = 1`, `a[0].b.c = 2`). There before this change. | **Backlog.** Not traced in the grammar. |
| 4 | Tests: a built-in enum was tried with a dot only; nothing covered finding 1. | **Added:** the bracket write and `Object.delete` on a built-in enum, a copy of one, and finding 1's test. |

## Content review

Verdicts: the docs "nearly ready; fix F1 first"; the post "clear overall, but F2 and F3 are inaccurate as written". All eleven taken.

| # | Where | Finding | What was done |
|---|---|---|---|
| F1 must | docs/objects.md | `{ ...shape }` doesn't leave `shape.center` alone: a spread copies one level. | The sentence now says so and shows the copy that goes a level down. |
| F2 must | the post, "The kit" | "one where two pieces of the same kind leave in opposite directions" also describes a unit's centre, which is checked; "Two points" reads as a count. | "Two kinds of point are passed over … one where only two pieces meet, both of one kind and in opposite directions". The kit's comment on `runsThrough` says the same. |
| F3 must | the post, "Watch it fold" | "ignores the rest" is wrong: the simulator reads a line's opacity as its fold angle (sources.md). The pale fill isn't in the fence shown. | "so is the pale fill in the paper's own style. The simulator tells the kinds apart by colour and ignores the dashes." |
| F4 should | docs/objects.md | `point.x = 5;` is called an error on a page where `point` is a plain object. | `let corner = Point(50, 80);` first, and the new value written out. |
| F5 should | the post | `deg(atan2(…))`, `&&` and `!` had no explanation. | One sentence each. The later "`!` turns true into false" became "`!here.passes` is true for a point that doesn't pass". |
| F6 should | the post | "gives a named value a new one" doesn't explain a name on both sides; points being "told" things is a picture never dropped. | "works out the right side first, then stores the result under the same name, so the point's count of mountain folds goes up by one"; the first loop "adds each one to what is known of the points at its two ends". |
| F7 should | the post | "For every other point" reads as alternate points; `alternate` and `passes` weren't explained. | "For each point that is left", and a sentence naming all four values. |
| F8 should | docs/objects.md | A loop that writes `row.count` sits above a paragraph that calls assignment during a loop an error. | A sentence telling the two apart. |
| F9 could | the post and the kit | `here.angles` held directions, while the rule's angles are the gaps between them. | **Renamed** in the kit: `here.directions`, `alternateAngles(directions)`, `for ([direction, index] in inOrder)`. |
| F10 could | docs/data-import.md | `myGears[0].teeth = 16` is an error in the sentence and works in the fence under it. | The sentence names how `myGears` was made in each. |
| F11 could | the post | The sentence gave an order the code doesn't follow. | "needs two things: an even number of creases …, and a sum of 180. This function adds up every other angle:" |
