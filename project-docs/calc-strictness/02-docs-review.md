# 02: Review of the docs text for "`<<` can't be an operator of `calc()`"

2026-12-21. The content-reviewer agent's round table (UXD, UXE, PM, ID) over the changed
passages only: `docs/syntax.md` "Expressions with calc()" and the `<<` row of its operator
table, and `docs/path-blocks.md` "Concatenation (`<<`)". It read the text and the tests and
ran nothing.

**10 findings: 1 MUST, 5 SHOULD, 4 COULD. All 10 taken.** The text below is what awaits
your approval.

## MUST

| # | Finding | What was done |
|---|---|---|
| 1 | "Never inside `calc()`" (the table) and "never inside `calc()`" (path-blocks) are false as worded: `calc((a << b).length)` has `<<` inside it and is allowed. | The table: "Can't be an operator of `calc()`". Path-blocks: "Write `<<` on its own, not as an operator of `calc()`". |

## SHOULD

| # | Finding | What was done |
|---|---|---|
| 2 | The plainest fix was never shown: name the join, then read from the name. | The section now leads with it: `let corner = top << side;` then `h calc(corner.length / 2)`. The parenthesised form comes second, as the one-line form. |
| 3 | The error message was too long, and "use that name in calc() if it is a number" left out the common case, a joined path. | **The message is the reviewer's, nearly as given:** `'<<' can't be an operator in calc(). Write it on its own first, as in \`let joined = first << second;\`, then use a number in calc(): the name itself if it is a number, or one read from it, as in calc(joined.length)`. The compiler, the tests and the docs' quotation changed together. |
| 4 | The reasons conflicted: "would still be handed what the `<<` made" reads as "the trouble is a non-number", and a worker on `reduce` makes a number and is refused too. | Said once: "The rule is about the operator, not about what it makes", with the two cases under it (parentheses alone; a `<<` that makes a number). |
| 5 | Too much for its place: about 40 lines between `calc()`'s introduction and "`calc()` computes on values". | One sentence and a link stay there. The rest is a subsection after the operator table, "calc() and the merge operator". The `reduce` case is in "Applying workers", beside the example that section already had, with a link back. |
| 6 | `calc(lengthOf(top << side) * 2)` reads as a built-in; a reader would paste it and get an error. | "A join passed to a function of your own that returns a number. With `fn lengthOf(shape) { return shape.length; }` in your program, …" |

## COULD

| # | Finding | What was done |
|---|---|---|
| 7 | The operator table can stay under "Expressions with calc()", with a line saying whose operators they are. Check `&&`, `||` and `!` in a path argument's `calc()` first. | Checked (`M 0 0 L calc(1 > 0 && !(2 > 3) \|\| 1 == 2 ? 5 : 6) 0` draws `L 5 0`). The line: "These are the operators of any expression, not only of `calc()`. `<<` is the one `calc()` refuses." |
| 8 | "Putting that chain in `calc()`": one `<<` is not a chain; and a joined path was called a "merge". | "join" for path blocks throughout. |
| 9 | "The error is reported as the program is read, so it names the line even inside a function that nothing calls" explains the compiler, not what the reader sees. | "You get this error wherever the `calc()` is written … even in a function that nothing calls, and the editor underlines the spot." |
| 10 | In path-blocks, one comment sat a column to the right of the one above it. | One space removed. |

## The text, for your approval

| Where | Before | After |
|---|---|---|
| `docs/syntax.md`, "Expressions with calc()", after "`calc()` is accepted there too, but not required." | Nothing about `<<` | "`calc()` is for arithmetic. It takes every operator in the table below except `<<`: see calc() and the merge operator." |
| The operator table's `<<` row | "Merge (…) — or apply a worker function …" | The same, and "Can't be an operator of `calc()`: see below" |
| Under the table | "Operator precedence follows standard mathematical conventions." | Before it: "These are the operators of any expression, not only of `calc()`. `<<` is the one `calc()` refuses." |
| A new subsection, "calc() and the merge operator" | (none) | The rule; the named form; the error, quoted; where you get it; "about the operator, not about what it makes" with its two cases; the two forms that work |
| "Applying workers (`<<`)" | (no mention of `calc()`) | "A worker is applied on its own, never inside `calc()`, even when the result is a number: … Name the result, as `total` is above, and write `calc(total / 2)`." |
| `docs/path-blocks.md`, "Concatenation (`<<`)" | Four examples written `calc(a << b)` | Written `a << b`; and one sentence: write `<<` on its own, not as an operator of `calc()`; to use a number from a joined path, name the join and read from the name, or read it from the join in parentheses |

Read it on the dev site: http://localhost:3000/docs#syntax-calc-and-the-merge-operator
and http://localhost:3000/docs#path-blocks-concatenation
