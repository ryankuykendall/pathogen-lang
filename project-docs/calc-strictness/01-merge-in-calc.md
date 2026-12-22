# 01: `<<` is never an operator of `calc()`

2026-12-21. Built locally, not committed. The docs text below needs your approval.

## What you reported

Reading the published box post (part 5 of "A Kit and a Table") you found:

```
let upper = calc(start << across << down.rotate(90deg));
let lower = calc(back.rotate(180deg) << up.rotate(270deg));
```

and said it should be an error: `calc` was never meant to carry `<<`, with one exception, a
`<<` in parentheses that a number is read from, as in `calc((start << across).length)`.
You were also worried that `calc` isn't strict enough, and that our published examples
don't model strict use.

## Why the post had it

| Where | What it said | Since |
|---|---|---|
| `docs/path-blocks.md` "Concatenation (`<<`)" | All four examples written `calc(a << b)` | February 2026 (`b269412b`), when every operator needed `calc` |
| `docs/syntax.md` "Expressions with calc()" | Its operator table lists `<<` | The same |
| `tests/path-blocks.test.ts` | Twelve concatenation tests written `calc(a << b)` | The same |
| The box kit | Copied from the docs | 2026-12-18 |
| The box post's prose | "A chain of `<<` is an expression, so it goes in `calc(…)` too." | 2026-12-18, written to answer a review finding that asked for the `calc` to be explained |

`let upper = start << across;` has always worked. Nothing needed the `calc`. In a value
position `calc(x)` handed back whatever `x` was (`probe-forms.ts`): a path block, a style, a
string, a list, a boolean. Only a path command's argument required a number.

## The rule, as built

| Program | Before | After |
|---|---|---|
| `calc(a << b)`, in a `let`, a `return`, a condition, a loop, an argument, a template, a path argument | Compiles | Compile error at the merge |
| The same inside a function nothing calls | Compiles | The same error (it is reported as the program is read) |
| `calc((a << b))`, `calc((a << b) == c)`, `calc((a << b) ? 1 : 2)` | Compiles | The same error: parentheses alone don't make a merge a number |
| `calc((a << b).length)`, `calc(lengthOf(a << b) * 2)`, `calc([a << b][0].length)` | Compiles | Compiles: a number is read from the merge |
| `a << b` with no `calc` | Compiles | Unchanged |
| The editor | No mark | The same message, at the same place |

| `calc(switch (kind) { case 1 { a << b } default { a } })` | Compiles | The same error: an arm's value is the switch's, which is `calc`'s |
| `calc(sizes.reduce(0) << add)`, a worker applied to `reduce`, which does make a number | Compiles | The same error. It goes in a `let`, and `calc` takes the name |

The message, as shortened by the docs review (`02-docs-review.md`): `'<<' can't be an
operator in calc(). Write it on its own first, as in \`let joined = first << second;\`,
then use a number in calc(): the name itself if it is a number, or one read from it, as in
calc(joined.length)`

A first version let `calc((a << b))` through, because it went by parentheses. The code
review showed why that was wrong (below), and the rule now goes by what `calc` would have
to work with: its whole value, or an operand of its arithmetic, a comparison, a sign, a
ternary's three parts or a switch arm's value.

**The `reduce` case is the one place the rule costs something,** and it follows your
words ("'<<' should never be an operator that calc can work with"): `sizes.reduce(0) <<
add` is a number, parentheses don't help, and there is no member to read, so it takes a
`let`. The docs say so with an example. If you would rather allow that one form, it can be
told apart exactly (a `<<` whose left side is `.reduce(x)` with no block).

## What the code review found, and what was done

| # | Finding | Done |
|---|---|---|
| 1 | **Format Document removed parentheses the rule needed.** `h calc((a << b).length)` became `h calc(a << b.length)`, an error. | Fixed in the formatter, and it was an older fault than this change: see the next section. |
| 2 | An editor's analysis of a file with one refused line came back empty (no completions, hover or rename), and the font-move code had no catch. | A lenient build (`buildASTLenient`, used by `parseLezer`) lets the rule through; `parse()` and the diagnostics still report it. |
| 3 | Style values skip the rule. | Left: `stroke-width: calc(1 << 2)` and `${calc(a << b)}` in a style value both stop with other messages (the angle-bracket allow-list; "could not parse template fragment"). |
| 4 | A call's argument in a path argument reported its column a space or more to the left. | Fixed (`parseFunctionArgs` keeps each argument's real start). |
| 5 | Test gaps. | Filled: 77 tests in `tests/calc-merge.test.ts`. |
| 6 | (Second pass, on the rework: approved.) A switch arm still handed a merge to `calc`. | Refused now, as above. |
| 7 | (Second pass.) The message and docs said `<<` "merges or joins", which is wrong for a worker on `reduce`. | Reworded; the docs have the `reduce` example. |
| 8 | (Second pass.) With the parentheses kept, a statement that starts with `(` straight after a path command is read as that command's argument once Format Document takes the command's `;` away. | The formatter keeps the `;` there. The wider fault (a call on the next line) is the backlog's "A path command swallows a call on the next line", which now records this. |

A second thing found building it: **a `return`'s value, an `if`'s condition, a `for`'s list
and a template's `${}` are each parsed on their own, and any error the builder raised
inside one was dropped** (the value became `null`, the condition `true`). The new rule's
error is carried through and placed (`BuildRuleError`). Every other builder error inside
one of those is still dropped, as before: that is an older fault, on the backlog.

## A formatter fault this turned up (fixed)

Format Document changed what a program means when an operator expression in parentheses was
followed by `.name`, `[i]` or `.method()`:

| Written | Format Document wrote | What that means |
|---|---|---|
| `(a << b).length` | `a << b.length` | An error: a path block merged with a number |
| `(a << b).reverse()` | `a << b.reverse()` | Compiles, and draws something else |
| `(first ? a : b).length` | `first ? a : b.length` | Compiles, and is a different value |
| `(a ? b : c) ? d : e` | `a ? b : c ? d : e` | Compiles, and is a different value |

It now keeps those parentheses (`formatReceiver`, and a ternary used as a ternary's test).
`scan-receivers.ts` found 8 repository programs with such a shape (four of post 11's
samples, one docs example, one in `docs/textblock.md`, two in the TextBlock post), none of
them formatter-clean before, and none in the 237 stored workspaces. So the fix changes no
file that was clean.

## How widespread the `calc` use was

`scan-calc.ts`, over 1,690 repository programs and the 237 stored workspaces of the
2026-12-16 export:

| What is inside a `calc()` used as a value | Repository | Stored workspaces |
|---|---|---|
| Arithmetic | 2,920 | 2,020 |
| A name with a member, an index or a call after it | 94 | 19 |
| `<<` | 18 (the box post, its samples, the docs section) | 0 |
| A ternary | 17 | 0 |
| A parenthesis | 14 | 14 |
| A name alone | 8 | 1 |
| A comparison (a boolean) | 6, in two of post 11's samples | 0 |
| A sign | 2 | 3 |

No stored workspace in that export is broken by the new rule. All 18 uses in the repository
are gone; the one left is the docs' own example of the error.

`audit-calc-values.ts` was to count what each `calc()` handed back when the programs ran
(it needs one temporary line in the evaluator, since removed). It was stopped after an
hour without finishing: some programs in `project-docs/` take minutes each. It is kept for
a run over the blog samples and stored workspaces alone, if the second rule goes ahead.

## What changed

| File | Change |
|---|---|
| `src/parser/ast-builder.ts` | The rule (`MERGE_IN_CALC_MESSAGE`, `mergeOperatorOf`, `refuseMergeInCalc`), `BuildRuleError`, `buildASTLenient`, the column fix |
| `src/parser/lezer-expression.ts`, `src/parser/index.ts` | A rule error passes up through an expression parsed on its own; `parseLezer` is lenient |
| `src/language-services/formatter.ts` | `formatReceiver`; a ternary as a ternary's test |
| `tests/calc-merge.test.ts` | New, 77 tests |
| `tests/path-blocks.test.ts` | The twelve concatenation tests, without `calc` |
| `docs/syntax.md` | A sentence in "Expressions with calc()"; the operator table's `<<` row and a line under the table; a new subsection, "calc() and the merge operator"; a paragraph in "Applying workers" (the text and its review: `02-docs-review.md`) |
| `docs/path-blocks.md` | "Concatenation": four examples without `calc`, and a sentence on the rule |
| `website/blog/samples/post68/` (four files) | Seven lines without `calc`; the drawings are the same bytes |
| `website/blog/a-box-that-fits-its-plywood.md` | The listing's three lines; the false sentence removed |

Checks:

| Check | Result |
|---|---|
| `tests/calc-merge.test.ts` | 77 of 77 |
| Full suite (`npm run test:run`) | 361 files, 12,542 pass |
| `check-links`, after the docs changed | 67 pages, 2,282 links, 0 broken |
| The box post's page check (`b5/verify-post.ts`) with its kit changed | 103 of 103 |
| The playground on the dev site, rebuilt (`verify-playground.ts`) | 9 of 9: the error panel shows the whole message and its line for a `let` and for a function nothing calls; `calc((a << b).length)` and a bare chain draw; the page's own compiler, diagnostics and formatter agree with the command line's |
| The box post's four drawings after the samples changed | The same bytes |

Not yet done: the VS Code preview (the `.vsix` carries its own copy of the compiler and
needs a rebuild and an install to pick the rule up); your approval of the docs text
(`02-docs-review.md`); the CHANGELOG entry.

## Decided, 2026-12-21

**Should `calc()` have to produce a number (or an angle) wherever it is written?** You
answered "Yes, this" to the first of three choices (the others: allow a boolean too; stop
at the `<<` rule). Built the same day: `03-calc-gives-a-number.md`.

**The `reduce` case** (`calc(sizes.reduce(0) << add)` is refused though it would give a
number): you answered that `<<` "is not a native operator inside of calc() in the same way
that +, -, *, /, % etc are", so that is not a `calc()` expression. It stays as built.

One thing to be exact about, since you put it as "not a complete BinaryExpression": in the
grammar `a << b` *is* a `BinaryExpression` node, the same kind of node as `a + b`, with
`<<` as its operator. The rule doesn't come from the grammar. It is a check made on the
tree after parsing: an operator list for `calc()` that `<<` is not on. If you would like
the grammar itself to say so (a node of its own for `<<`, so that "a merge is not
arithmetic" is a fact of the syntax and every tool that reads the tree sees it), that is a
larger change, to the grammar, the AST and everything that walks either. It is not needed
for the rule to hold.
