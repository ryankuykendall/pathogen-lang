# Note 30: `// format-ignore` is built, and used in two posts

2026-12-17. Follows note 29, where the comment was proposed and two choices were asked.

## Your answers

1. **The words:** `// format-ignore`.
2. **The reach:** both. The next statement, and a pair around a run of statements.
3. **Build it before the box post:** yes.
4. **The push:** "Let's hold off on pushing until we get format-ignore implemented, and we update the recent blog posts to use it where it will be most useful and bring clarity."

Nothing is committed and nothing is pushed.

## What a writer of Pathogen gets

| | Before | Now |
|---|---|---|
| A list that is a picture (rows of text) | Packed several rows to a line, or put on one line. The only way out was to make each row longer than 12 characters | `// format-ignore` on the line above keeps it as typed |
| A table (a list of objects, one row each) | Each object spread over a line for each key | The same comment |
| A run of statements laid out in columns | One statement to a line | `// format-ignore-start` … `// format-ignore-end` |
| Knowing whether the comment is working | | Hover over it: a comment the formatter acts on says what it keeps, in the playground and in VS Code; one that is misplaced or misspelled says nothing |

The pair's words are mine (`-start` and `-end` on the words you chose); say if you want others. The rules, in the docs' own words, are in `docs/syntax.md` under Comments: "Keeping code as you wrote it: `// format-ignore`".

Two limits worth knowing:

- **A path command is a statement.** `// format-ignore` before `M 0 0 L 10 10` keeps only the `M 0 0`. A line of commands needs the pair.
- **Between the cases of a `switch` the comment is ordinary.** It goes before the `switch`, or inside a case.

## Where the posts use it

| Post | Where | What it does |
|---|---|---|
| A Sampler from a Thread List (part 3) | the alphabet in `parts/motifs.pathogen` | Each of the 26 letters is seven rows on seven lines and reads as a letter. Before, a letter was four rows on one line and three on the next. The post shows the letter A and explains the comment there |
| A Weaving Draft Is Three Lists (part 2) | the second sample's two yarns | Two rows, as the yarn list's rows they stand in for, in place of twelve lines. The post shows them just above the CSV file that has the same two rows |
| One Chord Box, Twelve Keys (part 1) | nothing | Its lists are data, and the formatter writes them well |
| One Guest List, Every Place Card (part 4) | nothing | The same |

**The hearts do not carry it, and I first put it there.** The heart you were looking at is eleven squares wide, so each row is 13 characters as written, one over the length under which the formatter packs. The formatter already leaves it one row to a line. My first pass put the comment on all three hearts "for consistency", with a sentence in the post saying Format Document would pack them. The review worked out that it would not. The comment came off the hearts; the post says the heart's rows are long enough to be left alone; and the sample guideline now has the test that would have caught me: take the comment out, format, and if nothing moves, leave it out.

**I did not shrink the heart back.** It was widened to eleven squares to dodge the formatter (note 27). It could now be any width, but a narrower heart changes three drawings, two screenshots, the chart's arithmetic (375 stitches, the key's counts) and several sentences of a post that is already committed, for a heart that is no better. Say if you want it.

Every drawing in both posts is the same as before, byte for byte.

## Three old faults found on the way, and fixed

| Fault | What you would have seen | Fix |
|---|---|---|
| A blank line inside a body became a blank line after it | Format a file with a blank line inside a function: a blank line appears after the function's closing brace. Format again: a second one | The blank lines counted between two statements are the ones directly above the second |
| An error inside a `{\|…\| }` block that is part of a `return` named the wrong line | `return list.map() {\|value\| … }` with a mistake on the file's line 5: "Line 4" | The block's statements now carry positions in the file, not counted from the `return` |
| A statement with no semicolon, followed by a comment, gained a blank line on each format | The same growing gap | Trimmed |

The second is a compiler fault, not a formatter one. I found it because one published sample stopped being formatter-clean under the first fix: its blank lines had been read from the top of the file all along.

**One fault found and not fixed:** VS Code's Format Selection answers with the formatted file's lines at the selection's line numbers, which are the wrong lines whenever formatting changes a line count above the selection. Read in the server's code; not reproduced in VS Code. It is on the backlog under Bugs. Format Document is not affected.

## Reviews

- **Code** (`project-docs/developer-experience/format-ignore/code-review.md`): five findings. One was a real risk: a kept run found its end by positions and would have skipped a statement that had none. It now ends at the end comment itself. Nine tests were added for cases the reviewer named. One finding (CRLF) was not a fault and is pinned by tests.
- **Writing** (`reviews/format-ignore-docs-and-posts-review.md`): eleven findings, ten taken and one moot. The must was the heart, above.

## Checks

| Check | Result |
|---|---|
| Formatter, hover and error tests | 647 pass in the three files; 99 of them are new |
| Full suite | 359 files, 12,370 tests pass (7 skipped, 1 todo, as before) |
| Published samples, committed formatter against the working one (`compare-with-head.ts`) | 366 programs; none that was clean is changed; none unstable on a second format |
| Playground on the dev stack (`verify-playground.ts`): Format Document, a second format, the same drawing, three hovers, no hover on an ordinary comment | 13 of 13 |
| The language server the VS Code extension bundles, in the editor's protocol (`verify-language-server.ts`) | 13 of 13 |
| `format:samples`, `compile:samples`, `validate:samples` for posts 65 and 66 | clean; drawings unchanged; 0 warnings |
| The cross-stitch post on the dev site (`b3/verify-post.ts`) | 38 of 38 |
| The weaving post (`b2/verify-post.ts`) | 37 of 37 |
| The place card post (`b4/verify-post.ts`) | 44 of 44 |
| Four earlier posts that quote compiler messages (a1, a3, a6, b1) | 13 of 13, 21 of 21, 22 of 22, 32 of 32 |
| Links (`check-links`, after the last site build) | 2,200 checked, 0 broken |

**Not checked:** VS Code's own window. The server it runs and the compiler bundle it carries were asked directly, and the extension was rebuilt; the Format Document command and the hover box in the editor were not driven. Three earlier posts' own check scripts (a2, a4, a5) were not re-run: nothing they quote is inside a block in a `return`.

## Open

1. **Your read of the place card post** (note 29) and of the changes to parts 2 and 3 here, then your word to commit.
2. **The push**, when you say. It would publish parts 3 and 4, and deploy `// format-ignore`, the three fixes, and this morning's four commits.
3. **The box post** is next: cuts and etchings in one file, told apart by layer names.
