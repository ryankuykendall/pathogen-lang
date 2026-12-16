# 24. The type tests, built (2026-12-16)

Follows note 23, which proposed them. The user answered the same day:

| Question | Answer |
|---|---|
| `isInt` or `isInteger`? | "let's spell it out" |
| A test for a decimal (`isFloat` / `isDecimal`)? | "Okay, let's leave it out." |
| Is `true` a number? | No: "agreed" that `isNumber(true)` is `false`. |
| Is an angle a number? | No: "this is my preference as well". `isNumber(30deg)` is `false`, `isAngle` is `true`. |
| May the stored workspaces be exported, read-only, for the name check? | "Yes." |
| The "Logical Operators" docs text | "This is approved." |
| `??` and `?.` | Both on the backlog, `??` first. Neither is built. |

## What was built

Eight functions: `isNumber`, `isInteger`, `isString`, `isBoolean`, `isArray`, `isObject`, `isAngle`, `isNull`. Each takes one value of any type and answers `true` or `false`.

| | Before | After |
|---|---|---|
| A fret that may be missing | `if (fret != null && fret > 0)` | `if (isNumber(fret) && fret > 0)` |
| A string where a number was meant | `!= null` lets it through; the comparison stops the program | `false`, and the row is skipped |
| A whole number? | `floor(v) == v`, which fails on a string | `isInteger(v)` |

In order, as the lifecycle asks:

1. **Docs first:** `docs/stdlib.md`, a new section "Type Tests"; `docs/data-import.md` and `docs/syntax.md` point at it.
2. **Tests:** `tests/type-tests.test.ts`, 80 tests. A table of 42 values, each with the tests that answer `true` for it, and every other test must answer `false`. Values from JSON, YAML and CSV files. The docs' example. The editors (completion, hover, signature help, a variable's type).
3. **Code:** `src/stdlib/type-tests.ts` holds the eight. They are not called as the rest of the standard functions are: that route turns an angle into its radians before the function sees it, and refuses a function as an argument. So the evaluator asks first whether the function being called is a type test (`asTypeTest`, by the function itself, so `let test = isAngle; test(30deg)` works too) and hands it the value as it is.
4. **Editors:** eight declarations in `src/pathogen-api.ts`, and `generate:completions`. A variable set from one hovers as a boolean (`type-inference-ast.ts`).
5. **The names:** reserved the moment they exist, since the built-in names are read from the standard functions' table.

## The name check

- The repository and the stored workspaces together: **1,819 programs, and none declares any of the eight names.**
- The export read 211 workspaces, 20 approvals and 6 queue entries (237 files), into `tmp/kv-sources/prod`, which git ignores. Nothing was written to production.

## What the builds and the tests found

- **`1e3` is not a number a program can write.** It is a parse error. I had it in the docs' table; the tests caught it before the review did.
- **A type error the tests can't see.** The first build failed: TypeScript narrowed the function to "never" where the evaluator called it. Vitest doesn't type-check. Fixed (`asTypeTest` returns the function to call), and the build is the check for it.
- **A call that gives a number, on a line of its own, writes it into the path.** `sin(1);` draws `m 0 0 0.84…`, and `isNumber(3);` writes `1` the same way. Old behaviour, not the type tests'; on the backlog under "Bugs", since changing it alters what stored programs draw.

## The reviews

- **Code:** approved, no defect. The reviewer traced every route by which a standard function gets called and found one, the branch above. A function of this kind can't be a worker for an array method (`cells.filter() << isNumber` is refused, as `<< sin` is), which is noted on the backlog and not changed.
- **Docs:** 13 findings, all taken (`reviews/type-tests-docs-review.md`). The three that mattered:
  1. a link that went nowhere;
  2. "passes a `null`" read backwards;
  3. **a real trap for a CSV file:** one word in a column makes every cell of it a string, so `isNumber` is `false` on every row and nothing draws, with no error. The page now says so, and says the fix: declare the column a `Number`, and the import names the cell. Two tests hold it.

  The example changed too: the list is `['x', 3, 2, 0, 1, 0]`, as chord charts write an unplayed string, so it shows what `!= null` gets wrong.

## The chord post

- The kit asks `isNumber(fret)` in the two places a number is used next (`dots`). Where it asks whether a string is not played, it still says `fret == null`: that is what the table writes.
- The post's paragraph about the null says `isNumber` and links the new section.
- The six drawings were compiled again; the five-chord page was looked at.

## Checks

Recorded in the final message of the session; the commands are:

- `npm run test:run`
- `npx tsx project-docs/modules-articles/b1/verify-post.ts` (on the dev stack; one check opens the five-chord sample in the playground, so the browser's own compiler has to know `isNumber`)
- `npx tsx project-docs/modules-articles/b1/quoted-messages.ts`
- `npm run build`, `npm run build:website:dev`, `npm run build:vscode`
- `npm run check-links`
- `npx tsx scripts/check-builtin-collisions.ts --names isNumber,isInteger,isString,isBoolean,isArray,isObject,isAngle,isNull --kv-dir tmp/kv-sources/prod`

Not checked: the extension run inside a real VS Code window. The `.vsix` builds with the new functions in it, and the language server's tests are in the full suite.

## For the user

1. The docs text for "Type Tests" needs your approval before a commit, as the operators' text did.
2. Nothing is committed since `f4061593`, and nothing is pushed.

## Afterwards, the same day: the user's answers

- **"Yes, I approve the 'Type Tests' docs text, and I approve of the commit as well as the updates to the blog posts."**
- **`!PI`:** "it seems like it should be an error rather than false, don't you think?" Yes, and done. A built-in function written by its own name without its parentheses is refused as an operand of `!`, `&&` and `||`: "`PI` is a built-in function, so it always counts as true — call it: `PI()`". The rule is that narrow on purpose:
  - `PI` there is always the function (a program can't declare a built-in's name), so the test can only be a forgotten `()`.
  - A variable or a parameter that holds a function is a real question, `after && after() > 0`, because it could have been `null`. It is not refused, and a built-in held in one isn't either.
  - A function of the program named the same way (`fn ready() { … }`, then `!ready`) is the same mistake and is NOT caught: at run time it can't be told from a parameter of that name. The docs say to call it.
  - `if (PI)` and `PI ? a : b` take it as true, as they always have. Making them errors would be the same reasoning, but it changes `if`, which nobody asked for; put to the user as a question.
  - No program that worked can break: before this week these operators refused every function.
- **The quieter trap (one word in a CSV column):** the user is content that declaring the column a `Number` is the answer. Nothing more to build.
- **"Let's move onto the next step":** the weaving post, B2.
