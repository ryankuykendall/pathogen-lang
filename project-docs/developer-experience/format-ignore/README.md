# `// format-ignore`: code the formatter leaves as written

Built 2026-12-17. The contract is `docs/syntax.md`, "Keeping code as you wrote it: `// format-ignore`". The story of why is in `project-docs/modules-articles/` notes 29 and 30 and the friction log there (entries 64, 84 to 90).

## What was asked

The user, 2026-12-17, looking at the cross-stitch post's heart (made eleven squares wide only so that its rows would stay one to a line):

> Should we consider adding something like 'prettier-ignore' in order to ensure that code formating for a given block or statement is skipped by our formatting tools? That might be something useful to land for this release as a 'learning' from the process of writing these domain specific posts.

Then, the same day: the words are `// format-ignore`; both reaches (the next statement, and a pair around a run of statements); build it before the box post; no push until it is built and the recent posts use it where it helps.

## What was built

| Comment | Keeps |
|---|---|
| `// format-ignore` | the next statement, whole |
| `// format-ignore-start` … `// format-ignore-end` | everything between the two, as one piece; with no end, to the end of the block |

- On a line of its own, with exactly those words. Between statements and between the items of a text body.
- An ordinary comment anywhere else: at the end of a line of code, with words after it, between the cases of a `switch`, an end with no start.
- Kept code moves with its block: the first line takes the new indentation and the rest shift by the same amount.
- Hover says what a working comment keeps, in the playground and in VS Code.

## How it works

`src/language-services/formatter.ts`. The formatter already printed a statement from its source text when it held a comment the AST had no place for (`verbatimSpans`). The new comments use the same printer (`sourceText`):

1. `ignoreDirectives()` walks the Lezer tree for comments that match, are alone on their line, are kept by the AST as items of a list, and sit in a statement list or a text body. For `// format-ignore` it takes the next sibling that is not a comment. For a start comment it takes every sibling down to the end comment, or the last one.
2. The two list printers (`formatStatements`, `formatTextBodyItems`) ask `keptAsWritten()` at each item. A start comment prints its whole span and skips to its end comment. `// format-ignore` is carried to the next statement, which is printed from its span if it starts inside the span the tree found; if the two disagree the statement is printed the usual way, so nothing can be lost.
3. The two checks that already guarded every format still run on the result: no word lost, no comment lost or reordered.

## Three faults found on the way, and fixed

| Fault | Found how | Fix |
|---|---|---|
| A blank line inside a body became a blank line after it, one more on each format, up to two | formatting a kept statement that held a blank line | `countBlankLinesBetween` counts only the blank lines directly above a statement |
| An error inside a `{\|…\| }` block that is part of a `return` named a line counted from the `return` | one published sample stopped being formatter-clean under the fix above, because its blank lines were being read from the top of the file | `adjustParsedLocations` (`src/parser/ast-builder.ts`) moves every position under a value, not only those under an object with a `type` |
| A statement with no semicolon, followed by a comment, gained a blank line on each format | a test of the new comment in a file with a missing semicolon | the text printed as written is trimmed of the line breaks the recovering parser gives it |

One fault found and not fixed: VS Code's Format Selection (backlog, Bugs).

## What was measured

| Check | Script | Result (2026-12-17) |
|---|---|---|
| Published samples: clean before, not clean now | `compare-with-head.ts` | 0 of 366 programs. 212 are clean with the working formatter and 210 with the committed one: the two between are the two samples that now use the comment. 27 are written differently by the two: those two, and 25 older samples that were not clean before. None is unstable on a second format. 0 of the 165 recorded clean on 2026-12-15 lost |
| Playground: Format Document, a second format, same drawing, three hovers, no hover on an ordinary comment | `verify-playground.ts` (dev stack) | 13 of 13 |
| VS Code's bundled language server, in the editor's protocol: formatting, formatting again, hovers | `verify-language-server.ts` (after `npm run build:vscode`) | 13 of 13 |
| Unit tests | `tests/language-services/formatter.test.ts`, `hover.test.ts`, `tests/errors.test.ts` | 647 pass in the three files, 99 of them new; full suite 359 files, 12,370 tests |

`compare-with-head.ts` writes the committed formatter beside the working one for the length of its run and removes it. It runs the committed formatter on the working parser, so its second witness is the list of clean programs recorded in `../formatter-short-lists/after.json`.

Not checked: VS Code's own window (the Format Document command and the hover box). The server it runs and the bundle it carries were.

## Where the posts use it

- **"A Sampler from a Thread List"** (post66): the alphabet in `parts/motifs.pathogen`, seven rows to seven lines for each of 26 letters (`project-docs/modules-articles/b3/alphabet-rows.ts` wrote it). Not the hearts: the first pass put the comment on all three, and the review showed it did nothing there (their rows are 13 characters as written, which the formatter leaves one to a line).
- **"A Weaving Draft Is Three Lists"** (post65): the one draft's two yarns as two rows.
- The rule for when a sample may use it: `website/guidelines/code-example-guidelines.md`, section 6.
