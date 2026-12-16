# Review: the docs for `&&`, `||` and `!` (docs/syntax.md, "Logical Operators")

2026-12-16. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of the passages added to `docs/syntax.md` for the
logical-operator fix: three rows of the operators table, one sentence under "Null →
Truthiness", and the new text of "Booleans → Logical Operators". Scope was those passages
only. Eight findings and three further notes in one message. All eight were taken (one
in part); two of the three notes were taken.

**For the user's approval before a commit:** the text as it stands now is in
`docs/syntax.md` under "### Logical Operators".

## What the reviewer found right

"Mostly accurate and well built." "Counts as true / counts as false" is the right plain
wording and was consistent but for one sentence. Both cross-links resolve.

## Must fix

| # | Finding | What changed |
|---|---|---|
| 1 | **The trap with no error was buried.** A reader from JavaScript or Python writes `row.name \|\| 'untitled'` for a fallback; here it is `true`, and a label made from it prints "true". The sentence saying so came last in a paragraph, after an aside about functions. | A paragraph of its own, in bold, right after the first examples: the result is `true` or `false`, "unlike JavaScript and Python", `name \|\| 'untitled'` is `true`, and the two conditionals to write instead (one replaces only a missing value, one anything that counts as false). The first example is marked `// true (in JavaScript: 'yes')`. |

## Also taken

| # | Finding | What changed |
|---|---|---|
| 2 | **A zero angle counts as false,** and the list didn't say so. | "zero (`0`, or a zero angle such as `0deg`)". Tests for `0deg` and `0%`. *In part:* the reviewer also wanted "`NaN` counts as true, unlike JavaScript"; left out, since a formula's `NaN` is a warning's business (docs/debug.md) and one more exception here costs more than it gives. |
| 3 | **"An empty array included":** Python's readers expect `[]` and `{}` to be false, and a data file often holds an empty list. | "An empty array or object counts as true too, unlike in Python; to ask whether a list has anything in it, write `rows.length > 0`." A test for `{}`. |
| 4 | **"Take it the same way" was vague,** and its example, `x && x > 0`, teaches a test that also stops at 0. | "count `null` as false too", with `x != null && x > 0` and why it is no error. |
| 5 | **The error's text wasn't quoted** (readers search for it; "arithmetic" doesn't obviously cover `>`), the wrong order wasn't shown, and "a table" linked nowhere. | The message is quoted; `row.fret > 0 && row.fret != null` is shown as the same error; a missing key and an empty CSV cell are named as the gaps, with a link to "How cells are read"; and "test for a gap with `!= null`, not with the value itself". |
| 6 | **The example said "a table that has gaps" over `let fret = null;`.** | `let row = { string: 6 };  // a row with no fret`, and `row.fret` throughout. |
| 7 | **The table's rows:** only one linked, and "its value" was vague. | The three rows as proposed: "And", "Or" (with "gives `true` or `false`, not one of its sides"), "Not: `true` when the value after it counts as false". |
| 8 | **The words a reader searches for** ("truthy", "falsy", "short-circuiting") were nowhere in the new text; the function aside came before the main point. | Each named once, in brackets or quotes. The function sentence is the section's last. |
| note | **`&&` binds tighter than `\|\|`** wasn't said. | One sentence, with `a \|\| b && c`. |
| note | **docs/data-import.md's CSV section** tells readers to check a gap first, and could show the one-condition form. | A sentence there, with a link. |

## Not taken

| Note | Why |
|---|---|
| The older sentence "`null == 0` evaluates to `0` (false)" under "Null → Equality" may be out of date (it logs `false`). | Outside this change's passages, and that page's older text wasn't reviewed. Worth a line in a later pass over the page. |

## Tests

Every statement of the new text is pinned in `tests/logical-operators.test.ts`: the
values that count as false and true (29 rows, each checked through `if`, `!`, `&&` and
`||`), the fallback's two conditionals, the row with no fret in both orders, the binding
of `&&` over `||`, and the skipped side.
