# 04: The two reviews of "`calc()` works out a number or an angle"

2026-12-21. A code review of the change (the code-reviewer agent, read-only, nothing run)
and a content review of its docs text (the content-reviewer agent's round table: UXD, UXE,
PM, ID). Both were of the first version of note 03's rule. What follows is what each found
and what was done; the docs text at the end is what awaits your approval.

## The content review: 10 findings (3 MUST, 5 SHOULD, 2 COULD), all taken

| # | Finding | What was done |
|---|---|---|
| 1 MUST | **"`true` is not 1" contradicts the same page.** "Booleans" says "`true` is `1`", shows `true + 1; // 2`, and a test pins `calc(true + 1)` as 2. | Reworded to what is true: a true or false counts as 1 or 0 in arithmetic, so `calc(isWide + 1)` is a number, but the result of `calc()` can't be true or false. The same mistake in a code comment is fixed. |
| 2 MUST | **"Write it without calc()" is wrong for several cases.** For a list handed to a path command, taking `calc()` away gives another error. | **The message changed:** `calc() works out a number or an angle, and this gives true or false. If that is the value you want, leave out calc(); if you want a number, give calc() one`. |
| 3 MUST | "The fix is the message's last sentence" holds only for the comparison. Without `calc()`, `let half = calc(sizes)` leaves a list, not half of anything. | Each example has its own fix: `let fits = wide > 100;` for the comparison, `calc(sizes[0] / 2)` for the list. |
| 4 | "a key an object doesn't have": in a path argument that gives an older message, "Cannot use null as a path argument". | The example is dropped from the docs. (In a value position it does give this rule's message, "this gives null"; a test holds both.) |
| 5 | "a comparison … belongs in a ternary's test" is too narrow (`calc(one(3 > 2) + 1)` works), and "`<<` is refused" hides `calc((top << side).length)`. | The reviewer's sentence: the result must be a number or an angle, so a comparison can't be the result, though it can be a ternary's test; `<<` can't be an operator of `calc()` at all. |
| 6 | "is a compile error", then "as the program runs", with nothing tying the two to the two kinds of message. | "is an error"; the reading bullet ends "These errors start `Parse error at line …`", the running bullet "These errors start `Line …`, and appear only if that `calc()` runs." |
| 7 | `h calc(isWide ? 1 : 0)` draws a line 1 long. | `h calc(isWide ? 80 : 40)`. |
| 8 | The reading bullet left out a ternary's and a switch's choices. | Added, with `calc(wide > 100 ? 'wide' : 4)`. |
| 9 | The subsection's first sentence nearly repeated the section's. | The section's is cut to one clause and two links. |
| 10 | "The message names what calc() was handed: …" read as the whole list. | "such as". |

Its answers to the questions put to it: the purpose is clear; the reading and running
split is good once tied to the two prefixes; keep two subsections, the general rule and
then the `<<` case, in that order.

## The code review: one fault, two things to tell you, small gaps

| # | Finding | What was done |
|---|---|---|
| 1 | **A style value swallowed the new error.** `stroke-width: calc(size);` with `size` text used to become the text; with the rule, the throw was caught, the raw text `calc(size)` kept, and the style checker then said something else. The same for `stroke: calc('red')`, which the builder refuses and the style parse turned into "not an expression". | **Fixed.** The rule's error is one a style value lets through (`CalcNotANumberError`, and `BuildRuleError` for what reading finds), placed at the value: `Style value for "stroke-width": calc() works out a number or an angle, and this gives text. …`. A CSS `calc(100% - 4px)` still gets the style checker's own message, as before. |
| 2 | **In a path argument, `h calc(flag)` is now an error and `h flag` still draws `h 1`,** and the message said "Write it without calc()", which leads there. | The message no longer says that (above). `h flag` drawing `h 1` is what the docs promise ("Numeric Equivalence", "Arc Flags"), so it is left, and tested as unchanged. |
| 3 | A `${calc('a')}` in a style value said "could not parse template fragment"; a `${calc(word)}` there carried a second, wrong position inside the message. | Both now carry the rule's words at the value, by the fix for 1. |
| 4 | A path a function returns, a CSS variable, a gradient, a pattern, a mask, a marker and a filter all read "a value that is not a number". | Each has its word. |
| 5 | Test gaps: style values; a bare boolean pinned; `calc(yes + 1)`; a number that isn't finite. | Filled: 49 tests in `tests/calc-number.test.ts`. |

No fault found in: what counts as a number (nothing a program relied on is refused; a
number that isn't finite is still a number and still gets its warning where it is used);
the reading half (no false positive: every kind it refuses can never be a number); the
lenient build for the editors; the positions of the running errors.

## The docs text, for your approval

All in `docs/syntax.md`. Read it at http://localhost:3000/docs#syntax-what-calc-gives-back

| Where | Before | After |
|---|---|---|
| "Expressions with calc()", after "`calc()` is accepted there too, but not required." | Nothing | "`calc()` works out a number or an angle; anything else is an error. See What calc() gives back and calc() and the merge operator." |
| Under the operator table | "Operator precedence follows standard mathematical conventions." | Before it: "These are the operators of any expression, not only of `calc()`. Inside `calc()` the result must be a number or an angle, so a comparison or a logical operator can't be the result, though it can be a ternary's test. `<<` can't be an operator of `calc()` at all." |
| A new subsection, "What calc() gives back" | (none) | The rule and where it holds; three working lines (`half`, `quarter`, `gap`); the comparison as an error, with the message; what is found by reading and what by running, and how each message starts; a true or false counts in arithmetic but can't be the result |
| "calc() and the merge operator" (note 02) | As reviewed in note 02 | Unchanged |
