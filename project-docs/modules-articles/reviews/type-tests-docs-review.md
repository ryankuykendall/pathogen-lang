# Review: the type tests' docs (2026-12-16)

What was reviewed, all new writing:

- `docs/stdlib.md`, the new section "Type Tests";
- `docs/data-import.md`, two bullets that now point at it ("A key that isn't there reads as `null`", "An empty cell is still `null`");
- `docs/syntax.md`, "Logical Operators": one sentence, "When the cell must be a number…";
- `website/blog/one-chord-box-twelve-keys.md`: the paragraph "A JSON `null` arrives as Pathogen's…".

Reviewer: the content-reviewer agent (four personas, one synthesis), told the facts the tests prove so it would spend its time on the writing. Thirteen findings; all thirteen taken, one in a different form from the one suggested.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | must | The link `[data file](#data-import)` has no target; headings carry the page's prefix. | `#data-import-data-imports`, as the other pages link it. |
| 2 | must | "`fret != null && fret > 0` passes a `null`" reads as if it lets the null through. | "stops at a `null`, but lets a string or a list on to the comparison, which then stops the program". |
| 3 | should | The trap a CSV reader needs: one word in a column (`x`, `N/A`) makes every cell of it a string, so `isNumber` is `false` on every row and nothing draws, with no error, where `> 0` would have stopped. | A bullet in the section, "If nothing draws, look at the column", and a sentence in data-import's own bullet about such columns. Checked first (`tmp/modules-articles/b1/probe/kinds-docs-example.ts`), and now two tests: the column is all strings; declared a `Number`, the import says `x in fret isn't a number. Fix the cell, or empty it.` |
| 4 | should | The example held only `null` and numbers, so `!= null` would have done as well, though the sentence before it promised "a word". | The list is `['x', 3, 2, 0, 1, 0]`, "as chord charts write it". The test for the example also runs it with `fret != null` and expects the error. |
| 5 | should | "string" meant two things: the loop variable sat in the section that defines `isString`, and the post's "a string that isn't played" read as the type. | The docs' loop variable is `index`. The post says "a guitar string marked `null`" and "the entry holds a number" (it is a JSON list, not a cell). |
| 6 | should | `calc()` isn't needed inside `circle(…)`. | Removed: `circle(20 + index * 12, 20 + fret * 16, 4);`. |
| 7 | should | The `isInteger` row said "nothing after the decimal point" and then listed `2.0`. | "a whole number: `6`, `-2`, `2.0`". |
| 8 | should | `isNumber(value) && !isInteger(value)` is also `true` for `NaN` and `Infinity`. | The two bullets are one, and it says so. |
| 9 | should | The opening said "none is an error whatever it is handed" and the last bullet listed errors; its quoted message fitted only one of its two examples. | The opening says "answers `true` or `false`, whatever the value is". The bullet about the number of arguments is gone from the page: every function refuses the wrong number of arguments, and the tests still hold the message. |
| 10 | should | Order: what a reader with a data file needs first, the edge cases after. | Ask for the type you need; the column trap; the missing key; one type per value; integers, `NaN` and `Infinity`; ranges and `isObject`; `PI`. |
| 11 | consider | `12%` was listed as a number, but a `12%` cell of a CSV file is text. | Dropped from the row. (The reviewer's other suggestion, `1e3`, isn't a number Pathogen programs can write: it is a parse error. Found by the tests.) |
| 12 | consider | The `isObject` row promised too much ("one read from a data file": a CSV import is an array) and lacked the "plain" the bullet used. | "a plain object: one written with `{ }`, an object in a JSON or YAML file, or a row of a CSV file". |
| 13 | consider | One verb for what `&&` does with its right side; "the check and the number" to "the check and the comparison"; the new sentence in syntax.md in a paragraph of its own. | All three. The post now says "is worked out only when the first passes", as the docs do. |

Not taken from the reviewer's closing remark: adding `[].first` to the `isNull` row. The row says `null`; where a `null` comes from is the Null section's subject.

## Still to be read by the user

The docs rule: the user sees the outcome and approves the docs text before a commit. The text is in `docs/stdlib.md` under "Type Tests".
