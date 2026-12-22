# 03: `calc()` works out a number or an angle, everywhere

2026-12-21. Built locally, not committed. Your answers to note 01's two questions, the same
day:

1. "Yes, this": `calc()` has to produce a number or an angle wherever it is written. A
   boolean is not allowed.
2. On `calc(sizes.reduce(0) << add)`: `<<` "is not a native operator inside of calc() in
   the same way that +, -, *, /, % etc are", so the expression is not a `calc()` expression
   at all, whatever it would give. That is the rule as built in note 01, and it stays.

## The rule

| Program | Before | After |
|---|---|---|
| `let fits = calc(wide > 100);` | `true` | Compile error, found by reading: "this gives true or false" |
| `calc(a && b)`, `calc(!flag)`, `calc(true)`, `calc(null)` | The value | The same error |
| `calc('text')`, `` calc(`text`) ``, `calc([1, 2])`, `calc((1..3))`, `calc({ size: 1 })`, `calc(@{ h 5 })` | The value | The same error, naming what it is: text, a list, an object, a path block |
| `calc(wide > 100 ? 'wide' : 8)`, or a `switch` arm that is text | The value | The same error, at the choice that isn't a number |
| `let half = calc(sizes);` with `sizes` a list; a call that hands back text; a key the object doesn't have | The value | An error when that line runs: "this gives a list" |
| `h calc(isWide)` with `isWide` a boolean, in a path command | `h 1` | An error: the result of `calc()` can't be true or false. `h calc(isWide ? 80 : 40)` says which number |
| `calc(isWide + 1)` | 2 | Unchanged: a boolean counts as 1 or 0 in arithmetic (the docs' "Numeric Equivalence"), and the result is a number |
| `h isWide`, with no `calc()`; a boolean as an arc flag | `h 1` | Unchanged: the docs promise it ("Arc Flags") |
| `stroke-width: calc(size);` in a style block, with `size` text | The text | This rule's error, at the value |
| `calc(wide > 100 ? 8 : 4)`, `calc(3 % 2) == 1`, `calc(pick(a > b))` | A number | Unchanged: the comparison is a test, or outside the `calc()`, or inside a call |
| `calc(2 * 45deg)` | An angle | Unchanged |
| A `calc()` in a function that is never called, whose value only running would show | Nothing | Nothing: it is never asked |

The message, one for every case, with the kind in it: `calc() works out a number or an
angle, and this gives true or false. If that is the value you want, leave out calc(); if
you want a number, give calc() one`. (Its first ending, "Write it without calc()", was
wrong for a list handed to a path command; the docs review caught it. Note 04.)

It is in two halves because that is what can be known when:

- **By reading** (`notANumberIn` in `src/parser/ast-builder.ts`): a comparison, a logical
  operator, `!`, and every literal that isn't a number. Reported with the program's other
  parse errors, in a function nothing calls too, and underlined in the editor.
- **By running** (`evaluateExpression` and the path-argument evaluator in
  `src/evaluator/index.ts`): a name, a member, a call. Reported as `Line L, col C: …`.

The words live in one file, `src/calc-messages.ts`, with note 01's `<<` message.

## What it stops, measured

| | Repository (1,692 programs) | Stored workspaces (237, exported 2026-12-16) |
|---|---|---|
| `calc()`s plainly not a number, by reading (`scan-calc-shapes.ts`) | 6, all `calc(a.width > b.width)` in two diagnostic samples of post 11. **Fixed** (the `calc` is gone) | 0 |
| A boolean in a path argument's `calc()`, by reading | 0 | 0 |
| Programs with a `calc()` only running can settle, each run under the rule (`run-number-rule.ts`) | 53 run: 44 compile as before, 9 stop for another reason before the rule is asked, **0 stopped by the rule** | 19 run: 15 compile as before, 4 stop for another reason, **0 stopped by the rule** |
| Tests whose programs wrapped a comparison in `calc()` | 14 tests in 4 files (`log(calc(abs(a - b) < 0.001))`). **Changed** to the plain form | |

So in what we hold, the rule stops nothing that worked except those six lines and the
tests' own programs. The 13 programs that stop "for another reason" are fragments, programs
with imports the run couldn't reach, and older syntax: the rule was not reached in them.

## Checks

| Check | Result |
|---|---|
| `tests/calc-number.test.ts` | 49 of 49 |
| `tests/calc-merge.test.ts` | 77 of 77 |
| The playground on the dev site, rebuilt (`verify-playground.ts`) | 13 of 13: both rules in the error panel with their lines; a boolean in a path argument's `calc()` refused; a ternary that chooses a number draws; the page's compiler, diagnostics and formatter agree with the command line's |
| Full suite (`npm run test:run`) | 362 files, 12,591 pass. One test, `tests/playground-svg-file-view.test.ts` ("the view writes 200 lines as it opens…"), timed out at its 5 seconds in two runs made while the site was being rebuilt, and passed alone and in the run made after; it is a timing test and nothing here touches it |
| The two reviews | Note 04: one fault found and fixed (a style value swallowed the error), the message reworded, the docs text corrected |

Not checked: the VS Code preview (the `.vsix` needs a rebuild and an install).

## One thing left as it is, for you to know

**A boolean as a bare path argument still reads as 1.** `let flag = 1 > 0;` then `h flag`
draws `h 1`. The docs promise this ("Booleans" says `true` is 1 in arithmetic; "Arc Flags"
shows a boolean as an arc flag), so it is not a fault and it is not changed. What changed
is narrower: a `calc()` whose *result* is true or false. If you would rather a boolean
never stood for a number outside an arc flag, that is a separate decision about booleans,
not about `calc()`.

## The docs text, for your approval

`docs/syntax.md`: one sentence in "Expressions with calc()", one under the operator table,
and a new subsection, "What calc() gives back", before "calc() and the merge operator"
(note 02). Read it at http://localhost:3000/docs#syntax-what-calc-gives-back . Its review,
and the text as a before and after, are in note 04.
