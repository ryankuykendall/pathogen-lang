# Review record: a built-in function is never a test; YAML colours in posts

2026-12-16. Two changes the user asked for after reading the weaving post, reviewed
before they were shown to the user. Neither is committed.

- **The language change.** A built-in function's name written without its parentheses is
  refused wherever a test is asked for: `if`, `? :`, a `case`'s `where`, `assert()`, and
  the operands of `!`, `&&`, `||` (those three already refused it). The user, 2026-12-16:
  "It seems like this should be an error in order to ensure that it is clear to the user
  that PI is a function and not a variable."
- **The colours.** A YAML block in a post is coloured, from one list of fence languages
  the docs and the blog share (`scripts/lib/fence-languages.ts`).

## Code review (code-reviewer agent)

Verdict: approve; no defect. One question and five suggestions.

| # | Finding | Disposition |
|---|---|---|
| 1 | `array.filter { … }` decides keep or drop without `countsAsTrue`: `xs.filter {\|x\| return sin; }` keeps every element silently. Route it through the check, or say it is out of scope. | **Out of scope, and now pinned by a test.** The refusal is for a built-in's *name written where the test is*. `return sin;` hands a value back, as a variable that holds a function would; there is no name in the test's place to refuse. `tests/logical-operators.test.ts` has the case, and the docs paragraph lists the places it applies. |
| 2 | No test that a guard on a case whose pattern doesn't match is never looked at. | **Taken.** Added. |
| 3 | A stale doc comment stacked above `countsAsTrue`'s. | **Taken.** It belonged to `boolVal`, two functions down; moved back there. |
| 4 | `tests/fence-languages.test.ts` never checks `GUESSED_IN_DOCS`. | **Taken.** One test: the docs guess YAML for an untagged block and the blog never does. |
| 5 | The "neither build keeps its own list" test reads the build scripts' text. | **Kept, as a guard.** The builds are Commander scripts that run on import, so their callbacks can't be called from a test. The real check that outputs didn't change is `compare-docs.ts` (770 docs blocks, 0 differ) and the blog's tracked pages (`git diff --stat website/blog-static`: three posts, YAML blocks only). |
| 6 | The token expectations depend on highlight.js's class names. | **Kept.** That is the contract the pages' styles key on; an upgrade that renames them should fail a test. |

Checked by the reviewer and found right: evaluation order is unchanged at every site;
`assert`'s failure message never used the condition's value; the line passed to the error;
no import cycle from `switch-match.ts`; the blog's guess list is the four languages it had;
the docs' guess list is what it had, by `GUESSED_IN_DOCS`.

## Content review (content-reviewer agent, four personas)

Scope: the last paragraph of docs/syntax.md "Logical Operators". Nine findings.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | must | "the one value a test refuses, wherever the test is" overclaims twice: what is refused is the name as written, not the value (`let f = PI; if (f)` passes), and `filter`'s block isn't covered. | **Taken,** in the reviewer's words: "A built-in function's name written without its parentheses is the one thing a test refuses. That holds in …" |
| 2 | should | A program's own function named without `()` gets no error, and the paragraph could be read as saying it is caught. | **Taken.** New closing paragraph: a variable or parameter that holds a function, a built-in included, can still be tested; so can a function the program defines, "with no error: `if (ready)` is always true, so write `if (ready())`". Put to the user as a question: should that be refused too. |
| 3 | should | Someone reading about `if` won't find it. | **Taken.** One sentence at the end of "Conditionals", linking here. |
| 4 | optional | The same pointer from `assert()` in docs/debug.md. | **Taken.** |
| 5 | n/a | No contradiction with "a function is a value, and counts as true" once 1 lands. | No change. |
| 6 | optional | "it is always there" is vague. | **Taken:** "`PI` is a function, not a constant, and it can never be `null`". |
| 7 | optional | Say what the hint reads for a function with arguments. | **Taken.** |
| 8 | optional | The error is raised when the test runs: a skipped side or branch isn't checked. | **Taken.** |
| 9 | optional | The message would read more cleanly in a `text` block than inline. | **Not taken.** The inline form is the one approved with the `!PI` text on 2026-12-16; the paragraph stays one piece. |

## Checks

- `tests/logical-operators.test.ts`: every place a test is asked, the allowed cases, a skipped
  branch and a skipped guard. Full suite after the change: 359 files, 12,268 tests pass.
- `project-docs/modules-articles/verify/builtin-as-condition/check-corpus.ts`: 1,849 programs
  (the repository's and the production export of 2026-12-16), 58 don't parse, none tests a
  built-in name.
- `…/builtin-as-condition/verify-surfaces.ts`: 14 of 14 on the command line and in the
  playground's error panel. The VS Code package builds; the extension wasn't opened in a window.
- `…/fence-colours/compare-docs.ts`: 770 docs blocks, 0 coloured differently.
- `…/fence-colours/shoot.ts`: before and after pictures; gallery page
  `2026-12-16-19:00:00--modules--yaml-colours-in-posts`.
