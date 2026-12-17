# 26: the push; a built-in function is never a test; YAML in colour; B3 begun

2026-12-16. The user read the weaving post and answered note 25's three questions, and
asked for one more thing.

## What the user said

1. **The two language gaps go on the backlog** ("All three are useful"): setting a key on an
   object with a dot, and `includes`, `indexOf` and `join` on a list.
2. **`if (PI)` should be an error,** "to ensure that it is clear to the user that PI is a
   function and not a variable", with a question: what would be the consequence of a
   built-in not counting as true there?
3. **Commit the weaving post now, and push.** "We can move onto the other blog posts once
   the push is complete."
4. **New:** light syntax colours for JSON and YAML in the body of a post or a docs page,
   with a screenshot of the weaving post's YAML block, nearly uncoloured.

## Done

| | |
|---|---|
| Backlog | Two entries under "Language" (`project-docs/modules/backlog.md`), committed in `20282772`. |
| Commits | `d107642d` (the weaving post) and `20282772` (notes, review record, checks, backlog, changelog). |
| Before the push | Full suite: 358 files, 12,245 tests pass. No file of the API changed in the commits pushed. |
| Push | `7258abcb..20282772` to `origin/main`, twelve commits: the six posts of the first series, the two of the second, the type tests, the `&&` fix, the formatter's short lists, function-name colours, `offset`'s anchor. |
| Live | `verify/prod-check.ts`: eight of eight on pathogen.studio (the blog index, three posts, two screenshots, and the docs' "Type Tests" and `!PI` text). |

## The answer to the question in 2

If a built-in function did not count as true in `if`, `if (PI) { … }` would skip its branch
without a word: the opposite silent mistake from the one it made until now, where the branch
always ran. Neither tells the author that `PI` needs its `()`. An error does, and that is
what is built.

## Built, reviewed, not committed (they wait for the user's approval)

**A built-in function's name is refused wherever a test is asked for.** `if`, `else if`,
`? :`, a `case`'s `where`, `assert()`, and (as before) `!`, `&&`, `||`. One helper in the
evaluator answers for all of them. Still allowed: a variable or parameter that holds a
function, and a function the program defines (`if (ready)` is always true, with no error;
the docs now say so, and it is a question for the user whether that should be refused too).
No program anywhere tests a built-in this way (1,849 checked). Docs text for approval:
docs/syntax.md, the last two paragraphs of "Logical Operators", one sentence at the end of
"Conditionals", and one in docs/debug.md under `assert()`.

**YAML in a post is coloured.** JSON in posts and YAML in the docs already were; the blog's
build had a language list of its own with no YAML. Both builds now read one list
(`scripts/lib/fence-languages.ts`). Three posts change; no docs block does. Before and after:
the gallery page "YAML in a post's code block, in colour". One wart, said on that page:
highlight.js goes by the look of the text, so the 2s in the name "A 2/2 twill" take the
number colour.

Review record: `reviews/builtin-as-a-test-and-yaml-colours-review.md`.

Found on the way and put on the backlog (Bugs): an error inside a `text() { }` body counts
its lines from the body, so it names the wrong line.

## B3, "A Sampler from a Thread List": begun

The samples are written and compile (`website/blog/samples/post66/`); the post is not
drafted. What is settled:

- **A motif is rows of text, written in the threads' own chart symbols.** A full stop is an
  empty square; any other character is a stitch in the thread whose symbol it is. So a
  motif's text looks like the chart it makes, and `kit.stamp(chart, motif, column, row)` is
  four plain arguments.
- **The thread list** (`data/threads.csv`: code, name, symbol, colour) is six threads of our
  own invention, as the user chose in note 20. One has no stitches and so isn't in the key.
- **The key is worked out from the stitches,** so it can't go stale: each thread that has
  stitches, with how many. The size line divides by the fabric's count.
- **Three steps:** a heart from nine rows of text (one file); the heart on a chart, with the
  kit and the thread list; a sampler, 53 stitches by 25, with a border made by rule, three
  initials from an alphabet, two hearts and two dotted lines.
- **Sources read so far** (each opened, the words quoted are in the fetch reports of this
  session and go into `b3/check-chart.ts`): DMC, "How to Read a Cross Stitch Chart" (symbols
  and a key; "larger grid lines"; four arrows to the centre; backstitch and fractional
  stitches exist); LoveCrafts, "How to read a cross stitch pattern" ("Darker lines mark out
  10 x 10 square sections"; "each square representing a square of aida (one stitch)"); Omni
  Calculator, "Cross-stitch Calculator" ("140 stitches wide / 14-count aida = 10 inches
  wide"; "16-count Aida fabric means 16 stitches per inch").
- **Two formatter facts met:** a call of five arguments, or one with an object in it, is
  broken over many lines badly, so the kit's functions take four plain arguments at most;
  and a list of short strings is packed several to a line, which hides a motif's picture,
  unless each string is longer than 12 characters as written, when the list goes one to a
  line. The heart is eleven squares wide for that reason.
- `b3/quoted-messages.ts` produces every message the post would quote (eleven cases).

Still to do for B3: the data check script, the two screenshots, the post, the content
review, the verify script.
