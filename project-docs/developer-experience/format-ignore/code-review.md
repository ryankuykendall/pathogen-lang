# Code review: `// format-ignore`, the blank-line count, positions in a return's value

2026-12-17. One read-only pass by the code-reviewer agent over `src/language-services/formatter.ts`, `src/language-services/hover.ts`, `src/parser/ast-builder.ts` and the three test files. It had no file-write tool, so it ran the tests and read the code; it wrote no probes. Its "not run" findings were tried here.

## Findings and what was done

| # | Finding | Weight | Done |
|---|---|---|---|
| 1 | **A kept run found its end by offsets, and skipped any item that had no position.** `keptAsWritten`'s loop went on past an item whose `loc` was missing, so a statement with no position right after `// format-ignore-end` would have been skipped and lost. | should fix (a risk of losing text) | **Fixed.** The run now ends at the end comment itself, found among the list's items by its position (a comment always has one), or at the end of the list when there is no end comment. If the tree has an end comment and the list does not, nothing is kept and the items print the usual way. Every statement type in `ast.ts` does declare a `loc`, and no input was found that loses text with the old loop; the two checks at the end of every format (no word lost, no comment lost) would have refused such a result. The new code doesn't lean on that. |
| 2 | **CRLF:** a kept span might keep its `\r` while the rest of the file is written with `\n`. | should fix, if true | **Not a fault; pinned.** Every line of the result is stripped of trailing white space, `\r` included, so a CRLF file comes out LF throughout, kept code too, as it always has. Two tests (a kept statement, a kept pair). A tab-indented file has a test too. |
| 3 | **Tests missing for behaviour the code has:** a comment in the body of a loop or an `if` inside a text body; `// format-ignore` directly before a start comment; a comment inside kept text; a comment before a statement that doesn't parse. | should fix | **Added,** nine tests. The last one showed something worth knowing: a kept statement that is half typed comes back exactly as typed while the lines around it are formatted, because it is never reprinted. |
| 4 | **Hover parses the file on every hover** in a file that uses the comments. | suggestion | **Taken.** Only a hover on a line that holds the words parses anything. |
| 5 | **The hover's words** "down to its closing brace or semicolon" are wrong for a path command and an export. | nit | **Reworded:** "The whole statement is kept: before a `fn` or a loop, everything down to its closing brace." |

## Read and found sound by the reviewer

- `adjustParsedLocations`: the `seen` set stops a position moving twice; both callers pass a freshly parsed expression, so nothing already in file positions is reached; the only plain-number positions (`nameEnd`, `valueEnd`) are on a typed node and still handled; import hints don't occur in an expression.
- The blank-line count stops at the first line with anything on it, and is the same on a second format.
- `export` declarations start at `export` (`exportLoc`).
- When the tree's next statement and the list's disagree, the statement prints the usual way: nothing lost, nothing twice.
- A comment in a loop's header or between a switch's cases is excluded twice over (it isn't an item of a list, and its parent isn't a list).
- A file with no line break at its end.
