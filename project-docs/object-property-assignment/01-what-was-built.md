# `obj.key = value`: what was built (2026-12-22)

Asked for in the read of the crease pattern post (note 37, question 3): "let's go ahead and add it now, and then update affected blog posts to use the updated syntax".

## Before and after

| | Before | After |
|---|---|---|
| `tally.count = 5;` on a plain object | `Cannot assign to property 'count'` | sets the key, as `tally['count'] = 5;` does: a new value for a key the object has, a new key otherwise |
| `shape.center.x = 120;`, `rows[0].count = 3;`, a loop item, a function's parameter | the same error | the same write, on whatever object the left side gives |
| `tally.length = 5;` | `Cannot assign to property 'length'` | `Cannot assign to tally.length — length is the number of keys an object has. For a key named length, write tally['length']` |
| `Season.Spring = 'early';` on an `enum` | `Cannot assign to property 'Spring'` | `Cannot change Season — it is an enum, and an enum's members are fixed. For values that change, copy it into an object: { ...Season }` |
| `Season['Spring'] = 'early';`, `Object.delete(Season, 'Spring')` | **changed the enum, without a word** | the same enum message |
| a write to a built-in enum (`Interpolation.SRGB = 'x'`, either form) | dot: the old error; bracket: lost on a copy, without a word | the same enum message |
| `corner.x = 5;` on a Point, a Color, the `viewbox`, a string, a number, `null` | `Cannot assign to property 'x'` | unchanged (on the backlog: a message that says what to write) |
| a write to an imported value, either form | `Cannot change style — it comes from …` | unchanged, and it comes first |

## What changed in the code

The grammar, the AST (`MemberAssignmentStatement`), the formatter and scope analysis already had the statement, since a layer's `styles`, a gradient's and a filter's properties are set with it. Only the evaluator refused a plain object.

- `src/evaluator/index.ts`, `case 'MemberAssignmentStatement'`: a plain object takes the write, after the imported-value check and before every built-in's branch. `enumChange` and `objectLengthWriteError` sit beside `fixedValueChange`.
- `src/evaluator/types.ts`: `ObjectValue.enumName`, set where an `enum` is declared and where a built-in enum is read. A copy (`{ ...Season }`, `Season << {}`, a rest in a destructure) is a plain object without it.
- The enum check is in the three places an object is changed in place: the dot write, the bracket write, `Object.delete`.

## The one decision made without asking: an enum is fixed

A dot write that reached an enum would have changed its members, as a bracket write already did. Rather than open a second way to do that, both are now errors. What says it's safe:

- `scan-enum-writes.ts` here (a text scan, which prints counts only for stored programs): of 237 stored programs (the read-only export of 2026-12-16 in `tmp/kv-sources/prod`), 1 declares an enum and none writes to one; of 759 programs in the repository, 13 declare one and none writes to one.
- One test had pinned the old behaviour (`tests/modules-freeze.test.ts`, "enum member … works in the owning file while it loads"). It now pins the new one.

To take it back: remove the three `enumChange` calls; the dot write on an enum then behaves as the bracket write did.

## Checks

| Check | Result |
|---|---|
| `tests/object-property-assignment.test.ts` (new) | 39 tests |
| `tests/modules-freeze.test.ts`, `block-state-sharing`, `objects`, `viewbox`, `docs-examples` | pass |
| Full suite | 365 files, 12,677 pass |
| The playground on the dev site, `verify-playground.ts` here | 13 of 13: the loop draws what the command line draws; the three refusals show in the error panel on their line; the page's compiler, formatter and diagnostics agree with the command line's to the letter |
| The crease pattern kit, rewritten with it, in the playground (`b7/shoot-creases.ts`, `b7/verify-post.ts`) | see note 38 |
| The weaving kit, rewritten with it | drawings byte for byte the same |

## What the code review added

Its record is `project-docs/modules-articles/reviews/b7-round-2-property-writes-review.md`. No defect in the change. One gap that was there before and that a dot write makes easier to reach, fixed: a path function that also gives a result (`arcFromPolarOffset`, `tangentArc`), written to a key or to an item of a list, stored its wrapper and drew nothing. Both writes now do what `let` and `=` do (`keptValue`). One gap left, on the backlog: a write two steps deep through a variable named with a path command's letter (`c.m.z = 1`) is misread by the parser.

## Three surfaces

- **Command line:** yes (the tests, the samples' compile).
- **Playground:** yes (the checks above, on a build of this code).
- **VS Code:** the extension bundles its own copy of the compiler. The `.vsix` hasn't been rebuilt since before the `calc()` rules of 2026-12-21, so the installed extension has neither. It needs `npm run build:vscode` and an install to check, at the next release of the extension.
