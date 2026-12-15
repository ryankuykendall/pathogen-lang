# 13: A2 approved, with changes; and an embed draws the program you open

2026-12-12. The user read "One Workspace, Several Files" (note 12): "The post looks
great". Three things came back, all done. Nothing is committed.

## The user's answers to note 12

| Question | Answer |
|---|---|
| The post | **"Looks great, although it would be great to make the queen look more queen like."** |
| The queen's listing in a post that promised little code | **"Code length for the queen is fine."** (Said of 45 lines; she is 134 now, see below.) |
| "function" for "fn" in the docs too? | **"Leave the docs as is for now. 'fn' makes sense in that context."** |

## 1. An embed draws the program you open

**The user:** "when I click on seven-of-diamonds.pathogen or ten-of-clubs.pathogen in the
mini-workspace file picker, I do not get to see the rendered version of those programs.
Is that a gap we plan to address?"

It was a gap: an embed came with one drawing, its `src` program's. `compile:samples`
already draws every program in a sample's folder, so the drawings were on the blog and
nothing pointed at them.

| | Before | After |
|---|---|---|
| Open another program in an embed's file list | The code changes; the preview keeps the first program's drawing | The preview shows that program's drawing |
| Open a module or a data file | The code changes | The same: the preview stays on the last program shown, as a workspace's preview stays put |
| Open in Playground | The workspace opens on its main | Unchanged |
| A snapshot's page, the review modal | One picture | Unchanged: they have one picture |

**How:** the blog build adds each program's drawing, by its address, to the JSON child it
already writes (`scripts/lib/sample-files.ts`, `drawings`). The embed checks each entry
(a program of the sample, an `.svg` under `/blog/`) and fetches the drawing when that
program is opened (`playground/components/blog/mini-workspace.ts`, `_showDrawingOf`).

**Built without a mockup round,** at the user's word ("Let's address the issues I just
mentioned and then move onto part 3"), since it adds no control. The gallery has the
built screens: `2026-12-12-15:00:00--modules--blog-sample-draws-the-program-opened`.

**One thing a reader may notice:** the bar over the embed shows the post's caption ("The
ace of spades, one of three programs…") while the preview shows the seven. The caption is
about the sample. A label naming the program in the preview would be new chrome, and
would want mockups.

**Code review** (code-reviewer) found two defects, both fixed with tests:

- A drawing the blog failed to serve was never asked for again, because the program was
  marked as drawn before its drawing came.
- The colour chips and the inspector's layers stayed the first drawing's after a switch.

It found the untrusted-input check sound: a crafted entry can only make the embed fetch
an `.svg` under `/blog/`, through the same path its first drawing takes.

**Checked:** 66 tests in the four sample and embed suites; `verify/embed-programs/` on the
dev site, 15 checks in light and dark, on both of A2's samples and A1's wreath.

## 2. The queen

Redrawn as a court card: a queen from the waist up (hair, a face, a crown, a gown, a
belt), and the same again upside down. Each piece is a path block drawn from the middle
of the card, so one small function draws it twice, the second time turned half way round.
Six layers, in a `GroupLayer`.

**Her program is 134 lines,** up from 45. The post says she is the longest in the deck,
says in one sentence how she is drawn, and tells the reader they needn't read her to carry
on. `a2/sync-queen-listing.ts` writes the listing from the sample, and `a2/verify-post.ts`
fails if they differ.

## 3. Docs

Left as they are.

## Checked after the changes

See the session's report for the final counts: both posts' reader checks, the embed's
checks, the full suite and the link check.

## Next

A3, "The Table Says Where: JSON, YAML and CSV Files" (a star chart).
