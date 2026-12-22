# 34: B6, "A Carton from Three Numbers": a draft for your review

2026-12-21. The sixth domain post is drafted, reviewed and checked; not committed.

- **Read it:** http://localhost:3000/blog/a-carton-from-three-numbers
- **Review record:** `reviews/b6-a-carton-from-three-numbers-review.md` (23 findings, 22
  taken and 1 in part)
- **Sources read:** `b6/sources.md`
- **The `calc()` rule you asked for the same day:** `project-docs/calc-strictness/`
  (its own record and its own questions; it changes part 5, which is live)

## How this note came to be written on the 21st

The draft, its samples, its screenshots, `b6/check-carton.ts` and `b6/sources.md` were
written on the 19th and 20th in a session that ended before the review, the page check and
this note. On the 21st I found them in the working tree, confirmed that the checks still
passed, and did the rest. Nothing of that earlier session's reasoning survives except what
is in its files, so two tooling changes it made are listed below for you to look at, since
no note of the time explains them.

## What the post is

| | |
|---|---|
| The chore | A generator draws the blank for you, and its own page says the box plant has to apply its own allowances. Those are the numbers that matter, and a form doesn't hold them |
| Files | `main.pathogen`, `large.pathogen`, `parts/carton.pathogen`, `data/board.yaml`, `pathogen.json` |
| The kit | One box style, the regular slotted case (FEFCO 0201): a row of the table as a board; the blank as measurements; the line to cut along; the lines to crease along; a name for each part |
| The table | A YAML file, for its comments: three boards, each with its caliper and, if it has them, two allowances of its own; the glue flap's width; the slot's width |
| The finished piece | The blank for a carton 300 by 200 by 150 inside, in B flute, and a second program for one 400 by 300 by 250 in C flute |
| Samples | Four: the body laid flat; the top closing in two steps; the walls from above with the board drawn thick; the carton |
| Screenshots | Three: the files, the table beside the drawing, the program list with the second carton |

It is the series' first post with a YAML table and its first with two programs in the
finished sample.

## What the review changed

The six it called MUST:

| The draft said | Now |
|---|---|
| For three boards and six sizes the blank "gives the room that was asked for" | True of the two boards on the kit's rule. C flute, with allowances of its own, gives 0.8 more each way and 1.5 more in height, and the post says so |
| Give the B flute row numbers of its own: "Both programs that use that row follow" | Only `main.pathogen` reads that row |
| The glue flap's extra thickness "is what a row with numbers of its own is for" | No row can allow for it: a row's allowance goes on all four panels alike. It would take a change to the kit |
| A German maker's page "says the same thing another way" | It says something else: that maker states a box's size from mid-board to mid-board, not the inside. The post now uses it as the reason to ask what a quoted size means |
| (the kit) `panel: 4.8mm` in the table was ignored without a word, and the rule's number used | **The kit stops with a message** that names the row, the key and what it found. The post shows the function and quotes the message |
| The layer names follow "the trade" | One packaging maker's guide names spot colours "cut" and "crease". A layer's name is not a spot colour, and the post says to ask your maker |

The rest are in the record. Three that changed what you will see:

1. **The row is `board` and the layer is `sheet`** in both programs (it was `flute` and
   `board`, and the kit already called the row `board`).
2. **The flaps drawing** shows the inner flaps' edges dashed under the outer ones, and the
   thickness drawing's "150 inside" line has arrowheads and no longer looks like a wall.
3. **The third screenshot** has `large.pathogen` in the editor beside the larger blank.

**One finding taken in part.** The reviewer asked for a second picture, a section through
the top of the box, to show why the height takes two calipers. I didn't draw it. No page
we read gives a reason for the doubled height; the post says so and marks its explanation
as its own reading. A section drawing would show that reading as how board folds. See the
first question.

## Nothing claimed about the craft without a page read

Every sentence about boxes, board, makers, the freight rule and dieline colours is in
`b6/sources.md` with the page it came from and what that page does and does not say. The
review held each sentence to that file and narrowed seven of them (one source stated as
many, or a page's own claim repeated as fact). The post says plainly that nothing was cut,
creased or folded, and that the three boards are examples.

## Two tooling changes from the earlier session, for you to look at

| Script | Before | After |
|---|---|---|
| `scripts/validate-samples.ts` | Text over a filled shape counted as text on geometry, so a name on a carton's panel was a collision | Text that lies wholly inside a shape's fill and touches none of its stroke is a label on that shape, and is not counted. Text that straddles an edge or touches a stroke is still measured |
| The same | A drawing whose ViewBox isn't whole numbers (1107.8 by 419.6) couldn't be opened | The browser's window is the size rounded up |
| `scripts/compile-bbwp.ts` | Printed `ViewBox: 0 0 200 200` for a program that works its ViewBox out (the backlog entry, the third post to meet it) | Passes no size for such a program and reads it back from the drawing |

The first loosens a gate every post's samples pass through. It was not run over the other
posts to see what it now lets through there. See the second question.

## Found on the way (on the backlog)

1. **Both programs' exports are offered under one file name,** the workspace's. The post
   says to name each as you save it. Under "A program picker in the Export modal".
2. **The New Workspace card leaves a sample's own `pathogen.json` out of its list** and its
   count ("4 files in 2 folders" for five). The workspace has the file.
3. **Format Document takes the `;` off a path command,** and a call on the next line is
   then read as its argument. Fixed for one case while doing the `calc()` work; the rest is
   under "A path command swallows a call on the next line".
4. **An error inside a `return`'s value or an `if`'s condition is dropped.** Found doing
   the `calc()` work.

## Checks

| Check | Result |
|---|---|
| `b6/check-carton.ts` | 1,239 of 1,239. For 3 boards and 6 sizes of box: the cut line is the outline of the blank laid out a second way as rectangles (same corners, same area, no cell of a grid in one and not the other); every crease is where the running sums put it; folded up by arithmetic the room is what was asked for, or no smaller for a row with numbers of its own. And the three smaller drawings |
| `b6/quoted-messages.ts` | 13 cases: 5 messages (two quoted in the post from before, the mistyped allowance, and its two cousins) and 8 changes the post tells a reader to make, each compiled |
| `b6/verify-post.ts`, dev site | 112 of 112: light, dark, phone; four embeds equal to the compiled drawings; all 12 code listings exact runs of the samples' lines, the YAML and JSON listings the files to the letter; the three quoted messages; a check for each number against `facts.json`; the screenshots; opening `large.pathogen` in the last embed redraws it; Open in Playground through to a workspace that draws; the inspector's eye on `notes`; the exported file with Drawing only (cut and crease and nothing else), with Precision at 2 decimals (874.6 for 874.5999999999999), and for the second program; 19 links into the site, 11 of them docs anchors; 16 links to other sites, all answering |
| `validate:samples` post69 | 0 warnings, five drawings |
| Earlier parts, after their series lists changed (and part 5's kit lost its `calc()`) | Part 1: 32 of 32. Part 2: 37 of 37. Part 3: 38 of 38. Part 4: 44 of 44. Part 5: 103 of 103, after its own check stopped asking for exactly five posts in the series |
| Full suite (`npm run test:run`) | 361 files, 12,542 pass (101 more than part 5's note recorded; 77 of them are the `calc()` rule's) |
| `check-links` | 67 pages, 2,282 links, 0 broken |

Not checked: nothing was cut or folded. The VS Code preview was not opened. A PDF was not
downloaded. The edits under "Change it" were compiled on the command line and not typed
into the workspace. Each other site's page answered; what each says was read on the 19th
(`sources.md`), not again.

## Questions

1. **A picture for the height rule.** The review wanted one; I left it out because it would
   draw an explanation no source gives.
   1. Leave it out (as now)
   2. Draw it, with a caption that says it is one way to see the rule
   3. Find a source first (the pages that might say were scans or refused; see
      `sources.md`, "Could not be read")
2. **The loosened gate in `validate:samples`** (a label wholly inside a filled shape is not
   a collision).
   1. Keep it, and run it over every post's samples before the commit, to see what it now
      lets through
   2. Keep it as it is
   3. Take it out and give the carton's names a rule of their own
3. **One export file name for two programs.** On the backlog. Fix it before this post is
   published (the program's name in the file name), or leave it?
4. **The change to part 5,** which is live: three lines of its kit lose their `calc()`, and
   the sentence "A chain of `<<` is an expression, so it goes in `calc(…)` too" is gone. It
   rides with the `calc()` rule (`project-docs/calc-strictness/01-merge-in-calc.md`).
5. **Commit?** Nothing here is committed. The carton post, the `calc()` rule and its docs
   text are separate things and can be separate commits; the docs text needs your approval
   first (`project-docs/calc-strictness/02-docs-review.md`).
