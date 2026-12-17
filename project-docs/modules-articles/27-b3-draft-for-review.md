# 27: B3, "A Sampler from a Thread List", drafted for your read

2026-12-16. The third post of "A Kit and a Table": a cross-stitch chart. Drafted, reviewed
and checked; not committed.

- **Read it:** http://localhost:3000/blog/a-sampler-from-a-thread-list
- **Post:** `website/blog/a-sampler-from-a-thread-list.md` (dated 2026-12-22, part 3)
- **Samples:** `website/blog/samples/post66/` (three: a heart in one file; the heart on a
  chart; the sampler)
- **Review record:** `reviews/b3-a-sampler-from-a-thread-list-review.md` (19 findings, all
  taken)

## What the post is

| Step | Files | What it shows |
|---|---|---|
| 1 | `01-motif.pathogen` | A motif is rows of text: nine strings draw a heart, and the text looks like the heart. |
| 2 | `02-chart/` (program, kit, thread list) | The heart on a real chart: a symbol in each stitch, a heavier line every ten squares, four arrows to the centre, a key. The motif is now written in the threads' own symbols, so `^` is Rose because the list says so. |
| 3 | `03-sampler/` (plus a module of motifs) | A sampler, 53 stitches by 25: a border made by rule, three initials from an alphabet, two hearts, two dotted lines. The key is worked out from the stitches. |

The point it makes for the series: **the key can't go stale.** The chart and the key read one
list of stitches. A thread with no stitches (Slate) is in the list and not in the key; change
which thread the dotted lines use and Slate joins the key with 18 stitches while Straw leaves.

## Where it differs from the synopsis you approved (note 20)

| Synopsis | Post | Why |
|---|---|---|
| "The legend and the skein count are kept by hand and go stale." | The chore is the hand-drawn one, with no claim about what designers or their software do, and nothing about skeins. | No page I read covers either. The key counts stitches; "Still missing" says it doesn't count thread. |
| The table's symbol is a property of a thread. | It is also what a motif is written in: a motif's characters are the threads' symbols. | It makes the text a small chart, keeps `kit.stamp` to four plain arguments, and gives the post its best contrast: a heart typed in `^` breaks when Rose's symbol changes, and a heart asked for by thread code doesn't. |
| "A legend that counts stitches as it draws them." | The key is worked out from the list of stitches, before anything is drawn. | A function that both draws and returns a number is a trap in this language (backlog, Bugs). The claim is the same: one source for both. |
| Screenshot 2: "the thread table in the editor". | The thread list is shown as text with line numbers, which is how the editor shows a CSV file. | That is what the editor does; the alt text says so. |
| Half stitches in "Still missing". | Also: seven symbols, so seven threads at most; one page; no photographs; stitches counted, not thread. | The reviewer pointed out the seven-thread limit, the kit's tightest. |

## Facts about the craft, and where each was read

Three pages, each opened and read, the words quoted listed at the top of
`b3/check-chart.ts`: DMC's "How to Read a Cross Stitch Chart", LoveCrafts' "How to read a
cross stitch pattern", and Omni Calculator's "Cross-stitch Calculator". Every statement in
the post about charts, fabric or stitches is a quotation from one of them or the post's own
reasoning about drawing a grid by hand. The six threads are invented, as you chose, and the
post says so. A fourth page (Heaven and Earth Designs) refused the fetch and isn't used; a
fifth (Yarn Tree) was read and isn't quoted.

## Checks

| Check | Result |
|---|---|
| `b3/check-chart.ts` | 58 of 58: every stitch of the sampler worked out a second time (the border's rule, the letters, the hearts, the lines) and compared with the drawing; no square holds two; the key's five counts (110, 76, 53, 18, 118), the total (375) and the size line (3.8 by 1.8 inches); a heavier line at every tenth square; the arrows on the middle column and row. |
| `b3/quoted-messages.ts` | 13 cases: the four messages the post quotes in full and the one it quotes in a sentence are the compiler's; the five changes it tells a reader to try compile. |
| `b3/verify-post.ts` on the dev site | 34 of 34: light, dark and a phone; three embeds draw; Open in Playground on two samples through to workspaces that draw. |
| The other two posts of the series | `b1/verify-post.ts` 32 of 32 and `b2/verify-post.ts` 36 of 36, after their series lists gained part 3. |
| `validate:samples` on post66 | 0 warnings. |
| `tests/docs-examples.test.ts` and the blog tests | pass. |
| Link check | see the final message of this round. |

Not checked: the samples in the VS Code preview (the extension isn't opened in a window by
any of these scripts).

## Two things the formatter did, for you to weigh

1. **A list of short strings is packed several to a line.** Right for data; wrong for a
   picture written as rows of text. A heart with seven-character rows came back three rows to
   a line. A list whose strings are each longer than 12 characters as written stays one to a
   line, so the heart is eleven squares wide. The alphabet's letters, five wide, are packed
   four rows to a line; the post doesn't show them. A rule such as "a list written one item
   to a line stays that way" would let a small motif keep its picture. Not on the backlog;
   say if you want it there.
2. **A call with an object written in it is laid out badly:** one argument to a line, and
   the object's closing brace at the left margin. The kit avoids it. Also not on the backlog.

Both are friction log entries 63 and 64.

## The user's answers, 2026-12-17

1. The docs text for the `if (PI)` change: **approved.**
2. A program's own function tested without being called (`if (ready)`): **fine for now,**
   "although I wonder if we should at least display a warning in the console?" Put on the
   backlog as an idea, with what has to be settled first (a variable that holds a function
   must stay silent). Not built.
3. The YAML colours: **approved.**
4. A formatter rule to keep a list one item to a line: **no.**

"Go ahead and commit, then move onto the next post." Committed on main, not pushed:
`53b2c382` (the built-in refusal), `8df36022` (YAML colours), `27e2fa56` (this post), and the
notes' commit after it. Next: B4, "One Guest List, Every Place Card".
